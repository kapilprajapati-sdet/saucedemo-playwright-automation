/**
 * Central automation helper (single helper module for the whole suite).
 *
 * Responsibilities:
 *   - Test-case context + lifecycle (START / TEST CASE RESULT banners)
 *   - Standardized logging: [INFO] [STEP] [ACTION] [VALIDATION] [PASS] [FAIL]
 *     [WARNING] [ERROR] — every line is also persisted to shard diagnostics
 *   - Reusable action / validation wrappers (runAction, validateAssertion)
 *   - Warning / error handling with on-page overlay + screenshot
 *   - Browser console / page-error / network monitoring (diagnostics)
 *   - Visual helpers: gradient status bar, numbered steps, element highlight
 *   - reportKnownDefect(): documented product bugs -> PASSED WITH WARNING
 *
 * Layering:  tests/*.spec.js → pages/*.js (BasePage) → utils/helper.js
 *            common.js drives the per-test lifecycle automatically.
 */
import fs from "fs";
import path from "path";

export const VISUAL_STEP_DELAY_MS = Number(
  process.env.VISUAL_STEP_DELAY_MS || process.env.PW_SLOWMO || 500
);
export const DIAG_DIR = process.env.PW_DIAGNOSTICS_DIR
  ? path.resolve(process.env.PW_DIAGNOSTICS_DIR)
  : path.join(process.cwd(), "diagnostics");
export const SCREENSHOT_DIR = path.join(process.cwd(), "test-results", "manual-shots");

let CURRENT_PAGE = null;
// testInfo of the running test: warning / error screenshots are attached to it
// so the email reporter maps evidence by test identity, never by file name.
let CURRENT_TEST_INFO = null;
let CURRENT_TC = "";
let CURRENT_FLOW = "";
let CURRENT_STEP = "";
let STEP_COUNTER = 0;
let INFOS = [];
let WARNINGS = [];
let ERRORS = [];
let TEST_DIAGNOSTICS = [];
let ACTIVE_TEST_TITLE = "";
/** @type {WeakMap<object, {tc:string, step:string}>} */
const PAGE_VISUAL_STATE = new WeakMap();

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}
ensureDir(DIAG_DIR);
ensureDir(SCREENSHOT_DIR);

function ts() {
  return new Date().toISOString();
}

function contextPrefix() {
  const parts = [];
  if (CURRENT_TC) parts.push(`(${CURRENT_TC})`);
  if (CURRENT_FLOW) parts.push(`[${CURRENT_FLOW}]`);
  return parts.join(" ");
}

function safeName(s) {
  return String(s || "shot")
    .substring(0, 60)
    .replace(/[^a-zA-Z0-9_\-]/g, "_");
}

// ─── Context ─────────────────────────────────────────────────────────────────

export function setPageRef(page) {
  CURRENT_PAGE = page;
}

export function getPageRef() {
  return CURRENT_PAGE;
}

export function getCurrentTestcase() {
  return CURRENT_TC;
}

export function setContext({ testcase, flow } = {}) {
  if (testcase !== undefined) {
    CURRENT_TC = testcase;
    CURRENT_STEP = "";
    STEP_COUNTER = 0;
  }
  if (flow !== undefined) CURRENT_FLOW = flow;
  logInfo("Context set");
}

export function clearDiagnostics() {
  INFOS = [];
  WARNINGS = [];
  ERRORS = [];
  STEP_COUNTER = 0;
  CURRENT_STEP = "";
}

export function beginTestDiagnostics(title) {
  TEST_DIAGNOSTICS = [];
  ACTIVE_TEST_TITLE = title;
}

export function recordDiagnostic({ severity, message, stackTrace = "", source = "application" }) {
  TEST_DIAGNOSTICS.push({
    timestamp: ts(),
    shard: Number(process.env.SHARD) || null,
    testName: ACTIVE_TEST_TITLE || CURRENT_TC || "UNKNOWN",
    severity,
    message: String(message || ""),
    stackTrace: String(stackTrace || ""),
    source,
  });
}

export function getTestDiagnostics() {
  return TEST_DIAGNOSTICS;
}

export function getWarnings() {
  return WARNINGS;
}
export function getErrors() {
  return ERRORS;
}
export function getInfos() {
  return INFOS;
}

// ─── Logging ─────────────────────────────────────────────────────────────────

export function logInfo(message, meta = {}) {
  const entry = {
    time: ts(),
    level: "info",
    test: CURRENT_TC,
    flow: CURRENT_FLOW,
    message,
    meta,
  };
  INFOS.push(entry);
  // Persist into shard diagnostics so the email reporter shows real step logs
  // (Step N, ✅ checks, etc.) — not only browser-memory snapshots.
  recordDiagnostic({
    severity: "info",
    message: CURRENT_FLOW
      ? `[${CURRENT_FLOW}] ${message}`
      : String(message || ""),
    stackTrace: meta && Object.keys(meta).length ? JSON.stringify(meta) : "",
    source: "test-step",
  });
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  console.log(`[INFO] ${entry.time} ${contextPrefix()} - ${message}${metaStr}`);
}

// ─── Structured logging (STEP / ACTION / VALIDATION / PASS / FAIL) ──────────
// Same line format as logInfo, tagged with the category. Persisted as
// severity "info" so shard warning/error counts are driven only by real
// warnings/errors (addWarning / addError / browser diagnostics).

function compactError(error, maxLength = 400) {
  const text = String(error?.message || error || "")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" | ");
  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
}

function writeTaggedLog(level, message, meta = {}) {
  const entry = {
    time: ts(),
    level: level.toLowerCase(),
    test: CURRENT_TC,
    flow: CURRENT_FLOW,
    message,
    meta,
  };
  INFOS.push(entry);
  recordDiagnostic({
    severity: "info",
    message: CURRENT_FLOW
      ? `[${CURRENT_FLOW}] [${level}] ${message}`
      : `[${level}] ${String(message || "")}`,
    stackTrace: meta && Object.keys(meta).length ? JSON.stringify(meta) : "",
    source: "test-step",
  });
  const metaStr = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  const line = `[${level}] ${entry.time} ${contextPrefix()} - ${message}${metaStr}`;
  if (level === "FAIL") console.error(line);
  else console.log(line);
}

export function logStep(message, meta = {}) {
  writeTaggedLog("STEP", message, meta);
}

export function logAction(message, meta = {}) {
  writeTaggedLog("ACTION", message, meta);
}

export function logValidation(message, meta = {}) {
  writeTaggedLog("VALIDATION", message, meta);
}

export function logPass(message, meta = {}) {
  writeTaggedLog("PASS", message, meta);
}

export function logFail(message, error) {
  const reason = error ? compactError(error) : "";
  writeTaggedLog("FAIL", reason ? `${message} - ${reason}` : message);
}

/**
 * Test-level step (called for every test.step() via common.js).
 * Logs [STEP], records it as the current step for warnings/failures and
 * refreshes the status-bar step text on the active page. Unlike showStep()
 * it never focuses/switches tabs, so wrapping a test step has no side effects
 * on the application under test.
 */
export async function logTestStep(title) {
  await flushValidationPopups(); // previous step's expect() popups finish first
  CURRENT_STEP = title;
  logStep(title);
  if (CURRENT_PAGE && !CURRENT_PAGE.isClosed()) {
    await updateStatusBar(CURRENT_PAGE, { step: title });
  }
}

// ─── Reusable action / validation wrappers ───────────────────────────────────

/**
 * [ACTION] actionText → run fn → [PASS] / [FAIL] (error is rethrown unchanged).
 */
export async function runAction(actionText, fn, { successMessage } = {}) {
  logAction(actionText);
  let result;
  try {
    result = await fn();
  } catch (error) {
    logFail(`${actionText} failed`, error);
    throw error;
  }
  logPass(successMessage || `${actionText} completed successfully`);
  return result;
}

