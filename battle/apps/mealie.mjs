// Mealie 3.8.0: removing a category from a recipe does nothing.
export default {
  title: "Mealie",
  link: "https://github.com/mealie-recipes/mealie/issues/6770",
  image: "ghcr.io/mealie-recipes/mealie:v3.8.0",
  port: 9000,
  path: "/g/home/r/tomato",
  bug: /removeByIndex is not a function/,

  async prepare(url) {
    const { access_token } = await (await fetch(url + "/api/auth/token", { method: "POST",
      body: new URLSearchParams({ username: "changeme@example.com", password: "MyPassword" }) })).json();
    const send = async (method, path, body) => {
      const reply = await fetch(url + "/api/" + path, { method, body: JSON.stringify(body),
        headers: { "content-type": "application/json", authorization: "Bearer " + access_token } });
      if (!reply.ok) throw new Error(`${path}: ${await reply.text()}`);
      return reply.json();
    };
    const category = await send("POST", "organizers/categories", { name: "Soup" });
    const slug = await send("POST", "recipes", { name: "Tomato" });
    await send("PATCH", "recipes/" + slug, { recipeCategory: [category] });
  },

  async steps(user) {
    // The first time, the page fills the fields in by itself.
    await user.until("the login to be filled in", "document.querySelector('#password')?.value");
    await user.click("button[type=submit]");
    await user.click_text("I'm already set up, just bring me to the homepage");
    await user.click_text("Tomato");
    await user.sees("Last Made");
    await user.click("button:has(path[d^='M5,3C3.89'])"); // Edit has no name, only an icon.
    await user.click(".v-chip__close");
  },
};
