// Vault 1.16.2: a secret with an empty value cannot be shown.
export default {
  title: "Vault",
  link: "https://github.com/hashicorp/vault/issues/26709",
  image: "hashicorp/vault:1.16.2",
  env: { VAULT_DEV_ROOT_TOKEN_ID: "root", SKIP_SETCAP: "1" },
  port: 8200,
  path: "/ui/vault/secrets/secret/kv/demo/details",
  bug: /Cannot convert undefined or null to object/,

  async prepare(url) {
    const made = await fetch(url + "/v1/secret/data/demo", { method: "POST", headers: { "X-Vault-Token": "root" }, body: '{"data":{"key":null}}' });
    if (!made.ok) throw new Error("could not save a secret: " + await made.text());
  },

  async steps(user) {
    await user.type("#token", "root");
    await user.click("#auth-submit");
    await user.sees("Version");
  },
};
