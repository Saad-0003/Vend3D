import { defineConfig, devices } from "@playwright/test";

// Public journeys only. Never reuse a developer server or inherit a deployed base URL.
const baseURL = "http://localhost:3417";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: /(?:^|[/\\])(?:guest|info-pages|legal-pages|public-layout|hero-entry|studio-public)\.spec\.ts$/,
  grepInvert: /checkout terms checkbox/,
  forbidOnly: true,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--enable-unsafe-swiftshader"] },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3417",
    url: baseURL + "/contact",
    reuseExistingServer: false,
    timeout: 120_000,
    stderr: "ignore",
  },
});
