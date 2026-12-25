// @ts-check

import "dotenv/config";
import { defineConfig } from "@playwright/test";
import path from "path";

const testResultsDir = process.env.PW_TEST_RESULTS_DIR || "test-results";
const htmlReportDir = process.env.PW_HTML_REPORT_DIR || "playwright-report";
const blobReportDir = process.env.PW_BLOB_REPORT_DIR || "blob-report";

/**
 * Every run emits JSON, JUnit and HTML reports.
 * CI additionally emits a blob report, so the shards can be merged into one report.
 */
const reporter = [
  ["list"],
  ["json", { outputFile: path.join(testResultsDir, "results.json") }],
  ["junit", { outputFile: path.join(testResultsDir, "junit.xml") }],
  ["html", { open: "never", outputFolder: htmlReportDir }],
];

if (process.env.ENABLE_EMAIL_REPORTER === "true") {
  reporter.push(["./reporter/email-reporter.cjs"]);
}

if (process.env.CI) {
  reporter.push(["blob", { outputDir: blobReportDir }]);
}

const headless = process.env.HEADLESS === "true";

export default defineConfig({
  testDir: "./tests",
  outputDir: testResultsDir,
  testMatch: "**/*.spec.js",
  globalSetup: "./fixtures/globalSetup.js",

  // Lets CI distribute single tests (not whole spec files) across shards.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,

  // One worker per machine: the step / validation overlays and the per-shard
  // diagnostics file belong to one running test. Parallelism comes from CI shards.
  workers: 1,

  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter,

  use: {
    baseURL: process.env.BASE_URL || "https://www.saucedemo.com",
    headless,
    // Visible browser: maximized window, page as large as the window (zoom 100%).
    // Hidden browser (CI): there is no screen, so a fixed size is used.
    viewport: headless ? { width: 1366, height: 768 } : null,
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Video is recorded by fixtures/saucedemo.js: it is also kept for warnings.
    video: "off",
    launchOptions: {
      slowMo: Number(process.env.PW_SLOWMO || 0),
      args: headless ? [] : ["--start-maximized"],
    },
  },

  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});