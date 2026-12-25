/**
 * Locators — automation overlays injected by utils/helper.js
 * (gradient status bar + warning/error diagnostic overlay).
 * Shared by every page object.
 */
export const OVERLAY_SELECTORS = {
  testcaseHeader: "#pw-testcase-header",
  stepBanner: "#pw-step-banner",
  diagnosticOverlay: "#pw-diagnostic-overlay",
};

export class OverlayLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    const s = OVERLAY_SELECTORS;
    this.testcaseHeader = page.locator(s.testcaseHeader);
    this.stepBanner = page.locator(s.stepBanner);
    this.diagnosticOverlay = page.locator(s.diagnosticOverlay);
  }
}
