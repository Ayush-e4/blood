// Aspire dashboard 13.0.0: opening the MCP dialog without a server breaks the page.
export default {
  title: "Aspire dashboard",
  link: "https://github.com/microsoft/aspire/issues/13312",
  image: "mcr.microsoft.com/dotnet/aspire-dashboard:13.0.0",
  env: { DOTNET_DASHBOARD_UNSECURED_ALLOW_ANONYMOUS: "true" },
  port: 18888,
  bug: /unhandled error|error has occurred/i,

  async steps(user) {
    await user.click("fluent-button[title='MCP Server']");
  },
};
