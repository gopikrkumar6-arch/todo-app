import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Tests the production build, so run `npm run build` first. Each run gets a new database.
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  webServer: {
    command: "npm run db:migrate && npm start -- -p 3100",
    url: `${baseURL}/api/health`,
    env: {
      DATABASE_URL: `file:${join(tmpdir(), `todo-e2e-${Date.now()}`, "e2e.db").replaceAll("\\", "/")}`,
      BETTER_AUTH_SECRET: "end-to-end-test-secret-that-is-long-enough",
      BETTER_AUTH_URL: baseURL,
      SMTP_URL: "",
    },
  },
});
