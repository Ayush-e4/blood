// Acts as a person in the Chrome that relive opened, with real mouse and key events.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const open = (url) => new Promise((done, fail) => {
  const socket = new WebSocket(url);
  socket.onopen = () => done(socket);
  socket.onerror = () => fail(new Error("could not reach Chrome"));
});

async function find_tab(folder, address) {
  for (const name of readdirSync(folder).filter((n) => n.startsWith("relive-"))) {
    try {
      const [port] = readFileSync(join(folder, name, "DevToolsActivePort"), "utf8").split("\n");
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const tab = tabs.find((t) => t.type === "page" && t.url.startsWith(address));
      if (tab) return tab.webSocketDebuggerUrl;
    } catch {} // Chrome is still starting.
  }
}

/** Waits for the page relive opens. Its Chrome profile is in `folder`. */
export async function find_user(folder, address = "http", Kind = User) {
  for (const end = Date.now() + 30_000; Date.now() < end; await sleep(50)) {
    const url = await find_tab(folder, address);
    if (url) {
      const user = new Kind(await open(url));
      await user.call("Page.enable");
      return user;
    }
  }
  throw new Error("relive opened no page");
}

export class User {
  constructor(socket) {
    this.socket = socket;
    this.last = 0;
    this.waiting = new Map();
    socket.onmessage = ({ data }) => {
      const reply = JSON.parse(data);
      if (reply.method === "Page.javascriptDialogOpening") this.agree(reply.params);
      this.waiting.get(reply.id)?.(reply);
      this.waiting.delete(reply.id);
    };
  }

  call(method, params = {}) {
    return new Promise((done, fail) => {
      const id = ++this.last;
      this.waiting.set(id, ({ error, result }) => error ? fail(new Error(`${method}: ${error.message}`)) : done(result));
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  /** Says yes to a pop-up question, such as whether to leave a form that is not saved. */
  async agree({ type }) {
    this.asked = [...this.asked ?? [], type];
    await sleep(300);
    await this.call("Page.handleJavaScriptDialog", { accept: true }).catch(() => {}); // Already closed.
  }

  /** Only for looking. Everything the user does must be an input event. */
  async look(expression) {
    return (await this.call("Runtime.evaluate", { expression, returnByValue: true })).result.value;
  }

  async until(what, expression, limit = 20_000) {
    for (const end = Date.now() + limit; Date.now() < end; await sleep(50)) {
      const found = await this.look(expression).catch(() => null);
      if (found) return found;
    }
    throw new Error(`the user waited for ${what}, but it never came`);
  }

  sees(text) {
    return this.until(`"${text}"`, `document.body?.innerText.includes(${JSON.stringify(text)})`);
  }

  /** Gives the page time to react. The speed test measures that time instead, see `speed.mjs`. */
  react(ms) { return sleep(ms); }

  click(selector) { return this.click_on(selector, `document.querySelector(${JSON.stringify(selector)})`); }

  /** Clicks the innermost visible element that shows exactly this text. */
  click_text(text) {
    return this.click_on(`"${text}"`, `[...document.querySelectorAll("body *")].findLast((el) =>
      el.innerText?.trim() === ${JSON.stringify(text)} && el.getClientRects().length)`);
  }

  /** Waits until `found` has given the same element for a while. A page that is still loading may
   *  replace a form, and what was typed is lost. */
  async settles(what, found) {
    let last, since = 0;
    for (const end = Date.now() + 20_000; Date.now() < end; await sleep(50)) {
      const { result } = await this.call("Runtime.evaluate", { expression: found }).catch(() => ({}));
      const seen = result?.objectId && (await this.call("DOM.describeNode", { objectId: result.objectId }).catch(() => null))?.node.backendNodeId;
      if (!seen || seen !== last) [last, since] = [seen, Date.now()];
      else if (Date.now() - since > 300) return;
    }
    throw new Error(`the user waited for ${what}, but it never came`);
  }

  /** Clicks what the script `found` gives, once the page has loaded, as a person would. */
  async click_on(what, found) {
    await this.settles(what, found);
    const [x, y] = await this.until(what, `(() => {
      const el = document.readyState === "complete" && ${found};
      if (!el) return null;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const box = el.getBoundingClientRect();
      return box.width && [box.x + box.width / 2, box.y + box.height / 2];
    })()`);
    await this.call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    for (const type of ["mousePressed", "mouseReleased"]) {
      await this.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    }
    await this.react(300);
  }

  async press(key, text) {
    const code = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8 }[key];
    await this.call("Input.dispatchKeyEvent", { type: "keyDown", key, text, windowsVirtualKeyCode: code });
    await this.call("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode: code });
    await sleep(40);
  }

  async type(selector, text) {
    await this.click(selector);
    for (const letter of text) await this.press(letter, letter);
    await this.react(0);
  }

  async key(key, text) {
    await this.press(key, text);
    await this.react(0);
  }

  enter() { return this.key("Enter", "\r"); }

  /** Looks at the result for a second, then closes the tab. */
  async leave() {
    await sleep(1000);
    this.socket.send(JSON.stringify({ id: ++this.last, method: "Page.close" }));
  }
}
