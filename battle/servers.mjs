// For steps that work only once on a running app: every visit gets a server of its own.
import { connect, createServer } from "node:net";

/** Makes `http://localhost:PORT` lead to one of several servers that all listen on that port. Gives
 * the function that chooses the server. */
export async function switchboard(port) {
  const open = new Set();
  let server;
  const board = createServer({ noDelay: true }, (near) => {
    const far = connect({ host: server, port, noDelay: true });
    for (const [one, other] of [[near, far], [far, near]]) {
      open.add(one);
      one.pipe(other);
      one.on("error", () => {}); // It closes next.
      one.on("close", () => { open.delete(one); other.destroy(); });
    }
  });
  await new Promise((done, fail) => board.on("error", fail).listen(port, "127.0.0.1", done));
  return (name) => {
    server = name;
    // Chrome keeps connections for later, and they would still lead to the server before.
    for (const socket of open) socket.destroy();
  };
}
