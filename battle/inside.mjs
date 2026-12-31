// Runs in the container: `record APP`, `speed APP` or `replay COUNT`. Prints one JSON object as its
// last line.
import { readFileSync, statSync } from "node:fs";
import { relive } from "./launch.mjs";
import { measure } from "./speed.mjs";
import { find_user, sleep } from "./user.mjs";

const FILE = "/out/bug.relive";
const [task, detail] = process.argv.slice(2);

const load_app = async () => (await import(`./apps/${detail}.mjs`)).default;

async function record() {
  const app = await load_app();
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

const tasks = { record, replay, speed: async () => measure(await load_app()) };

let answer, code = 0;
try {
  answer = await tasks[task]();
} catch (error) {
  answer = { problem: error.message };
  code = 1;
}
// Leaving any sooner would cut off a long answer.
process.stdout.write(JSON.stringify(answer) + "\n", () => process.exit(code));
