/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "gran-no-channels",
      severity: "error",
      comment: "GRAN must not import channels directly — use platform-kernel NotificationService",
      from: { path: "^packages/gran" },
      to: { path: "^packages/channels" },
    },
    {
      name: "kernel-no-domain",
      severity: "error",
      comment: "Platform kernel must not depend on domain modules",
      from: { path: "^packages/platform-kernel" },
      to: { path: "^packages/(gran|scheduler)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
  },
};
