import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["tests/web/**/*.test.js"],
    coverage: {
      provider: "v8",
      include: ["web/js/**/*.js"],
      // main.js は、本物のブラウザーの機能をつなぐだけのファイル。tests/browser で動かす
      exclude: ["web/js/main.js"],
      reporter: ["text", "lcov"],
      reportsDirectory: "reports/web",
    },
  },
});
