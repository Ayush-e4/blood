// The battle test: records real bugs in real apps, then replays each one without the app.
// usage: node battle/run.mjs [APP...] [--replays=20]
//
// Everything runs in Docker. The app has no internet, a replay has no network at all, and neither
// can reach anything on this computer except the files listed in `box`.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = import.meta.dirname, ROOT = join(HERE, ".."), IMAGE = "relive-battle", NETWORK = "relive-battle";
const args = process.argv.slice(2);
const replays = Number(args.find((a) => a.startsWith("--replays="))?.split("=")[1] ?? 20);
const wanted = args.filter((a) => !a.startsWith("--"));
const names = wanted.length ? wanted : readdirSync(join(HERE, "apps")).map((f) => f.replace(".mjs", ""));

const docker = (...list) => execFileSync("docker", list, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const quietly = (...list) => spawnSync("docker", list, { stdio: "ignore" });
const limits = ["--cap-drop=ALL", "--security-opt=no-new-privileges", "--memory=4g", "--pids-limit=2000"];

/** Runs `inside.mjs` in a new container and returns what it found. */
function box(out, network, ...task) {
  const run = spawnSync("docker", ["run", "--rm", ...limits, "--read-only", "--tmpfs=/tmp:exec", "--shm-size=1g",
    `--network=${network}`, `--user=${process.getuid()}`, "--env=HOME=/tmp",
    `--volume=${join(ROOT, "build/relive")}:/relive:ro`, `--volume=${HERE}:/battle:ro`, `--volume=${out}:/out`,
    IMAGE, "node", "/battle/inside.mjs", ...task], { encoding: "utf8", maxBuffer: 1 << 28 });
  try { return JSON.parse(run.stdout.trim().split("\n").pop()); } catch { return { problem: run.stderr.trim() || "the container gave no result" }; }
}

async function battle(name) {
  const { default: app } = await import(`./apps/${name}.mjs`);
  const out = join(ROOT, "build/battle", name), server = `relive-battle-${name}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  quietly("rm", "--force", "--volumes", server);
  let recorded;
  try {
    docker("run", "--detach", `--name=${server}`, `--network=${NETWORK}`, "--security-opt=no-new-privileges", "--memory=4g",
      ...Object.entries(app.env ?? {}).map(([key, value]) => `--env=${key}=${value}`),
      ...(app.files ? [`--volume=${join(ROOT, app.files)}:/files:ro`] : []), app.image, ...(app.command ?? []));
    recorded = box(out, `container:${server}`, "record", name);
  } finally {
    quietly("rm", "--force", "--volumes", server);
  }
  const runs = recorded.has_bug ? box(out, "none", "replay", String(replays)) : [];
  const result = { name, title: app.title, bug: app.link, recorded, runs };
  writeFileSync(join(out, "result.json"), JSON.stringify(result, null, 2));
  return result;
}

const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];

function describe({ name, recorded, runs }) {
  if (recorded.problem) return `${name}: NOT RECORDED, ${recorded.problem}`;
  if (!recorded.has_bug) return `${name}: NOT RECORDED, the bug is not in the recording`;
  if (runs.problem) return `${name}: NOT REPLAYED, ${runs.problem}`;
  const good = runs.filter((r) => r.code === 0).length;
  const facts = [`${good}/${runs.length} replays`, `record ${(recorded.ms / 1000).toFixed(1)} s`,
    `replay ${(middle(runs.map((r) => r.ms)) / 1000).toFixed(1)} s`, `file ${Math.ceil(recorded.bytes / 1000)} kB`,
    `memory ${Math.round(Math.max(recorded.memory_kb, ...runs.map((r) => r.memory_kb)) / 1000)} MB`];
  const bad = runs.find((r) => r.code !== 0);
  return `${name}: ${facts.join(", ")}` + (bad ? `\n  exit ${bad.code}: ${bad.text.replaceAll("\n", "\n  ")}` : "");
}

docker("build", "--quiet", `--tag=${IMAGE}`, HERE);
if (spawnSync("docker", ["network", "inspect", NETWORK], { stdio: "ignore" }).status !== 0) {
  docker("network", "create", "--internal", NETWORK);
}
let failed = 0;
for (const name of names) {
  const result = await battle(name);
  console.log(describe(result));
  if (!result.recorded.has_bug || result.runs.problem || result.runs.some((r) => r.code !== 0)) failed++;
}
console.log(`${names.length - failed} of ${names.length} apps replay every time`);
process.exit(failed ? 1 : 0);
