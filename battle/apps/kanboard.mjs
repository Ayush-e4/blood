// Kanboard 1.2.60: pressing Enter on a project search without results throws.
export default {
  title: "Kanboard",
  link: "https://github.com/kanboard/kanboard/issues/6135",
  image: "kanboard/kanboard:v1.2.60",
  port: 80,
  bug: /Cannot read properties of null \(reading 'data'\)/,

  async prepare(url) {
    const made = await (await fetch(url + "/jsonrpc.php", { method: "POST", headers: { authorization: "Basic " + btoa("admin:admin") },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "createMyPrivateProject", params: { name: "Demo" } }) })).json();
    if (!made.result) throw new Error("could not create a project: " + JSON.stringify(made));
  },

  async steps(user) {
    await user.type("#form-username", "admin");
    await user.type("#form-password", "admin");
    await user.enter();
    await user.type("input.select-dropdown-input", "NoSuchProject");
    await user.enter();
  },
};