/**
 * [VALIDATION] Checking label → run assertion → [PASS] / [FAIL].
 * The assertion's own error is rethrown unchanged, so expected results,
 * matchers and timeouts behave exactly as a bare expect() would.
 */
export async function validateAssertion(label, assertion, { successMessage, locator } = {}) {
  await flushValidationPopups();
  logValidation(`Checking ${label}`);
  // VALIDATING popup → highlight of the asserted element → assertion → PASS / FAIL popup.
  const popup = await openValidationPopup(CURRENT_PAGE, label, locator);
  let result;
  try {
    result = await popup.run(assertion);
  } catch (error) {
    logFail(`${label} validation failed`, error);
    await popup.close("FAIL");
    throw error;
  }
  logPass(successMessage || `${label} verified successfully`);
  await popup.close("PASS");
  return result;
}

// ─── Test-case lifecycle (driven by common.js auto fixture) ─────────────────

/**
 * "SD-TC-001-01 | Popup opens …" → { tcNumber: "SD-TC-001-01", tcTitle: "Popup opens …" }
 */
export function parseTestTitle(title) {
  const text = String(title || "").trim();
  const match = text.match(/^(SD-TC-[\w.-]+)\s*\|\s*(.+)$/);
  return match
    ? { tcNumber: match[1], tcTitle: match[2].trim() }
    : { tcNumber: "", tcTitle: text };
}

/**
 * Reset per-test state, open the per-test diagnostics stream and print the
 * START banner. Must run before the browser context is launched so launch
 * diagnostics are attributed to this test.
 * @param {import('@playwright/test').TestInfo} testInfo
 */
export function beginTestCase(testInfo) {
  clearDiagnostics();
  EXPECTED_ERRORS = [];
  beginTestDiagnostics(testInfo.titlePath.join(" › "));
  CURRENT_PAGE = null;
  CURRENT_TEST_INFO = testInfo;
  installTestPopupHooks(testInfo); // popups for every expect() + the test's PASS / FAIL
  const { tcNumber, tcTitle } = parseTestTitle(testInfo.title);
  setContext({ testcase: tcNumber ? `${tcNumber} ${tcTitle}` : tcTitle, flow: "" });
  const separator = "=".repeat(60);
  console.log(`\n${separator}`);
  logInfo(`START ${tcNumber ? `${tcNumber} - ` : ""}${tcTitle}`);
  console.log(separator);
}

/**
 * Start a new phase inside one test (e.g. first login → second login).
 * Resets step counter + warnings/errors and switches the context label.
 */
export function beginTestPhase(testcase, flow) {
  clearDiagnostics();
  setContext({ testcase, flow });
}

export function getSummary() {
  return {
    testcase: CURRENT_TC,
    flow: CURRENT_FLOW,
    currentStep: CURRENT_STEP,
    infos: [...INFOS],
    warnings: [...WARNINGS],
    errors: [...ERRORS],
  };
}

/**
 * Print the TEST CASE RESULT banner and return the per-test summary.
 * @param {import('@playwright/test').TestInfo} testInfo
 */
export function endTestCase(testInfo) {
  const { tcNumber, tcTitle } = parseTestTitle(testInfo.title);
  const status =
    testInfo.status === "passed"
      ? "PASS"
      : testInfo.status === "skipped"
        ? "SKIP"
        : "FAIL";
  const separator = "=".repeat(60);
  console.log(`\n${separator}`);
  console.log("TEST CASE RESULT");
  console.log(`${tcNumber || "NO-TC"} - ${tcTitle}`);
  console.log(
    `STATUS: ${status} | WARNINGS: ${WARNINGS.length} | ERRORS: ${ERRORS.length} | DURATION: ${testInfo.duration}ms`
  );
  if (status === "FAIL") {
    const reason = (testInfo.errors || []).map((e) => compactError(e)).filter(Boolean).join(" | ");
    logFail(`${tcNumber || tcTitle}; last step: ${CURRENT_STEP || "Not started"}`, reason);
  }
  console.log(separator);
  return { status, ...getSummary() };
}

// ─── Browser diagnostics monitoring ──────────────────────────────

