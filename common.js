/**
 * Common test workflow — every spec imports `test` / `expect` from here.
 *
 *   tests/*.spec.js  →  pages/*.js  →  locators/*.js
 *         │
 *         └── common.js (this file) → utils/helper.js
 *
 * Provides, for EVERY test in EVERY spec file:
 *   - Global setup / teardown via an automatic fixture (the browser
 *     context itself comes from fixtures/saucedemo.js):
 *       · per-test context + diagnostics stream (opened before the browser
 *         context launches, so launch diagnostics belong to this test)
 *       · START banner and TEST CASE RESULT banner
 *       · "sauce-diagnostics" JSON attachment (logs, warnings, errors)
 *   - test.step() logging: every step is printed as [STEP], becomes the
 *     "current step" for warning/failure overlays, and updates the status bar.
 *   - Re-exports of the helper functions tests are allowed to call directly.
 *
 * Console / page-error / network monitoring and failure evidence
 * (screenshot + overlay, trace, video) are attached to every page by
 * fixtures/saucedemo.js through utils/helper.js.
 *
 * An auto fixture (rather than top-level beforeEach/afterEach hooks) is used
 * because hooks in a shared module only attach to the first spec file that
 * imports it — Node caches the module.
 */
import { test as sauceTest, expect } from "./fixtures/saucedemo.js";
import { beginTestCase, endTestCase, logTestStep } from "./utils/helper.js";

export const test = sauceTest.extend({
  sauceTestCase: [
    async ({}, use, testInfo) => {
      beginTestCase(testInfo);
      await use(undefined);
      const summary = endTestCase(testInfo);
      await testInfo
        .attach("sauce-diagnostics", {
          body: JSON.stringify(
            {
              ...summary,
              playwrightStatus: testInfo.status,
              duration: testInfo.duration,
              testFile: testInfo.file,
            },
            null,
            2
          ),
          contentType: "application/json",
        })
        .catch(() => {});
    },
    { auto: true },
  ],
});

/**
 * Caller location of a test.step() call, so the HTML report keeps pointing
 * at the spec line rather than at this wrapper.
 */
function callerLocation() {
  const lines = String(new Error().stack || "").split("\n").slice(3);
  for (const line of lines) {
    const match = line.match(/\(?((?:file:\/\/\/?)?[^()]+?):(\d+):(\d+)\)?\s*$/);
    if (!match || /node_modules|[\\/]common\.js/.test(match[1])) continue;
    let file = match[1].replace(/^\s*at\s+/, "");
    if (file.startsWith("file://")) file = decodeURIComponent(new URL(file).pathname).replace(/^\/([A-Za-z]:)/, "$1");
    return { file, line: Number(match[2]), column: Number(match[3]) };
  }
  return undefined;
}

// test.step(): log [STEP] + update status bar, then run the step body.
const playwrightStep = test.step;
function loggedStep(title, body, options = {}) {
  const location = callerLocation();
  return playwrightStep(
    title,
    async (stepInfo) => {
      await logTestStep(title);
      return body(stepInfo);
    },
    location ? { location, ...options } : options
  );
}
loggedStep.skip = playwrightStep.skip;
test.step = loggedStep;

export { expect };

export {
  logInfo,
  addWarning,
  addError,
  beginTestPhase,
  reportKnownDefect,
  expectBrowserErrors,
} from "./utils/helper.js";
