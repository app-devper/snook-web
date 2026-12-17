import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
    env: { TZ: "Asia/Bangkok" },
  },
});
