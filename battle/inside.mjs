// Runs in the container: `record APP` or `replay COUNT`. Prints one JSON object as its last line.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { find_user, sleep } from "./user.mjs";

const FILE = "/out/bug.relive";
const [task, detail] = process.argv.slice(2);

/** Runs relive and tells its exit code, output, time and highest memory use. */
function relive(args, env = {}) {
  const folder = mkdtempSync("/tmp/run-");
  const began = Date.now();
  const child = spawn("/relive", args, { env: { ...process.env, TMPDIR: folder, RELIVE_CHROME: "/battle/chrome.sh", ...env } });
  let text = "", memory_kb = 0;
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => { text += data; });
  const watch = setInterval(() => {
    try {
      memory_kb = Math.max(memory_kb, Number(/VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${child.pid}/status`, "utf8"))?.[1] ?? 0));
    } catch {} // It has just ended.
  }, 50);
  const ended = new Promise((done) => child.on("exit", (code) => {
    clearInterval(watch);
    done({ code, text: text.trim(), ms: Date.now() - began, memory_kb });
  }));
  return { folder, child, ended };
}

async function record() {
  const { default: app } = await import(`./apps/${detail}.mjs`);
  const url = `http://localhost:${app.port}`;
  for (const end = Date.now() + 120_000; ; await sleep(500)) {
    if (await fetch(url).then((r) => r.status < 500, () => false)) break;
    if (Date.now() > end) throw new Error("the app did not start in 2 minutes");
  }
  await app.prepare?.(url);
  const run = relive(["record", url + (app.path ?? "/"), FILE], { ACT_AS_USER: "1" });
  try {
    const user = await find_user(run.folder);
    await app.steps(user);
    await user.leave();
  } catch (error) {
    run.child.kill();
    throw error;
  }
  const { code, text, ms, memory_kb } = await run.ended;
  if (code !== 0) throw new Error(`relive record failed: ${text}`);
  const saved = JSON.parse(readFileSync(FILE, "utf8"));
  // A recording without the bug would prove nothing.
  const shown = [...saved.errors, ...(saved.page?.lines ?? [])].join("\n");
  return { has_bug: app.bug.test(shown), shown, ms, memory_kb, bytes: statSync(FILE).size, steps: saved.steps.length, replies: saved.responses.length };
}

/** Replays a few at a time, so that they do not slow each other down. */
async function replay() {
  let left = Number(detail);
  const runs = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (left-- > 0) runs.push(await relive(["replay", FILE, "--headless"]).ended);
  }));
  return runs;
}

try {
  console.log(JSON.stringify(await (task === "record" ? record() : replay())));
  process.exit(0);
} catch (error) {
  console.log(JSON.stringify({ problem: error.message }));
  process.exit(1);
}
