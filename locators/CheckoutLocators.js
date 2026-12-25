/** Locators — checkout: your information, overview, complete. */
export const CHECKOUT_SELECTORS = {
  firstName: '[data-test="firstName"]',
  lastName: '[data-test="lastName"]',
  postalCode: '[data-test="postalCode"]',
  continueBtn: '[data-test="continue"]',
  cancelBtn: '[data-test="cancel"]',
  error: '[data-test="error"]',
  errorCloseBtn: '[data-test="error-button"]',
  fieldErrorIcons: ".error_icon",

  paymentValue: '[data-test="payment-info-value"]',
  shippingValue: '[data-test="shipping-info-value"]',
  subtotal: '[data-test="subtotal-label"]',
  tax: '[data-test="tax-label"]',
  total: '[data-test="total-label"]',
  finishBtn: '[data-test="finish"]',

  completeImage: '[data-test="pony-express"]',
  completeHeader: '[data-test="complete-header"]',
  completeText: '[data-test="complete-text"]',
  backHomeBtn: '[data-test="back-to-products"]',
  pdfBtn: '[data-test="generate-pdf-order"]',
};

export class CheckoutLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    for (const [name, selector] of Object.entries(CHECKOUT_SELECTORS)) {
      this[name] = page.locator(selector);
    }
  }
}