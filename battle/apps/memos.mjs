// Memos 0.26.0: editing a shortcut opens the dialog for a new one.
const USER = { username: "tester", password: "battle-test-1" };

export default {
  title: "Memos",
  link: "https://github.com/usememos/memos/issues/5576",
  image: "neosmemo/memos:0.26.0",
  port: 5230,
  path: "/auth",
  bug: /Create shortcut/i,

  // Signing up in the browser sends this version into endless redirects.
  async prepare(url) {
    const send = async (path, body, token) => {
      const reply = await fetch(url + "/api/v1/" + path, { method: "POST", body: JSON.stringify(body),
        headers: { "content-type": "application/json", ...(token && { authorization: "Bearer " + token }) } });
      if (!reply.ok) throw new Error(`${path}: ${await reply.text()}`);
      return reply.json();
    };
    const { name } = await send("users", { ...USER, role: "ADMIN" });
    const { accessToken } = await send("auth/signin", { passwordCredentials: USER });
    await send(name + "/shortcuts", { title: "Pinned", filter: "pinned" }, accessToken);
  },

  async steps(user) {
    await user.type("input[placeholder=Username]", USER.username);
    await user.type("input[placeholder=Password]", USER.password);
    await user.click_text("Sign in");
    await user.sees("Pinned");
    await user.click("svg[aria-haspopup=menu]");
    await user.click_text("Edit");
    await user.sees("Filter");
  },
};
