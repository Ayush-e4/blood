// Gitea 1.24.2: turning the wiki of a repository off breaks its settings page.
const USER = { name: "tester", password: "battle-test-1" };

export default {
  title: "Gitea",
  link: "https://github.com/go-gitea/gitea/issues/35011",
  image: "gitea/gitea:1.24.2",
  env: { GITEA__security__INSTALL_LOCK: "true", GITEA__server__ROOT_URL: "http://localhost:3000/" },
  port: 3000,
  path: "/user/login?redirect_to=%2ftester%2fdemo%2fsettings",
  bug: /Cannot read properties of null \(reading 'length'\)/,

  async prepare(url) {
    const page = await fetch(url + "/user/sign_up");
    const cookie = page.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const _csrf = /name="_csrf" value="([^"]+)"/.exec(await page.text())?.[1] ?? "";
    await fetch(url + "/user/sign_up", { method: "POST", headers: { cookie }, redirect: "manual", body: new URLSearchParams({
      _csrf, user_name: USER.name, email: "tester@example.com", password: USER.password, retype: USER.password }) });
    const made = await fetch(url + "/api/v1/user/repos", { method: "POST", body: JSON.stringify({ name: "demo", auto_init: true }),
      headers: { "content-type": "application/json", authorization: "Basic " + btoa(USER.name + ":" + USER.password) } });
    if (!made.ok) throw new Error("could not create a repository: " + await made.text());
  },

  async steps(user) {
    await user.type("#user_name", USER.name);
    await user.type("#password", USER.password);
    await user.enter();
    await user.click("input[name=enable_wiki]");
  },
};
