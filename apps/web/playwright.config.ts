import { defineConfig, devices } from "@playwright/test";

import { GATED } from "./e2e/gated";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // E2E_GPU=1 renders WebGL on the real GPU instead of in software, for timing the full studio.
    ...(process.env.E2E_GPU && {
      launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] },
    }),
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
    },
  ],
  webServer: [
    {
      command: `pnpm start --port ${PORT}`,
      url: `http://localhost:${PORT}/en`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // The studio's own tests need no invitation.
      env: { STUDIO_ACCESS: "open" },
    },
    {
      // The same build with the waitlist in force, on a database of its own.
      command: `node scripts/migrate.mjs --create && pnpm start --port ${GATED.port}`,
      url: `${GATED.env.APP_URL}/en`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: GATED.env,
    },
  ],
});
