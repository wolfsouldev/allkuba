import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: {
    baseURL: process.env.BETTER_AUTH_URL,
    viewport: { width: 390, height: 844 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command:
      "node_modules/.bin/next start -H 127.0.0.1 -p " +
      new URL(process.env.BETTER_AUTH_URL!).port,
    url: process.env.BETTER_AUTH_URL + "/login",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
