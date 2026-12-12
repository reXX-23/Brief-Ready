import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  outputDir: "test-results-live",
  testDir: "./tests/live", workers: 1, fullyParallel: false,
  timeout: 120_000, expect: { timeout: 25_000 },
  use: { baseURL: "http://localhost:3000", trace: "off", screenshot: "off", video: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
