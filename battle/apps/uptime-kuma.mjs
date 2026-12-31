// Uptime Kuma 2.0.0-beta.0: a mistake in the request body is not explained, and saving does nothing.
export default {
  title: "Uptime Kuma",
  link: "https://github.com/louislam/uptime-kuma/issues/5323",
  image: "louislam/uptime-kuma:2.0.0-beta.0",
  env: { UPTIME_KUMA_DB_TYPE: "sqlite" },
  port: 3001,
  once: true,
  path: "/setup",
  bug: /error is not a function/,

  async steps(user) {
    await user.type("#floatingInput", "tester");
    await user.type("#floatingPassword", "battle-test-1");
    await user.type("#repeat", "battle-test-1");
    await user.click("button[type=submit]");
    await user.click_text("Add New Monitor");
    await user.type("#name", "Shop");
    await user.type("#url", "localhost");
    await user.type("#body", "hello");
    await user.click("#monitor-submit-btn");
  },
};
