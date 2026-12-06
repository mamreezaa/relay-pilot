import { defineConfig, devices } from '@playwright/test'

const desktop = { width: 1280, height: 800 }
const mobile = { width: 375, height: 667 }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: desktop } },
    { name: 'chromium-mobile', use: { ...devices['Desktop Chrome'], viewport: mobile } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'], viewport: desktop } },
    { name: 'firefox-mobile', use: { ...devices['Desktop Firefox'], viewport: mobile } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'], viewport: desktop } },
    { name: 'webkit-mobile', use: { ...devices['Desktop Safari'], viewport: mobile } },
  ],
})
