// Livebook 0.14.0: a correct file address is refused.
export default {
  title: "Livebook",
  link: "https://github.com/livebook-dev/livebook/issues/2782",
  image: "ghcr.io/livebook-dev/livebook:0.14.0",
  env: { LIVEBOOK_TOKEN_ENABLED: "false" },
  port: 8080,
  path: "/open/url",
  bug: /must be a valid URL/,

  async steps(user) {
    await user.type("input[name='data[url]']", "file:///data/test.livemd");
    await user.enter();
    await user.sees("must be a valid URL");
  },
};
