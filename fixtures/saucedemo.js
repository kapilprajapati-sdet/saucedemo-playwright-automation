import { test as base, expect } from "@playwright/test";
import path from "path";
import fs from "fs";
import { LoginPage } from "../pages/LoginPage.js";
import { InventoryPage } from "../pages/InventoryPage.js";
import { ItemPage } from "../pages/ItemPage.js";
import { CartPage } from "../pages/CartPage.js";
import { CheckoutPage } from "../pages/CheckoutPage.js";
import { MenuPage } from "../pages/MenuPage.js";
import { CatalogPage } from "../pages/CatalogPage.js";
import { SESSION_COOKIE, SESSION_MINUTES, USERS } from "./testData.js";
import {
  captureTestFailure,
  getWarnings,
  getTestDiagnostics,
  recordDiagnostic,
  monitorPageDiagnostics,
  setPageRef,
  logAction,
} from "../utils/helper.js";

const CLEANUP_TIMEOUT_MS = Number(process.env.PW_CLEANUP_TIMEOUT_MS) || 15_000;

/** Runs a cleanup step with a time limit. A cleanup problem never fails a test. */
async function bestEffortCleanup(label, operation, timeoutMs = CLEANUP_TIMEOUT_MS) {
  let timer;
  try {
    await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} exceeded ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } catch (error) {
    console.warn(`[PLAYWRIGHT CLEANUP] ${label}: ${error.message || String(error)}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Appends this test's log to diagnostics/shard-NN.json (read by the reporters). */
async function persistShardDiagnostics() {
  const shard = String(Number(process.env.SHARD) || 0).padStart(2, "0");
  const dir = path.resolve(process.env.PW_DIAGNOSTICS_DIR || "diagnostics");
  const file = path.join(dir, `shard-${shard}.json`);
  await fs.promises.mkdir(dir, { recursive: true });
  let existing = [];
  try {
    existing = JSON.parse(await fs.promises.readFile(file, "utf8"));
  } catch {
    /* first test of this shard */
  }
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(temporary, JSON.stringify([...existing, ...getTestDiagnostics()], null, 2));
  await fs.promises.rename(temporary, file);
}

export const test = base.extend({
  /**
   * One clean browser context per test, with diagnostics and evidence:
   *   FAIL / WARNING / retry → video; FAIL → screenshot with the reason.
   * Trace and the plain failure screenshot come from playwright.config.js.
   */
  context: async ({ browser }, use, testInfo) => {
    const videoDir = testInfo.outputPath("recorded-videos");
    let context;
    try {
      context = await browser.newContext({
        recordVideo: { dir: videoDir, size: { width: 1366, height: 768 } },
      });
    } catch (error) {
      recordDiagnostic({
        severity: "error",
        message: error.message || String(error),
        stackTrace: error.stack || "",
        source: "browser-launch",
      });
      await persistShardDiagnostics();
      throw error;
    }

    const videos = new Set();
    context.on("page", (page) => {
      const video = page.video();
      if (video) videos.add(video);
      monitorPageDiagnostics(page);
    });

    const failed = () => ["failed", "timedOut"].includes(testInfo.status);
    try {
      await use(context);
    } finally {
      if (failed()) {
        const page = context.pages().filter((candidate) => !candidate.isClosed()).at(-1);
        await bestEffortCleanup("capture failure evidence", () => captureTestFailure(page, testInfo));
      }
      const keepVideo = failed() || getWarnings().length > 0 || testInfo.retry > 0;

      // A video file is complete only after its context has closed.
      await bestEffortCleanup("close browser context", () => context.close());
      let index = 0;
      for (const video of keepVideo ? videos : []) {
        index += 1;
        await bestEffortCleanup(`attach video ${index}`, async () => {
          await testInfo.attach(`browser-video-${index}`, {
            path: await video.path(),
            contentType: "video/webm",
          });
        });
      }
      await bestEffortCleanup("remove recorded videos", () =>
        fs.promises.rm(videoDir, { recursive: true, force: true })
      );
      await persistShardDiagnostics();
    }
  },

  page: async ({ context }, use) => {
    const page = await context.newPage();
    setPageRef(page); // status bar, popups and warning screenshots are drawn on this page
    await use(page);
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  inventoryPage: async ({ page }, use) => use(new InventoryPage(page)),
  itemPage: async ({ page }, use) => use(new ItemPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  menuPage: async ({ page }, use) => use(new MenuPage(page)),
  catalogPage: async ({ page }, use) => use(new CatalogPage(page)),

  /**
   * startSession(user): logs in by setting the site's own session cookie.
   * The login form itself is covered by specs 01-03; every other test starts
   * here, so it is faster and does not fail because of the login page.
   */
  startSession: async ({ context, baseURL }, use) => {
    await use(async (username = USERS.standard) => {
      logAction(`Start session as ${username}`);
      await context.addCookies([
        {
          name: SESSION_COOKIE,
          value: username,
          url: baseURL,
          expires: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
        },
      ]);
    });
  },
});

export { expect };
