import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: "list",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:3100",
    headless: true,
  },
  webServer: {
    command: "node dist/index.js",
    url: "http://127.0.0.1:3100/health",
    reuseExistingServer: false,
    env: {
      PORT: "3100",
      ADMIN_TOKEN: "e2e-admin-token",
      SESSION_SECRET: "e2e-session-secret",
      WEBHOOK_SECRET: "e2e-webhook-secret",
      RATE_LIMIT_MAX: "5000",
    },
  },
});
