import { expect } from "@playwright/test";
import { OverlayLocators } from "../locators/OverlayLocators.js";
import {
  VISUAL_STEP_DELAY_MS,
  setPageRef,
  setContext,
  focusPage,
  startVisualTest,
  showStep,
  highlight,
  visualClick,
  softExpect,
  runAction,
  validateAssertion,
  logInfo,
  logAction,
  logPass,
  addWarning,
  addError,
  takeScreenshot,
} from "../utils/helper.js";

/**
 * Every page object extends BasePage, so every test uses the same
 * conventions from utils/helper.js:
 *   validations: [VALIDATION] Checking X → [PASS] / [FAIL]
 *   actions:     [ACTION] X → [PASS] / [FAIL]
 *   page steps:  numbered status-bar step + optional element highlight
 *
 * Validators wrap the exact same expect() call (same matcher, expected
 * value and timeout) and rethrow its error unchanged.
 */
export class BasePage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.overlay = new OverlayLocators(page);
  }

  // ─── Context / visual workflow ───────────────────────────────────────────

  activate() {
    setPageRef(this.page);
  }

  setContext(context) {
    setContext(context);
  }

  async focus() {
    await focusPage(this.page);
  }

  async startVisualTest(options) {
    await startVisualTest(this.page, options);
  }

  /** Numbered page step (status bar + log), optional highlight + action. */
  async showStep(text, locator = null, actionFn = null) {
    return showStep(this.page, text, locator, actionFn);
  }

  async highlight(locator, ms) {
    return highlight(this.page, locator, ms);
  }

  async bringToFront() {
    await this.page.bringToFront();
  }

  async wait(ms) {
    await this.page.waitForTimeout(ms);
  }

  // ─── Logging / diagnostics ───────────────────────────────────────────────

  logInfo(message, meta = {}) {
    logInfo(message, meta);
  }

  logAction(message, meta = {}) {
    logAction(message, meta);
  }

  logPass(message, meta = {}) {
    logPass(message, meta);
  }

  async addWarning(message, meta = {}) {
    return addWarning(message, meta);
  }

  async addError(message, meta = {}) {
    return addError(message, meta);
  }

  async takeScreenshot(name) {
    return takeScreenshot(this.page, name);
  }

  // ─── Actions ─────────────────────────────────────────────────────────────

  async runAction(actionText, fn, options = {}) {
    return runAction(actionText, fn, options);
  }

  /** [ACTION] Click <label> → locator.click(options) */
  async click(locator, label, options = undefined) {
    return this.withHighlight(locator, () =>
      runAction(`Click ${label}`, () => locator.click(options))
    );
  }

  /**
   * [ACTION] Navigate → page.goto(url).
   * "commit": saucedemo.com answers a deep link (/cart.html) with a 404 page that
   * redirects to the app, so there is no point in waiting for that first page to
   * load. Callers wait for a real element of the page they opened.
   */
  async navigate(url, options = { waitUntil: "commit" }) {
    return runAction(`Navigate to ${url}`, () => this.page.goto(url, options));
  }

  /** Numbered step + highlight + click. */
  async visualClick(locator, stepLabel) {
    return visualClick(this.page, locator, stepLabel);
  }

  /** [ACTION] Type a value into an input (the value is masked when secret). */
  async fill(locator, label, value, { secret = false } = {}) {
    return this.withHighlight(locator, () =>
      runAction(`Enter ${label}: ${secret ? "********" : `"${value}"`}`, () => locator.fill(value))
    );
  }

  /** Runs fn while the element is highlighted (skipped when VISUAL_STEP_DELAY_MS=0). */
  async withHighlight(locator, fn) {
    if (VISUAL_STEP_DELAY_MS <= 0) return fn();
    const dispose = await highlight(this.page, locator, Math.min(VISUAL_STEP_DELAY_MS, 400));
    try {
      return await fn();
    } finally {
      await dispose();
    }
  }

  // ─── Validations ─────────────────────────────────────────────────────────

  async validateAssertion(label, assertion, options = {}) {
    return validateAssertion(label, assertion, options);
  }

  /** Validation that also reports failures as ERROR + screenshot (helper softExpect). */
  async softExpect(description, fn) {
    return softExpect(this.page, description, fn);
  }

  async validateVisible(locator, label, options = undefined) {
    return validateAssertion(`${label} visible`, () => expect(locator).toBeVisible(options));
  }

  async validateHidden(locator, label, options = undefined) {
    return validateAssertion(`${label} hidden`, () => expect(locator).toBeHidden(options));
  }

  async validateContainsText(locator, label, expected, options = undefined) {
    return validateAssertion(`${label} contains ${expected}`, () =>
      expect(locator).toContainText(expected, options)
    );
  }

  async validateHasText(locator, label, expected, options = undefined) {
    return validateAssertion(`${label} text is ${expected}`, () =>
      expect(locator).toHaveText(expected, options)
    );
  }

  async validateUrl(path) {
    return validateAssertion(`URL path is ${path}`, () =>
      expect(this.page).toHaveURL((url) => url.pathname + url.search === path)
    );
  }

  async validateValue(locator, label, expected) {
    return validateAssertion(`${label} value is "${expected}"`, () =>
      expect(locator).toHaveValue(expected)
    );
  }

  async validateAttribute(locator, label, name, expected) {
    return validateAssertion(`${label} ${name} is ${expected}`, () =>
      expect(locator).toHaveAttribute(name, expected)
    );
  }

  /** Compares plain values (numbers, strings, arrays) with the same log / popup format. */
  async validateEqual(label, actual, expected) {
    return validateAssertion(label, () => expect(actual, label).toEqual(expected));
  }

  async validateCount(locator, label, count, options = undefined) {
    return validateAssertion(`${label} count is ${count}`, () =>
      expect(locator).toHaveCount(count, options)
    );
  }

  /** Status-bar step banner shows the given step text. */
  async validateStepBanner(expected) {
    return this.validateContainsText(this.overlay.stepBanner, "Step banner", expected);
  }

  // ─── Reads ───────────────────────────────────────────────────────────────

  url() {
    return this.page.url();
  }

  async content() {
    return this.page.content();
  }

  async close() {
    await this.page.close();
  }
}