/** Expected / harmless noise — never counts as DIAG error/warning for shard status or email. */
export const DIAG_NOISE = [
  // Sauce Labs' own error-tracking demo endpoint (placeholder token, always rejected)
  /backtrace\.io/i,
  // Web fonts: cosmetic only
  /fonts\.(googleapis|gstatic)\.com/i,
  // Third-party script of the site uses the deprecated unload event
  /Permissions policy violation: unload/i,
  // saucedemo.com is a single-page app on GitHub Pages: opening /cart.html directly
  // answers 404 and is then redirected to the app. Only *.html deep links are noise;
  // a 404 on an image / script / stylesheet is still reported.
  /status of 404[^]*\/[\w-]+\.html(\?|\s|$)/i,
  // Requests cancelled because the page navigated away
  /net::ERR_ABORTED/i,
  /Tracing has been already started/i,
  /Must start tracing before stopping/i,
  /Target page, context or browser has been closed/i,
  /No target with given id found/i,
  /Protocol error\s*\(Target\./i,
];

/** Errors the running test provokes on purpose (reset for every test). */
let EXPECTED_ERRORS = [];

/**
 * Declares browser errors that are part of the scenario (e.g. error_user), so they
 * are not reported as unexpected diagnostics for this test.
 * @param {...RegExp} patterns
 */
export function expectBrowserErrors(...patterns) {
  EXPECTED_ERRORS.push(...patterns);
}

export function isDiagNoise(text) {
  if (!text) return false;
  return [...DIAG_NOISE, ...EXPECTED_ERRORS].some((re) => re.test(String(text)));
}

/**
 * Record console messages, page errors, crashes, failed requests and HTTP
 * errors of a page into the per-test diagnostics stream.
 * @param {import('@playwright/test').Page} page
 */
export function monitorPageDiagnostics(page) {
  // A page load removes the step bar: draw it again as soon as the new page is there.
  page.on("domcontentloaded", () => void updateStatusBar(page));
  LAST_OPEN_PAGE = page; // popup fallback page for tests that never activate a page object
  page.on("console", (message) => {
    // Resource errors carry the failing URL only in location(), so add it.
    const url = message.location()?.url || "";
    const text = /failed to load resource/i.test(message.text())
      ? `${message.text()} ${url}`
      : message.text();
    if (isDiagNoise(text)) return;
    const type = message.type();
    recordDiagnostic({
      severity: type === "error" ? "error" : ["warning", "warn"].includes(type) ? "warning" : "info",
      message: text,
      source: `browser-console:${type}`,
    });
  });
  page.on("pageerror", (error) => {
    if (isDiagNoise(error.message)) return;
    recordDiagnostic({
      severity: "error", message: error.message, stackTrace: error.stack, source: "pageerror",
    });
  });
  page.on("crash", () => recordDiagnostic({
    severity: "error", message: `Page crashed: ${page.url()}`, source: "page-crash",
  }));
  page.on("requestfailed", (request) => {
    const msg = `${request.method()} ${request.url()} failed: ${request.failure()?.errorText || "unknown network error"}`;
    if (isDiagNoise(msg)) return;
    recordDiagnostic({
      severity: "error",
      message: msg,
      source: "network-request",
    });
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    const url = response.url();
    if (isDiagNoise(url)) return;
    // GitHub Pages answers 404 for a deep link before redirecting to the app (see DIAG_NOISE).
    if (response.status() === 404 && response.request().isNavigationRequest()) return;
    recordDiagnostic({
      severity: "error",
      message: `${response.status()} ${response.request().method()} ${url}`,
      source: "http-response",
    });
  });
}

async function showDiagnosticOverlay(page, level, message, testcase, step) {
  if (!page || page.isClosed()) return false;
  try {
    await page.evaluate(({ level, message, testcase, step }) => {
      document.getElementById("pw-diagnostic-overlay")?.remove();
      const overlay = document.createElement("div");
      overlay.id = "pw-diagnostic-overlay";
      overlay.setAttribute("role", "alert");
      Object.assign(overlay.style, {
        position: "fixed",
        left: "12px",
        right: "12px",
        bottom: "12px",
        zIndex: "2147483647",
        padding: "12px 16px",
        color: "#fff",
        background: level === "WARNING" ? "#8a4b00" : "#8b1e1e",
        border: `2px solid ${level === "WARNING" ? "#ffd166" : "#ff9b9b"}`,
        borderRadius: "6px",
        boxShadow: "0 4px 18px rgba(0,0,0,.45)",
        font: "600 13px/1.45 Segoe UI, system-ui, sans-serif",
        whiteSpace: "pre-wrap",
        pointerEvents: "none",
      });
      overlay.textContent = `${level} | TC: ${testcase || "unknown"} | Step: ${step || "before first action"} | Reason: ${message}`;
      (document.body || document.documentElement).appendChild(overlay);
      // Move the validation / result popups clear of this banner before the screenshot.
      try { window.__saucePopups?.place?.(); } catch { /* cosmetic only */ }
    }, { level, message: String(message), testcase, step });
    return true;
  } catch {
    return false;
  }
}

async function removeDiagnosticOverlay(page) {
  if (!page || page.isClosed()) return;
  await page.evaluate(() => document.getElementById("pw-diagnostic-overlay")?.remove()).catch(() => {});
}

/** Attaches an evidence screenshot to the running test (best effort). */
async function attachEvidence(kind, file) {
  if (!file || !CURRENT_TEST_INFO) return;
  const index = CURRENT_TEST_INFO.attachments.filter((a) => a.name.startsWith(`${kind}-screenshot`)).length + 1;
  await CURRENT_TEST_INFO
    .attach(`${kind}-screenshot-${index}.png`, { path: file, contentType: "image/png" })
    .catch(() => {});
}

export async function addWarning(message, meta = {}) {
  await flushValidationPopups();
  const entry = {
    time: ts(),
    level: "warning",
    test: CURRENT_TC,
    flow: CURRENT_FLOW,
    message,
    meta,
  };
  WARNINGS.push(entry);
  recordDiagnostic({ severity: "warning", message, stackTrace: meta.error?.stack || "" });
  console.warn(`[WARNING] ${entry.time} ${contextPrefix()} - ${message}`);
  if (CURRENT_PAGE && !CURRENT_PAGE.isClosed()) {
    // Yellow WARNING result popup (under the last VALIDATING popup), as in UAVSphere.
    await showValidationPopups(CURRENT_PAGE, { action: "result", result: "WARNING" });
    await showDiagnosticOverlay(CURRENT_PAGE, "WARNING", message, CURRENT_TC, CURRENT_STEP);
    try {
      const shot = await takeScreenshot(CURRENT_PAGE, `WARNING_${safeName(message)}`);
      await attachEvidence("warning", shot);
      return shot;
    } finally {
      await removeDiagnosticOverlay(CURRENT_PAGE);
    }
  }
  return null;
}

export async function addError(message, meta = {}) {
  const entry = {
    time: ts(),
    level: "error",
    test: CURRENT_TC,
    flow: CURRENT_FLOW,
    message,
    meta,
  };
  ERRORS.push(entry);
  recordDiagnostic({ severity: "error", message, stackTrace: meta.error?.stack || "" });
  console.error(`[ERROR] ${entry.time} ${contextPrefix()} - ${message}`);
  if (CURRENT_PAGE && !CURRENT_PAGE.isClosed()) {
    await showDiagnosticOverlay(CURRENT_PAGE, "ERROR", message, CURRENT_TC, CURRENT_STEP);
    try {
      const shot = await takeScreenshot(CURRENT_PAGE, `ERROR_${safeName(message)}`);
      await attachEvidence("error", shot);
      return shot;
    } finally {
      await removeDiagnosticOverlay(CURRENT_PAGE);
    }
  }
  return null;
}

export async function captureTestFailure(page, testInfo) {
  const testcase = CURRENT_TC || testInfo.title;
  const reason = testInfo.error?.message || `Test ended with status: ${testInfo.status}`;
  const entry = {
    time: ts(),
    level: "fail",
    test: testcase,
    flow: CURRENT_FLOW,
    message: reason,
    meta: { step: CURRENT_STEP || "test execution", status: testInfo.status },
  };
  ERRORS.push(entry);
  recordDiagnostic({
    severity: "error",
    message: reason,
    stackTrace: testInfo.error?.stack || "",
    source: "playwright-test",
  });
  console.error(`[FAIL] ${entry.time} ${contextPrefix()} - ${reason}`);
  if (!page || page.isClosed()) return;

  await showDiagnosticOverlay(page, "FAIL", reason, testcase, CURRENT_STEP);
  const screenshot = await takeScreenshot(page, `FAIL_${safeName(reason)}`);
  if (screenshot) {
    await testInfo.attach("failure-diagnostic.png", { path: screenshot }).catch(() => {});
  }
  await testInfo.attach("failure-diagnostics.json", {
    body: Buffer.from(JSON.stringify({ infos: INFOS, warnings: WARNINGS, errors: ERRORS }, null, 2)),
    contentType: "application/json",
  }).catch(() => {});
}

export async function takeScreenshot(page, name) {
  if (!page || page.isClosed()) return null;
  try {
    const file = path.join(
      SCREENSHOT_DIR,
      `${Date.now()}_${safeName(CURRENT_TC)}_${safeName(name)}.png`
    );
    await page.screenshot({ path: file, fullPage: true });
    logInfo(`Screenshot saved: ${path.basename(file)}`);
    return file;
  } catch (e) {
    console.warn(`[SCREENSHOT] failed: ${e.message}`);
    return null;
  }
}

export async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function focusPage(page) {
  try {
    await page.bringToFront();
  } catch {
    /* ignore */
  }
  if (page && !page.isClosed()) {
    await page.waitForTimeout(150);
  }
}

// ─── Professional gradient status bar (GeoViewer style) ──────────────────────

/**
 * Inject / refresh the fixed top banner:
 *   [ TEST CASE: … ]  [ current step ]
 */
export async function updateStatusBar(page, { tc, step } = {}) {
  if (!page || page.isClosed()) return;

  let state = PAGE_VISUAL_STATE.get(page);
  if (!state) {
    state = { tc: CURRENT_TC, step: "" };
    PAGE_VISUAL_STATE.set(page, state);
  }
  if (tc !== undefined) state.tc = tc;
  if (step !== undefined) state.step = step;

  try {
    await page.evaluate(
      ({ tcText, stepText }) => {
        let bar = document.getElementById("pw-banner-container");
        if (!bar) {
          const make = (id, style, text = "") => {
            const el = document.createElement("div");
            if (id) el.id = id;
            el.textContent = text;
            Object.assign(el.style, { overflowWrap: "anywhere", ...style });
            return el;
          };
          bar = make("pw-banner-container", {
            position: "fixed",
            top: "0",
            left: "0",
            right: "0",
            zIndex: "2147483647",
            display: "flex",
            flexWrap: "wrap", // a long step moves to a second line instead of being cut off
            alignItems: "center",
            gap: "6px 20px",
            padding: "9px 16px",
            boxSizing: "border-box",
            pointerEvents: "none",
            font: "600 14px/1.35 Segoe UI, system-ui, sans-serif",
            color: "#fff",
            background: "#0B1E36",
            borderBottom: "3px solid #3DDC91",
            boxShadow: "0 2px 8px rgba(0,0,0,.25)",
          });

          const testcase = make("pw-testcase-header", {
            display: "flex",
            alignItems: "center",
            gap: "10px",
            minWidth: "0",
          });
          testcase.append(
            make("pw-testcase-id", {
              flex: "none",
              padding: "2px 9px",
              borderRadius: "5px",
              background: "#3DDC91",
              color: "#0B1E36",
              fontWeight: "700",
              whiteSpace: "nowrap",
            }),
            make("pw-testcase-name", { minWidth: "0" })
          );
          const step = make("pw-step-banner", {
            minWidth: "0",
            paddingLeft: "12px",
            borderLeft: "3px solid #F5A614",
            color: "#FFE2A8",
          });
          bar.append(testcase, step);
          document.documentElement.appendChild(bar);
        }

        const clean = String(tcText || "")
          .replace(/^TEST CASE:\s*/i, "")
          .replace(/\s@[\w-]+/g, "") // tags such as @p1 @smoke
          .trim();
        const [, id = "", name = clean] = clean.match(/^(SD-TC-[\w.-]+)\s+(.*)$/) || [];
        const idEl = document.getElementById("pw-testcase-id");
        idEl.textContent = id;
        idEl.style.display = id ? "" : "none";
        document.getElementById("pw-testcase-name").textContent = name;

        const stepEl = document.getElementById("pw-step-banner");
        if (stepText) stepEl.textContent = stepText;
        stepEl.style.display = stepEl.textContent ? "" : "none";

        // Spacer as high as the bar, so the site is never covered by it
        let spacer = document.getElementById("pw-layout-spacer");
        if (!spacer && document.body) {
          spacer = document.createElement("div");
          spacer.id = "pw-layout-spacer";
          spacer.style.cssText = "width:100%;pointer-events:none;flex-shrink:0;";
          document.body.prepend(spacer);
          // The menu and cart icons are positioned from the top of the page: anchor
          // them to the app root, so they move down with it instead of under the bar.
          const root = document.getElementById("root");
          if (root) root.style.position = "relative";
        }
        if (spacer) spacer.style.height = `${bar.offsetHeight}px`;
      },
      {
        tcText: state.tc || CURRENT_TC || "",
        stepText: state.step || "",
      }
    );
  } catch {
    /* page may be navigating */
  }
}

export async function startVisualTest(page, { tcName, firstStep } = {}) {
  if (tcName) {
    CURRENT_TC = tcName;
    STEP_COUNTER = 0;
  }
  CURRENT_STEP = firstStep || "Starting";
  setPageRef(page);
  await focusPage(page);
  await updateStatusBar(page, {
    tc: CURRENT_TC,
    step: firstStep || "Starting",
  });
  logInfo(`Visual test started: ${CURRENT_TC}`);
}

// ─── Validation popup + PASS / FAIL / WARNING result popup ───────────────────
// Ported from the UAVSphere helper (popupRuntime / showPopups / anchorPopupsTo /
// setValidationResult). Two popups on the page under test, moving as ONE group:
//   🔵 VALIDATING: <label>      ← shown when the validation starts
//   🟢 PASS / 🔴 FAIL / 🟡 WARNING  ← directly underneath, once the result is known
// Purely cosmetic: every popup call is best effort and never fails a test, and
// assertion errors are always rethrown unchanged.
//
// Env:
//   VALIDATION_POPUPS=false          disable the popups entirely
//   VALIDATION_POPUP_DELAY_MS        pause after VALIDATING appears   (default 250)
//   VALIDATION_RESULT_DURATION       pause while PASS/FAIL is shown   (default 800)

const POPUPS_ENABLED =
  String(process.env.VALIDATION_POPUPS || "true").toLowerCase() !== "false";
const VALIDATION_POPUP_DELAY_MS = Number.parseInt(
  process.env.VALIDATION_POPUP_DELAY_MS || "250",
  10
);
const VALIDATION_RESULT_DURATION = Number.parseInt(
  process.env.VALIDATION_RESULT_DURATION || "800",
  10
);
/** Pages that already carry the popup runtime as an init script (survives navigation/reload). */
const POPUP_RUNTIME_PAGES = new WeakSet();

// Validation popup (what is being checked) + result popup (PASS / FAIL / WARNING).
// Runs in the page. Both popups move together as one group. On each new
// validation the group moves to a different safe spot; a spot is safe only if it
// does not overlap the highlighted/validated/clicked/focused element, the
// cart and menu buttons, the last drag area or the pointer.
// Must stay self-contained: it is serialized into the page.
function popupRuntime({ action, label, result, anchored = false } = {}) {
  if (!window.__saucePopups) {
    const api = { down: null, drag: null, pointer: null, box: null, timer: null };
    window.__saucePopups = api;

    const opts = { capture: true, passive: true };
    const onDown = (e) => {
      api.down = { x: e.clientX, y: e.clientY };
      api.pointer = { x: e.clientX, y: e.clientY };
      api.clicked = e.target instanceof Element ? e.target : null;
    };
    const onMove = (e) => {
      api.pointer = { x: e.clientX, y: e.clientY };
      if (api.down && e.buttons) {
        const { x, y } = api.down;
        api.drag = {
          left: Math.min(x, e.clientX),
          top: Math.min(y, e.clientY),
          right: Math.max(x, e.clientX),
          bottom: Math.max(y, e.clientY),
        };
      }
    };
    const onUp = () => {
      api.down = null;
    };
    ["pointerdown", "mousedown"].forEach((t) => window.addEventListener(t, onDown, opts));
    ["pointermove", "mousemove"].forEach((t) => window.addEventListener(t, onMove, opts));
    ["pointerup", "mouseup"].forEach((t) => window.addEventListener(t, onUp, opts));

    const pad = (r, p) => ({
      left: r.left - p, top: r.top - p, right: r.right + p, bottom: r.bottom + p,
    });

    // Elements the popups must never cover: site header controls and the
    // automation's own warning / error banner.
    const FIXED_CONTROLS = [
      ".shopping_cart_link", "#react-burger-menu-btn", "#pw-diagnostic-overlay",
    ].join(",");
    // Other interactive elements: avoided when possible, but they never make a
    // spot unusable (small screens are mostly buttons and inputs).
    const INTERACTIVE = [
      "button", "input:not([type=hidden])", "select", "textarea", "a[href]",
      "[role=button]", "label[for]",
    ].join(",");

    const visibleRect = (el) => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    };
    const smallEnough = (r) =>
      r.width * r.height < window.innerWidth * window.innerHeight * 0.25;

    api.avoidRects = () => {
      const rects = [];
      const add = (el, p) => {
        const r = visibleRect(el);
        if (r) rects.push(pad(r, p));
      };
      add(window.__sauceActiveTarget, 12);               // highlighted / validated element
      document.querySelectorAll("[data-pw-highlight-label]").forEach((el) => add(el, 12));
      // Last clicked element. A huge one (the page itself) is skipped; the
      // drag area below already covers interaction on it.
      const clickedRect = visibleRect(api.clicked);
      if (clickedRect && smallEnough(clickedRect)) rects.push(pad(clickedRect, 12));
      const focused = document.activeElement;
      if (focused && focused !== document.body && focused !== document.documentElement) {
        const r = visibleRect(focused);                  // element being typed into
        if (r && smallEnough(r)) rects.push(pad(r, 12));
      }
      document.querySelectorAll(FIXED_CONTROLS).forEach((el) => add(el, 6));
      if (api.drag) rects.push(pad(api.drag, 16));       // drag area
      if (api.pointer) {
        const { x, y } = api.pointer;
        rects.push({ left: x - 50, top: y - 50, right: x + 50, bottom: y + 50 });
      }
      return rects;
    };

    api.softAvoidRects = () => {
      const rects = [];
      document.querySelectorAll(INTERACTIVE).forEach((el) => {
        if (api.box && api.box.contains(el)) return;
        const r = visibleRect(el);
        if (r && smallEnough(r)) rects.push(pad(r, 4));
      });
      return rects;
    };

    // Top edge for the popups: just below the automation status bar.
    const topLimit = () => {
      const nav = document.getElementById("pw-banner-container");
      return (nav ? nav.getBoundingClientRect().bottom : 0) + 6;
    };

    // 8 candidate spots, recomputed from the live viewport/status bar on every call.
    api.candidates = (bw, bh) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const m = 10;
      const top = topLimit();
      const bottom = vh - bh - m;
      const midY = Math.max(top, (top + bottom) / 2);
      const right = vw - bw - m;
      const midX = Math.max(m, (vw - bw) / 2);
      return [
        { name: "top-right", left: right, top, align: "flex-end" },
        { name: "middle-right", left: right, top: midY, align: "flex-end" },
        { name: "bottom-right", left: right, top: bottom, align: "flex-end" },
        { name: "top-left", left: m, top, align: "flex-start" },
        { name: "bottom-left", left: m, top: bottom, align: "flex-start" },
        { name: "middle-left", left: m, top: midY, align: "flex-start" },
        { name: "upper-center", left: midX, top, align: "center" },
        { name: "lower-center", left: midX, top: bottom, align: "center" },
      ];
    };

    // Element-relative spots around the element being validated
    // (getBoundingClientRect), in order of preference: right, left, below,
    // above. A spot is offered only if the whole group fits in the viewport
    // on that side, so it never covers the element itself. Returns [] when
    // there is no usable anchor (missing, detached, hidden, off-screen).
    api.anchorCandidates = (bw, bh) => {
      const el = api.anchor;
      let r;
      try {
        r = visibleRect(el);
      } catch {
        r = null;
      }
      if (!r) return [];
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const m = 10;
      const gap = 14; // clears the 12px padding avoidRects() keeps round the target
      const minTop = topLimit();
      const maxTop = vh - bh - m;
      const maxLeft = vw - bw - m;
      if (r.right <= 0 || r.bottom <= minTop || r.left >= vw || r.top >= vh) return [];
      if (maxTop < minTop || maxLeft < m) return [];
      const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
      // Measure against the part of the element that is on screen.
      const vis = {
        left: Math.max(r.left, 0), right: Math.min(r.right, vw),
        top: Math.max(r.top, minTop), bottom: Math.min(r.bottom, vh),
      };
      const sideTop = clamp((vis.top + vis.bottom - bh) / 2, minTop, maxTop);
      const stackLeft = clamp(vis.left, m, maxLeft);
      const spots = [
        { name: "anchor-right", left: r.right + gap, top: sideTop, align: "flex-start" },
        { name: "anchor-left", left: r.left - gap - bw, top: sideTop, align: "flex-end" },
        { name: "anchor-below", left: stackLeft, top: r.bottom + gap, align: "flex-start" },
        { name: "anchor-above", left: stackLeft, top: r.top - gap - bh, align: "flex-start" },
      ];
      return spots.filter((c) =>
        c.left >= m && c.left <= maxLeft && c.top >= minTop && c.top <= maxTop);
    };

    const overlapOf = (c, bw, bh, avoid) => {
      let overlap = 0;
      for (const r of avoid) {
        const w = Math.min(c.left + bw, r.right) - Math.max(c.left, r.left);
        const h = Math.min(c.top + bh, r.bottom) - Math.max(c.top, r.top);
        if (w > 0 && h > 0) overlap += w * h;
      }
      return overlap;
    };

    const apply = (box, spot) => {
      api.spot = spot.name;
      box.style.left = `${Math.max(0, spot.left)}px`;
      box.style.top = `${Math.max(0, spot.top)}px`;
      box.style.alignItems = spot.align;
    };

    // pickNew = true on every new validation: move the whole group to a
    // different safe spot. Otherwise keep the current spot while it stays safe.
    api.place = (pickNew = false) => {
      const box = api.box;
      if (!box || !box.isConnected || box.style.display === "none") return;
      const { width: bw, height: bh } = box.getBoundingClientRect();
      const avoid = api.avoidRects();
      const soft = api.softAvoidRects();
      const score = (c) => ({
        ...c,
        overlap: overlapOf(c, bw, bh, avoid),
        soft: overlapOf(c, bw, bh, soft),
      });
      const clear = (c) => c.overlap === 0 && c.soft === 0;

      // Beside the validated element when it is on screen: keep the current
      // side while it stays clear, otherwise take the first clear side in
      // preference order, otherwise the side with the least overlap.
      const anchored = api.anchorCandidates(bw, bh).map(score);
      if (anchored.length) {
        const pick =
          anchored.find((c) => c.name === api.spot && clear(c)) ||
          anchored.find(clear) ||
          anchored.find((c) => c.overlap === 0) ||
          anchored.reduce((a, b) => (b.overlap < a.overlap ? b : a));
        // Never cover the validated element: an anchored spot that overlaps a
        // protected area loses to a clear safe spot below.
        if (pick.overlap === 0) {
          apply(box, pick);
          return;
        }
      }

      // No usable element (hidden/detached element, element larger than the
      // free space, non-element check): the safe-spot placement.
      const scored = api.candidates(bw, bh).map(score);
      const current = scored.find((c) => c.name === api.spot);

      let chosen;
      if (!pickNew && current && clear(current)) {
        chosen = current;
      } else {
        const safe = scored.filter(clear);
        if (safe.length) {
          // Safety first, then variety: pick a random safe spot that was not
          // used in the last few validations (no A-B-A-B ping-pong).
          const history = api.history || (api.history = []);
          const recentCount = Math.min(4, safe.length - 1);
          const recent = history.slice(-recentCount);
          const fresh = recentCount > 0 ? safe.filter((c) => !recent.includes(c.name)) : safe;
          const options = fresh.length ? fresh : safe;
          const first = !history.length && options.find((c) => c.name === "top-right");
          chosen = first || options[Math.floor(Math.random() * options.length)];
          // Record every spot actually moved to, so the next validation avoids it.
          if (pickNew || !current || chosen.name !== current.name) {
            history.push(chosen.name);
            if (history.length > 10) history.shift();
          }
        } else {
          // Nothing fully clear: protected areas first, then fewest controls covered.
          chosen = scored.reduce((a, b) =>
            b.overlap < a.overlap || (b.overlap === a.overlap && b.soft < a.soft) ? b : a
          );
        }
      }
      apply(box, chosen);
    };

    window.addEventListener("resize", () => api.place(), opts);
    window.addEventListener("scroll", () => api.place(), opts);
  }

  if (action === "init") return;
  const api = window.__saucePopups;
  const host = document.body || document.documentElement;
  if (!host) return;

  const popupStyle = {
    maxWidth: "320px",
    padding: "4px 9px",
    borderRadius: "6px",
    borderWidth: "1px",
    borderStyle: "solid",
    color: "#fff",
    font: "700 12px/1.3 Segoe UI, Arial, sans-serif",
    boxShadow: "0 2px 6px rgba(0,0,0,.3)",
    whiteSpace: "normal",
    wordBreak: "break-word",
  };

  if (!api.box || !api.box.isConnected) {
    const box = document.createElement("div");
    box.id = "sauce-popup-stack";
    Object.assign(box.style, {
      position: "fixed",
      top: "0",
      left: "0",
      zIndex: "2147483646",
      pointerEvents: "none",
      display: "none",
      flexDirection: "column",
      gap: "4px",
    });
    const validation = document.createElement("div");
    validation.id = "sauce-validation-popup";
    Object.assign(validation.style, popupStyle, {
      background: "rgba(17,24,39,.78)",
      borderColor: "rgba(96,165,250,.8)",
    });
    const resultPopup = document.createElement("div");
    resultPopup.id = "sauce-result-popup";
    Object.assign(resultPopup.style, popupStyle);
    box.append(validation, resultPopup);
    host.appendChild(box);
    api.box = box;
    if (!api.timer) api.timer = setInterval(() => api.place(), 250);
  }

  const validation = api.box.querySelector("#sauce-validation-popup");
  const resultPopup = api.box.querySelector("#sauce-result-popup");

  // Both popups are placed from this one element (see anchorCandidates).
  api.anchor = anchored ? window.__sauceActiveTarget || null : null;

  if (action === "validating") {
    validation.textContent = `🔵 VALIDATING: ${label}`;
    validation.style.display = "block";
    resultPopup.style.display = "none";
  } else if (action === "result") {
    const key = String(result || "").toUpperCase();
    const look =
      key === "PASS"
        ? { text: "🟢 PASS", bg: "rgba(20,83,45,.82)", border: "#86efac" }
        : key === "WARNING" || key === "WARN"
          ? { text: "🟡 WARNING", bg: "rgba(113,63,18,.85)", border: "#fcd34d" }
          : { text: "🔴 FAIL", bg: "rgba(127,29,29,.85)", border: "#fca5a5" };
    resultPopup.textContent = look.text;
    resultPopup.style.background = look.bg;
    resultPopup.style.borderColor = look.border;
    resultPopup.style.display = "block";
    if (!validation.textContent) validation.style.display = "none";
  }

  api.box.style.display = "flex";
  api.place(action === "validating");
}

