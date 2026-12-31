// Measures how much recording slows a page down: the same steps in the same Chrome, with and
// without relive, by turns. The Chrome without relive keeps its cache on, because turning that off is
// part of what recording costs.
import { readFileSync } from "node:fs";
import { loadavg } from "node:os";
import { chrome, flags_of, relive } from "./launch.mjs";
import { User, find_user } from "./user.mjs";

/** The first pairs do not count, because everything is still cold. */
const TIME = 30_000, COLD_PAIRS = 2;
export const FEWEST_PAIRS = COLD_PAIRS + 3;
/** Opens nothing, so that the user can get ready first. relive takes it as an address because of the "://". */
const BLANK = "about:blank#://";

/** Runs in the page. Notes when the user last did something and when the page last changed. */
const WATCH = `(() => {
  if (top !== window) return;
  const now = () => performance.timeOrigin + performance.now();
  let since = performance.timeOrigin, changed = now(), waiting = 0;
  // An action that opens another page lasts until that page is ready.
  try { since = Number(sessionStorage.battle_since) || since; } catch {}
  addEventListener("pagehide", () => { try { if (!window.battle_over) sessionStorage.battle_since = since; } catch {} });
  addEventListener("beforeunload", (event) => {
    waiting++;
    if (window.battle_over) event.stopImmediatePropagation(); // Nobody is there to answer "Leave site?".
  }, true);
  const change = () => { changed = now(); };
  const act = (event) => { if (event.isTrusted) since = performance.timeOrigin + event.timeStamp; };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, act, true);
  for (const kind of ["load", "input"]) addEventListener(kind, change, true);
  const watch = (root) => new MutationObserver(change)
    .observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
  watch(document);
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (options) {
    const root = attach.call(this, options);
    watch(root);
    return root;
  };
  const done = () => { waiting--; };
  const { fetch } = window, { send } = XMLHttpRequest.prototype;
  window.fetch = (...args) => {
    const reply = fetch(...args);
    waiting++;
    reply.then(done, done);
    return reply;
  };
  XMLHttpRequest.prototype.send = function (body) {
    waiting++;
    this.addEventListener("loadend", done, { once: true });
    return send.call(this, body);
  };
  // Some requests stay open for good, so an open request only holds things up for a while.
  window.battle_state = () => ({
    ms: Math.max(0, changed - since),
    ready: document.readyState === "complete" && now() - Math.max(changed, since) > (waiting > 0 ? 2000 : 300),
  });
})()`;

/** A user who waits until the page stops changing, and notes how long each change took. */
class TimedUser extends User {
  /** Does the steps once, like a first visit, and gives how long the page took to load and to react to
   * each action. */
  async visit(app) {
    const origin = `http://localhost:${app.port}`;
    this.times = [];
    await this.call("Page.navigate", { url: origin + (app.path ?? "/") });
    await this.react();
    await app.steps(this);
    // Leaves nothing behind for the next visit, and nothing that runs while the other Chrome has its turn.
    await this.look("window.battle_over = true, sessionStorage.clear()");
    await this.call("Page.navigate", { url: "about:blank" });
    await this.call("Storage.clearDataForOrigin", { origin, storageTypes: "all" });
    await this.call("Network.clearBrowserCache");
    const [load, ...reactions] = this.times;
    return { load, reactions };
  }

  async react() {
    const { ms } = await this.until("the page to stop changing", "(() => { const s = window.battle_state?.(); return s?.ready && s; })()");
    this.times.push(ms);
  }
}

/** Waits for the user of a new Chrome. */
async function get_ready(run, tab) {
  const user = await find_user(run.folder, tab, TimedUser);
  await user.call("Page.addScriptToEvaluateOnNewDocument", { source: WATCH });
  return user;
}

const sorted = (list) => list.toSorted((a, b) => a - b);
const middle = (list) => (sorted(list)[(list.length - 1) >> 1] + sorted(list)[list.length >> 1]) / 2;

/** How many of the lowest and of the highest values to leave out, so that the true middle is within
 * the rest about 9 times out of 10. With fewer than 8 values nothing is left out. */
function outliers(count) {
  let drop = -1, chance = 0.5 ** count;
  for (let k = 0, sum = chance; sum <= 0.05; sum += chance) {
    drop = k++;
    chance *= (count - k + 1) / k;
  }
  return Math.max(0, drop);
}

/** Compares the two visits of each pair, so that whatever slows down both of them does not count. */
function compare(pairs, pick) {
  const added = sorted(pairs.map((p) => pick(p.recorded) - pick(p.plain)));
  const drop = outliers(added.length);
  return { plain: middle(pairs.map((p) => pick(p.plain))), recorded: middle(pairs.map((p) => pick(p.recorded))),
    added: middle(added), low: added[drop], high: added.at(-1 - drop) };
}

/** Visits the app by turns in two Chromes that are open side by side. relive records one of them.
 * `fresh` has a function for each visit that leads to an unused server, if the app needs that. */
async function visit_in_turns(app, fresh) {
  const file = "/tmp/speed.relive", pairs = [];
  const recording = relive(["record", BLANK, file], { ACT_AS_USER: "1" });
  let other;
  try {
    const began = Date.now();
    const recorded = await get_ready(recording, BLANK);
    other = chrome(flags_of(recording.folder));
    const plain = await get_ready(other, "about:blank");
    const visit = (user) => {
      fresh?.shift()();
      return user.visit(app);
    };
    const time_left = (pair_ms) => !fresh && Date.now() + pair_ms / 2 < began + TIME;
    for (let pair_ms = 0; pairs.length < FEWEST_PAIRS || time_left(pair_ms);) {
      const pair_began = Date.now();
      // Always in this order. A Chrome that has just closed the app opens it more slowly, so both must
      // have rested for as long.
      pairs.push({ plain: await visit(plain), recorded: await visit(recorded) });
      pair_ms = Date.now() - pair_began;
    }
    await recorded.leave();
    setTimeout(() => recording.child.kill(), 10_000); // In case it does not notice.
  } catch (error) {
    recording.child.kill();
    throw error;
  } finally {
    other?.child.kill();
  }
  const { code, text } = await recording.ended;
  if (code !== 0) throw new Error(`relive record failed: ${text}`);
  // Without this, a relive that was not watching would look wonderfully fast.
  const { responses } = JSON.parse(readFileSync(file, "utf8"));
  if (responses.length <= pairs.length) throw new Error("relive did not record every visit");
  return pairs.slice(COLD_PAIRS);
}

export async function measure(app, fresh) {
  const machine_load = [loadavg()[0]];
  const pairs = await visit_in_turns(app, fresh);
  machine_load.push(loadavg()[0]);
  // Some actions change nothing on the page, such as a click into a field.
  const seen = Object.keys(pairs[0].plain.reactions)
    .filter((i) => pairs.some((p) => p.plain.reactions[i] > 0 || p.recorded.reactions[i] > 0));
  const total = ({ reactions }) => seen.reduce((sum, i) => sum + reactions[i], 0);
  return { load: compare(pairs, (visit) => visit.load), reactions: { count: seen.length, ...compare(pairs, total) },
    machine_load, pairs };
}
