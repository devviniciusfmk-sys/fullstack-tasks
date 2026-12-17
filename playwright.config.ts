import { defineConfig, devices } from "@playwright/test";

// End-to-end tests: the real API (in-memory store, no database needed) and
// the Vite dev server, driven by Chromium. `npm run e2e` starts both.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    // Locally you can point this at an installed Chrome: PW_CHANNEL=chrome.
    channel: process.env.PW_CHANNEL,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // 360px wide: the small Android width, narrower than the Pixel 7 itself.
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
  ],
  webServer: [
    {
      command: "npm --workspace apps/api run dev",
      url: "http://localhost:3001/health",
      env: { PORT: "3001", JWT_SECRET: "e2e-only-secret" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm --workspace apps/web run dev -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
