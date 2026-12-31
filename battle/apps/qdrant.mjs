// Qdrant 1.14.1: searching the collections leaves a white page.
export default {
  title: "Qdrant",
  link: "https://github.com/qdrant/qdrant-web-ui/issues/302",
  image: "qdrant/qdrant:v1.14.1",
  port: 6333,
  path: "/dashboard#/collections",
  bug: /Cannot read properties of undefined \(reading 'length'\)/,

  async prepare(url) {
    const made = await fetch(url + "/collections/demo", { method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ vectors: { size: 4, distance: "Cosine" } }) });
    if (!made.ok) throw new Error("could not create a collection: " + await made.text());
  },

  async steps(user) {
    await user.sees("demo");
    await user.type("input[type=text],input[type=search],input[placeholder]", "d");
  },
};