/**
 * page.evaluate for the cosmetic popups. A navigation that lands mid-call
 * (reload, page load) destroys the execution context; wait for the new
 * document, retry once, then give up.
 */
async function evaluateUi(page, fn, arg) {
  const isNavError = (e) =>
    /Execution context was destroyed|Cannot find context|frame was detached/i.test(e?.message || "");
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!page || page.isClosed()) return undefined;
    try {
      return await page.evaluate(fn, arg);
    } catch (error) {
      if (!isNavError(error)) throw error;
      await page.waitForLoadState("domcontentloaded", { timeout: 10_000 }).catch(() => {});
    }
  }
  return undefined;
}

/** Shows / updates the popup group on a page. Never throws. */
export async function showValidationPopups(page, args) {
  if (!POPUPS_ENABLED || !page || page.isClosed()) return;
  try {
    if (!POPUP_RUNTIME_PAGES.has(page)) {
      POPUP_RUNTIME_PAGES.add(page);
      // Re-installs the popup positioner (pointer / drag tracking) after every navigation.
      await page.addInitScript(popupRuntime, { action: "init" }).catch(() => {});
    }
    await evaluateUi(page, popupRuntime, { anchored: false, ...args });
  } catch (error) {
    console.log(`[INFO] ${ts()} ${contextPrefix()} - Could not display validation popup: ${compactError(error, 160)}`);
  }
}

