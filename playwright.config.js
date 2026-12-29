import { defineConfig } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "tests/browser",
  outputDir: "test-results",
  forbidOnly: true,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${PORT}/`, browserName: "chromium" },
  webServer: {
    command:
      "uv run python scripts/build_site.py && " +
      `uv run python -m http.server ${PORT} --bind 127.0.0.1 -d dist`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
  },
});
