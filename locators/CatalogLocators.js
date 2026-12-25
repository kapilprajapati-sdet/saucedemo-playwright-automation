/** Locators — Dynamic Catalog pages (lazy load, spinner, slider). */
export const CATALOG_SELECTORS = {
  cards: ".dynamic_catalog_card",
  placeholders: ".dynamic_catalog_card_placeholder",
  loadMoreTrigger: '[data-test="dynamic-catalog-lazy-load-sentinel"]',

  spinner: '[data-test="dynamic-catalog-spinner"]',
  spinnerGrid: '[data-test="dynamic-catalog-spinner-grid"]',

  sliderName: '[data-test="dynamic-catalog-slider-item-name"]',
  sliderPrice: '[data-test="dynamic-catalog-slider-item-price"]',
  sliderDots: ".dynamic_catalog_slider_dot",
  activeDot: '.dynamic_catalog_slider_dot[aria-current="true"]',
};

export class CatalogLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    for (const [name, selector] of Object.entries(CATALOG_SELECTORS)) {
      this[name] = page.locator(selector);
    }
  }

  lazyCard(index) {
    return this.page.locator(`[data-test="lazy-load-item-${index}"]`);
  }

  lazyCardName(index) {
    return this.page.locator(`[data-test="lazy-load-item-${index}-name"]`);
  }

  sliderDot(index) {
    return this.page.locator(`[data-test="dynamic-catalog-slider-dot-${index}"]`);
  }
}