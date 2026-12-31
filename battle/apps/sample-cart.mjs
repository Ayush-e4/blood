// The sample shop, to check the battle test itself.
export default {
  title: "Sample shop",
  link: "examples/cart/server.py",
  image: "python:3-alpine",
  files: "examples/cart",
  command: ["python3", "/files/server.py", "3000"],
  port: 3000,
  bug: /TypeError: Cannot read properties of null/,
  async steps(user) {
    await user.click("[data-testid=add-1]");
    await user.type("#code", "OLD");
    await user.click("#apply");
  },
};
