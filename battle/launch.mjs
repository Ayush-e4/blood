// Starts the programs under test, each in its own folder.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CHROME = "/battle/chrome.sh";
const new_folder = () => mkdtempSync("/tmp/run-");
const with_folder = (folder, env) => ({ ...process.env, TMPDIR: folder, RELIVE_CHROME: CHROME, ...env });

/** Runs relive and tells its exit code, output, time and highest memory use. */
export function relive(args, env = {}) {
  const folder = new_folder();
  const began = Date.now();
  const child = spawn("/relive", args, { env: with_folder(folder, env) });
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

/** The flags relive gave Chrome in an earlier run, as noted by chrome.sh. */
export const flags_of = (folder) => readFileSync(join(folder, "flags"), "utf8").trimEnd().split("\n");

/** Runs Chrome with relive's flags but without relive. Its control pipe stays silent. */
export function chrome(flags) {
  const folder = new_folder();
  const own = flags.map((f) => f.startsWith("--user-data-dir=") ? `--user-data-dir=${folder}/relive-none` : f);
  const child = spawn(CHROME, own, { env: with_folder(folder, { ACT_AS_USER: "1" }), stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  return { folder, child };
}