// ── Asserted-element tracking ────────────────────────────────────────────────
// Page objects pass a closure (() => expect(locator).toBeVisible()) rather than
// the locator, so the helper learns which element a validation checks from
// Playwright itself: every locator assertion goes through Locator._expect.
// The wrapper only records the locator while a helper validation is running,
// then calls the original with the same arguments — assertion behaviour,
// expected values and timeouts are untouched.
let ACTIVE_VALIDATION_POPUP = null;
let LOCATOR_TRACKING_INSTALLED = false;

function ensureLocatorTracking(page) {
  if (LOCATOR_TRACKING_INSTALLED) return;
  LOCATOR_TRACKING_INSTALLED = true;
  try {
    const proto = Object.getPrototypeOf(page.locator("html"));
    const original = proto && proto._expect;
    if (typeof original !== "function" || original.__sauceTracked) return;
    const tracked = async function (...args) {
      const session = ACTIVE_VALIDATION_POPUP;
      if (session) await session.onLocator(this);
      else if (CURRENT_BARE_EXPECT) CURRENT_BARE_EXPECT.attachLocator(this); // queued, never delays the matcher
      return original.apply(this, args);
    };
    tracked.__sauceTracked = true;
    proto._expect = tracked;
  } catch {
    /* tracking is optional: popups then use the safe spots only */
  }
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(undefined), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Highlights the first visible element of the locator for the current
 * validation and makes it the popups' anchor. Never waits for the element and
 * never throws. Returns the highlighted ElementHandle or null.
 */
async function highlightValidatedElement(page, locator, label) {
  let handles = [];
  try {
    if (!page || page.isClosed()) return null;
    handles = (await withTimeout(locator.elementHandles(), 2_000)) || [];
    if (!handles.length) return null;
    const color = nextHighlightColor();
    const index = await page.evaluate(
      ({ els, color, glow, label }) => {
        const i = els.findIndex((e) => {
          if (!e || !e.isConnected) return false;
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        if (i < 0) return -1;
        const el = els[i];
        el.__saucePrevOutline = el.style.outline;
        el.__saucePrevOutlineOffset = el.style.outlineOffset;
        el.__saucePrevShadow = el.style.boxShadow;
        el.style.outline = `3px solid ${color}`;
        el.__sauceOutline = el.style.outline; // browser-normalized value, compared on removal
        el.style.outlineOffset = "2px";
        el.style.boxShadow = glow;
        el.dataset.pwHighlightLabel = label;
        window.__sauceActiveTarget = el; // popups are placed beside, never over, this element
        return i;
      },
      {
        els: handles,
        color,
        glow: `0 0 0 4px ${hexToRgba(color, 0.35)}, 0 0 16px ${hexToRgba(color, 0.45)}`,
        label: String(label || ""),
      }
    );
    const handle = index >= 0 ? handles[index] : null;
    handles = handles.filter((h) => h !== handle);
    return handle;
  } catch {
    return null;
  } finally {
    await Promise.all(handles.map((h) => h.dispose().catch(() => {})));
  }
}

async function removeValidatedHighlight(handle) {
  if (!handle) return;
  await handle
    .evaluate((el) => {
      // Restore only what the validation highlight set (page code may restyle later).
      if (el.style.outline === el.__sauceOutline) {
        el.style.outline = el.__saucePrevOutline || "";
        el.style.outlineOffset = el.__saucePrevOutlineOffset || "";
        el.style.boxShadow = el.__saucePrevShadow || "";
      }
      delete el.dataset.pwHighlightLabel;
    })
    .catch(() => {});
  await handle.dispose().catch(() => {});
}

/**
 * Starts the popup lifecycle of one validation:
 *   open()  → 🔵 VALIDATING: <label>
 *   run(fn) → the asserted element is highlighted, popups move beside it,
 *             then the assertion runs unchanged
 *   close() → 🟢 PASS / 🔴 FAIL directly below, held briefly, highlight removed
 * Every step is best effort; with no page (or popups disabled) it is a no-op.
 * @param {import('@playwright/test').Page|null} page
 * @param {string} label
 * @param {import('@playwright/test').Locator} [locator] optional element to anchor to
 */
export async function openValidationPopup(page, label, locator = null) {
  const session = {
    page: page && !page.isClosed() ? page : null,
    label: String(label || ""),
    handle: null,
    lastLocator: locator || null,
    shownOn: null, // page currently showing this validation's VALIDATING popup
    closed: false,
    async onLocator(loc) {
      if (session.closed || !loc) return;
      session.lastLocator = loc;
      try {
        let locPage = null;
        try {
          locPage = loc.page();
        } catch {
          locPage = null;
        }
        if (!locPage || locPage.isClosed()) return;
        if (locPage !== session.page) {
          // The checked element lives on another tab: the popups follow it.
          session.page = locPage;
          session.shownOn = locPage;
          await showValidationPopups(locPage, { action: "validating", label: session.label });
        }
        const handle = await highlightValidatedElement(locPage, loc, session.label);
        if (!handle) return;
        await removeValidatedHighlight(session.handle);
        session.handle = handle;
        await showValidationPopups(locPage, {
          action: "validating", label: session.label, anchored: true,
        });
      } catch {
        /* cosmetic only */
      }
    },
    async run(fn) {
      const previous = ACTIVE_VALIDATION_POPUP;
      ACTIVE_VALIDATION_POPUP = session;
      try {
        return await fn();
      } finally {
        ACTIVE_VALIDATION_POPUP = previous;
      }
    },
    async close(result) {
      if (session.closed) return;
      session.closed = true;
      try {
        // Element appeared only while the assertion waited: highlight it now
        // (PASS beside the element / FAIL beside the element that failed).
        if (!session.handle && session.lastLocator) {
          let locPage = session.page;
          try {
            locPage = session.lastLocator.page();
          } catch {
            /* keep session page */
          }
          if (locPage && !locPage.isClosed()) {
            session.page = locPage;
            session.handle = await highlightValidatedElement(locPage, session.lastLocator, session.label);
          }
        }
        if (!session.page) return;
        if (session.shownOn !== session.page) {
          session.shownOn = session.page;
          await showValidationPopups(session.page, { action: "validating", label: session.label });
        }
        await showValidationPopups(session.page, {
          action: "result", label: session.label, result, anchored: Boolean(session.handle),
        });
        if (VALIDATION_RESULT_DURATION > 0) await sleep(VALIDATION_RESULT_DURATION);
      } catch {
        /* cosmetic only */
      } finally {
        await removeValidatedHighlight(session.handle);
        session.handle = null;
      }
    },
  };

  if (!POPUPS_ENABLED || !session.page) {
    session.closed = true; // nothing to show: run() still runs the assertion unchanged
    return session;
  }
  ensureLocatorTracking(session.page);
  session.shownOn = session.page;
  await showValidationPopups(session.page, { action: "validating", label: session.label });
  if (locator) await session.onLocator(locator);
  if (VALIDATION_POPUP_DELAY_MS > 0) await sleep(VALIDATION_POPUP_DELAY_MS);
  return session;
}

// ── Global coverage: every expect() and every test result ───────────────────
// Specs and page objects also call expect() directly (value checks such as
// expect(seconds).toBeGreaterThan(0), or locator checks outside the
// BasePage.validate* wrappers). Playwright reports EVERY matcher call —
// sync or async, from any file — as a testInfo._addStep({ category: "expect" })
// step, so one per-test hook installed by beginTestCase() gives each of them
// the same VALIDATING → PASS / FAIL popup group, without touching any spec,
// page, assertion or expected value:
//   - the matcher runs exactly as before (sync matchers stay sync, errors are
//     rethrown unchanged); the popups are drawn from a queue alongside it,
//   - the queue is drained at the next test.step(), helper validation, warning
//     and at the end of the test, so popups appear in order and never overlap,
//   - expect() calls made inside validateAssertion()/softExpect() already have
//     their popup and are not shown twice.
// After the test body, a test-level 🟢 PASS / 🔴 FAIL popup is shown (before
// failure evidence is captured, so it is in the screenshot and video).
//   VALIDATION_TEST_RESULT_DURATION  pause while the test result is shown (default 1500)
//   VALIDATION_POPUP_AUDIT_FILE      optional JSON-lines audit of popup coverage

const TEST_RESULT_POPUP_DURATION = Number.parseInt(
  process.env.VALIDATION_TEST_RESULT_DURATION || "1500",
  10
);
const POPUP_AUDIT_FILE = process.env.VALIDATION_POPUP_AUDIT_FILE || "";

let BARE_POPUP_CHAIN = Promise.resolve();
let CURRENT_BARE_EXPECT = null;
let LAST_OPEN_PAGE = null;

function auditPopup(entry) {
  if (!POPUP_AUDIT_FILE) return;
  try {
    fs.appendFileSync(
      POPUP_AUDIT_FILE,
      `${JSON.stringify({ test: CURRENT_TEST_INFO?.title || "", ...entry })}\n`
    );
  } catch {
    /* audit is optional */
  }
}

/** Page the popups are drawn on: the active page, else the latest open page of the test. */
function popupTargetPage() {
  if (CURRENT_PAGE && !CURRENT_PAGE.isClosed()) return CURRENT_PAGE;
  if (LAST_OPEN_PAGE && !LAST_OPEN_PAGE.isClosed()) return LAST_OPEN_PAGE;
  return null;
}

function enqueueBarePopup(task) {
  BARE_POPUP_CHAIN = BARE_POPUP_CHAIN.then(task).catch(() => {});
  return BARE_POPUP_CHAIN;
}

/** Waits (bounded) until every queued expect() popup has been shown. Never throws. */
export async function flushValidationPopups(maxMs = 15_000) {
  await withTimeout(BARE_POPUP_CHAIN, maxMs);
}

const MATCHER_OPTION_KEYS = new Set(["timeout", "ignoreCase", "useInnerText", "visible", "ratio", "intervals"]);
const EXPECT_SOURCE_CACHE = new Map();

/** The expect(...) source text at the assertion's location, e.g. "expect(manifest.manifest_version).toBe(3)". */
function expectSourceText(location) {
  try {
    if (!location?.file || !location.line) return "";
    let lines = EXPECT_SOURCE_CACHE.get(location.file);
    if (!lines) {
      lines = fs.readFileSync(location.file, "utf8").split(/\r?\n/);
      EXPECT_SOURCE_CACHE.set(location.file, lines);
    }
    const from = Math.max(0, location.line - 1);
    const text = lines.slice(from, from + 4).join(" ").replace(/\s+/g, " ");
    const start = text.indexOf("expect");
    if (start < 0) return "";
    const snippet = text.slice(start);
    const end = snippet.search(/\)\s*;|\);?\s*$/);
    return (end > 0 ? snippet.slice(0, end + 1) : snippet).trim();
  } catch {
    return "";
  }
}

function formatExpected(value) {
  if (value === undefined) return "";
  if (
    value && typeof value === "object" && !Array.isArray(value) && !(value instanceof RegExp) &&
    Object.keys(value).every((key) => MATCHER_OPTION_KEYS.has(key))
  ) {
    return ""; // matcher options ({ timeout }), not an expected value
  }
  if (value instanceof RegExp) return String(value);
  if (typeof value === "string") return `"${value}"`;
  if (value === null || ["number", "boolean", "bigint"].includes(typeof value)) return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

/** "locator('#dropText') toContainText → "Drop"" / custom expect message / "toBeGreaterThan → 0". */
function describeExpectStep(data) {
  const title = String(data?.title || "");
  const generic = /^Expect "(.*)"$/s.exec(title);
  const custom = generic ? "" : title;
  const matcher = generic ? generic[1] : "";
  const target = data?.subtitle ? String(data.subtitle) : "";
  const expected = formatExpected(data?.params?.expected);
  const source = custom || target ? "" : expectSourceText(data?.location);
  const label =
    custom || source || [target, matcher, expected && `→ ${expected}`].filter(Boolean).join(" ");
  const text = (label || "assertion").replace(/\s+/g, " ").trim();
  return text.length > 140 ? `${text.slice(0, 137)}…` : text;
}

function onExpectStep(step, data) {
  if (!POPUPS_ENABLED || !step || typeof step.complete !== "function") return;
  const label = describeExpectStep(data);
  if (ACTIVE_VALIDATION_POPUP) {
    auditPopup({ kind: "expect", coverage: "helper-popup", label: ACTIVE_VALIDATION_POPUP.label });
    return; // validateAssertion() / softExpect() already shows this validation
  }
  if (CURRENT_BARE_EXPECT) {
    auditPopup({ kind: "expect", coverage: "nested", label });
    return; // inner check of an expect() already being shown (e.g. expect.poll)
  }
  const page = popupTargetPage();
  if (!page) {
    auditPopup({ kind: "expect", coverage: "no-page", label });
    return; // test without a browser page: nothing to draw on
  }
  ensureLocatorTracking(page);
  const bare = {
    label,
    session: null,
    attachLocator(locator) {
      enqueueBarePopup(async () => {
        if (bare.session) await bare.session.onLocator(locator);
      });
    },
  };
  CURRENT_BARE_EXPECT = bare;
  enqueueBarePopup(async () => {
    bare.session = await openValidationPopup(page, label);
  });
  const complete = step.complete;
  let completed = false;
  step.complete = function (result) {
    if (completed) return complete.apply(this, arguments); // Playwright may complete a failed step twice
    completed = true;
    if (CURRENT_BARE_EXPECT === bare) CURRENT_BARE_EXPECT = null;
    const outcome = result && (result.error || result.softError) ? "FAIL" : "PASS";
    auditPopup({ kind: "expect", coverage: "bare-popup", label, result: outcome });
    enqueueBarePopup(async () => {
      if (bare.session) await bare.session.close(outcome);
    });
    return complete.apply(this, arguments);
  };
}

/** Test-level 🟢 PASS / 🔴 FAIL popup, shown right after the test body. Never throws. */
async function showTestCaseResultPopup(testInfo) {
  try {
    await flushValidationPopups(10_000);
    if (!POPUPS_ENABLED || testInfo.status === "skipped") return;
    const result = testInfo.status === "passed" ? "PASS" : "FAIL";
    const { tcNumber, tcTitle } = parseTestTitle(testInfo.title);
    const label = `TEST CASE ${tcNumber || tcTitle}`;
    const page = popupTargetPage();
    auditPopup({ kind: "test", coverage: page ? "test-popup" : "no-page", label, result });
    if (!page) return;
    const session = await withTimeout(openValidationPopup(page, label), 10_000);
    if (!session) return;
    await withTimeout(session.close(result), 10_000);
    const extra = TEST_RESULT_POPUP_DURATION - Math.max(VALIDATION_RESULT_DURATION, 0);
    if (extra > 0 && !page.isClosed()) await sleep(extra);
  } catch {
    /* cosmetic only */
  }
}

/** Installs the per-test expect() and test-result popup hooks (called by beginTestCase). */
function installTestPopupHooks(testInfo) {
  BARE_POPUP_CHAIN = Promise.resolve();
  CURRENT_BARE_EXPECT = null;
  LAST_OPEN_PAGE = null;
  if (!POPUPS_ENABLED || !testInfo) return;
  try {
    const addStep = testInfo._addStep;
    if (typeof addStep === "function" && !addStep.__saucePopups) {
      const hooked = function (data, ...rest) {
        const step = addStep.call(this, data, ...rest);
        if (data && data.category === "expect") {
          try {
            onExpectStep(step, data);
          } catch {
            /* cosmetic only: the assertion itself is unaffected */
          }
        }
        return step;
      };
      hooked.__saucePopups = true;
      testInfo._addStep = hooked;
    }
    testInfo._onDidFinishTestFunctionCallbacks?.add?.(() => showTestCaseResultPopup(testInfo));
  } catch {
    /* hooks are optional: helper validations keep their popups */
  }
}

// ─── Highlight + focus on active element ─────────────────────────────────────

export const HIGHLIGHT_COLORS = [
  "#FF0000", // Red
  "#00A86B", // Green
  "#007BFF", // Blue
  "#FF8C00", // Orange
  "#9B59B6", // Purple
];

// Last colour used, kept for the whole worker so consecutive highlights
// (also across steps and test cases) never repeat the same colour.
let LAST_HIGHLIGHT_COLOR = null;

function nextHighlightColor() {
  const choices = HIGHLIGHT_COLORS.filter((c) => c !== LAST_HIGHLIGHT_COLOR);
  const color = choices[Math.floor(Math.random() * choices.length)];
  LAST_HIGHLIGHT_COLOR = color;
  return color;
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/**
 * Scroll into view, focus, coloured outline + glow. Returns disposer.
 * The colour is picked at random from HIGHLIGHT_COLORS on every call and is
 * never the same as the previous highlight (tracked globally across tests).
 */
export async function highlight(page, locator, ms = VISUAL_STEP_DELAY_MS) {
  if (!locator) return async () => {};
  try {
    // Cosmetic only: a hidden element is skipped quickly. The action or assertion
    // that follows has its own timeout.
    const visible = await locator
      .waitFor({ state: "visible", timeout: 2_000 })
      .then(() => true, () => false);
    if (!visible) return async () => {};
    await locator.scrollIntoViewIfNeeded({ timeout: 2_000 }).catch(() => {});
    await locator.focus({ timeout: 2_000 }).catch(() => {});
    await focusPage(page);

    const color = nextHighlightColor();
    const style = {
      outline: `3px solid ${color}`,
      boxShadow: `0 0 0 4px ${hexToRgba(color, 0.35)}, 0 0 16px ${hexToRgba(color, 0.45)}`,
    };
    // The element handle (not the locator) is kept, so removing the highlight never
    // waits when the click replaced the element (Add to cart → Remove) or changed page.
    const handle = await locator.elementHandle({ timeout: 2_000 });
    await handle.evaluate((el, style) => {
      el.__pwPrevOutline = el.style.outline;
      el.__pwPrevShadow = el.style.boxShadow;
      el.__pwPrevTransition = el.style.transition;
      el.style.transition = "outline 0.15s ease, box-shadow 0.15s ease";
      el.style.outline = style.outline;
      el.style.boxShadow = style.boxShadow;
      window.__sauceActiveTarget = el; // validation / result popups keep clear of this element
    }, style);

    if (ms > 0) await page.waitForTimeout(ms);
    return async () => {
      await handle
        .evaluate((el) => {
          el.style.outline = el.__pwPrevOutline || "";
          el.style.boxShadow = el.__pwPrevShadow || "";
          el.style.transition = el.__pwPrevTransition || "";
        })
        .catch(() => {});
      await handle.dispose().catch(() => {});
    };
  } catch {
    return async () => {};
  }
}

// ─── showStep — numbered, logged, status-bar + highlight ─────────────────────

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} text  Step description (will be prefixed with Step N if not already)
 * @param {import('@playwright/test').Locator|null} [locator]
 * @param {Function|null} [actionFn]
 */
export async function showStep(page, text, locator, actionFn) {
  setPageRef(page);
  await focusPage(page);

  // Auto-number unless caller already used "Step N:" or "PART"
  let label = text;
  if (!/^(Step\s*\d+|PART\s*\d+)/i.test(text.trim())) {
    STEP_COUNTER += 1;
    label = `Step ${STEP_COUNTER}: ${text}`;
  }
  CURRENT_STEP = label;

  await updateStatusBar(page, {
    tc: CURRENT_TC,
    step: label,
  });
  logInfo(label);

  let dispose = async () => {};
  if (locator) {
    dispose = await highlight(page, locator, Math.min(VISUAL_STEP_DELAY_MS, 600));
  } else if (VISUAL_STEP_DELAY_MS > 0 && page && !page.isClosed()) {
    await page.waitForTimeout(Math.min(VISUAL_STEP_DELAY_MS, 250));
  }

  try {
    if (typeof actionFn === "function") {
      return await actionFn();
    }
  } finally {
    await dispose();
  }
}

export async function visualClick(page, locator, stepLabel) {
  return showStep(page, stepLabel || "Click", locator, () => locator.click());
}

/**
 * Robust assert: log + screenshot on failure.
 */
export async function softExpect(page, description, fn) {
  await flushValidationPopups();
  logValidation(`Checking ${description}`);
  const popup = await openValidationPopup(page, description);
  try {
    await popup.run(fn);
    logInfo(`✅ ${description}`);
  } catch (error) {
    // FAIL popup first, so the error screenshots below show it.
    await popup.close("FAIL");
    await addError(description, { error: error.message });
    await takeScreenshot(page, safeName(description));
    throw error;
  }
  await popup.close("PASS");
}

/**
 * Documented product defect (see "Known defects" in README.md).
 *   still present → addWarning(): the test ends as PASSED WITH WARNING, with
 *                   screenshot + video, so testers see it without the suite going red
 *   fixed         → logged as PASS; the entry can then be turned into a normal assertion
 * STRICT_KNOWN_DEFECTS=true makes a defect that is still present FAIL the test.
 */
export async function reportKnownDefect(defectId, description, stillPresent, meta = {}) {
  if (!stillPresent) {
    logPass(`${defectId} no longer reproduces: ${description}`);
    return;
  }
  if (process.env.STRICT_KNOWN_DEFECTS === "true") {
    throw new Error(`${defectId} is still present: ${description} ${JSON.stringify(meta)}`);
  }
  await addWarning(`KNOWN DEFECT ${defectId}: ${description}`, meta);
}