// Keycloak 26.7.3: opening a group inside another group breaks the page.
export default {
  title: "Keycloak",
  link: "https://github.com/keycloak/keycloak/issues/52241",
  image: "quay.io/keycloak/keycloak:26.7.3",
  command: ["start-dev"],
  env: { KC_BOOTSTRAP_ADMIN_USERNAME: "admin", KC_BOOTSTRAP_ADMIN_PASSWORD: "battle-test-1" },
  port: 8080,
  path: "/admin/master/console/#/master/groups",
  bug: /Cannot read properties of null \(reading 'map'\)/,

  async prepare(url) {
    const { access_token } = await (await fetch(url + "/realms/master/protocol/openid-connect/token", { method: "POST",
      body: new URLSearchParams({ grant_type: "password", client_id: "admin-cli", username: "admin", password: "battle-test-1" }) })).json();
    const add = async (path, name) => {
      const reply = await fetch(url + "/admin/realms/master/groups" + path, { method: "POST", body: JSON.stringify({ name }),
        headers: { "content-type": "application/json", authorization: "Bearer " + access_token } });
      if (!reply.ok) throw new Error(`could not add ${name}: ${await reply.text()}`);
      return reply.headers.get("location")?.split("/").pop();
    };
    await add(`/${await add("", "Parents")}/children`, "Child");
  },

  async steps(user) {
    await user.type("#username", "admin");
    await user.type("#password", "battle-test-1");
    await user.enter();
    // The arrow in the list of groups, then the group it uncovers.
    await user.click(".pf-v5-c-tree-view__node-toggle");
    await user.click_text("Child");
  },
};
