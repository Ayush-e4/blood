// Runs in the container: `record APP`, `prepare APP`, `speed APP [SERVER...]` or `replay COUNT`.
// Prints one JSON object as its last line.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { relive } from "./launch.mjs";
import { switchboard } from "./servers.mjs";
import { measure } from "./speed.mjs";
import { find_user, sleep } from "./user.mjs";

const FILE = "/out/bug.relive";
const [task, detail, ...servers] = process.argv.slice(2);

const load_app = async () => (await import(`./apps/${detail}.mjs`)).default;

/** Waits until the app runs, then sets it up. */
async function prepare(app) {
  const url = `http://localhost:${app.port}`;
  for (const end = Date.now() + 120_000; ; await sleep(500)) {
    if (await fetch(url).then((r) => r.status < 500, () => false)) break;
    if (Date.now() > end) throw new Error("the app did not start in 2 minutes");
  }
  await app.prepare?.(url);
}

async function record() {
  const app = await load_app();
  await prepare(app);
  const run = relive(["record", `http://localhost:${app.port}` + (app.path ?? "/"), FILE], { ACT_AS_USER: "1" });
  let user;
  try {
    user = await find_user(run.folder);
    await app.steps(user);
    await user.leave();
  } catch (error) {
    const picture = await user?.call("Page.captureScreenshot").catch(() => null);
    if (picture) writeFileSync("/out/stuck.png", picture.data, "base64");
    run.child.kill();
    throw error;
  }
  const late = sleep(30_000).then(() => ({ code: "none", text: "still running 30 seconds after the tab was closed" }));
  const { code, text, ms, memory_kb } = await Promise.race([run.ended, late]);
  if (code !== 0) throw new Error(`relive record failed: ${text}`);
  const saved = JSON.parse(readFileSync(FILE, "utf8"));
  // A recording without the bug would prove nothing.
  const shown = [...saved.errors, ...(saved.page?.lines ?? [])].join("\n");
  return { has_bug: app.bug.test(shown), shown, dialogs: user.asked ?? [], ms, memory_kb, bytes: statSync(FILE).size, steps: saved.steps.length, replies: saved.responses.length };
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

/** With servers, every visit goes to the next one. They must be prepared. */
async function speed() {
  const app = await load_app();
  if (!servers.length) return measure(app);
  const lead_to = await switchboard(app.port);
  return measure(app, servers.map((server) => () => lead_to(server)));
}

const tasks = { record, replay, speed, prepare: async () => { await prepare(await load_app()); return {}; } };

let answer, code = 0;
try {
  answer = await tasks[task]();
} catch (error) {
  answer = { problem: error.message };
  code = 1;
}
// Leaving any sooner would cut off a long answer.
process.stdout.write(JSON.stringify(answer) + "\n", () => process.exit(code));
