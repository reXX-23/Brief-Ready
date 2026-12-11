import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/auth",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node tests/auth/mock-backend.mjs", url: "http://127.0.0.1:18080/health", reuseExistingServer: false },
    {
      command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3100",
      url: "http://127.0.0.1:3100/login",
      env: { BACKEND_API_URL: "http://127.0.0.1:18080", BRIEFREADY_AUTH_TEST: "1" },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
