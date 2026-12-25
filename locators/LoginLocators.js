/** Locators — login page (/). */
export const LOGIN_SELECTORS = {
  logo: ".login_logo",
  form: '[data-test="login-container"] form',
  username: '[data-test="username"]',
  password: '[data-test="password"]',
  loginBtn: '[data-test="login-button"]',
  error: '[data-test="error"]',
  errorCloseBtn: '[data-test="error-button"]',
  fieldErrorIcons: ".error_icon",
  credentials: '[data-test="login-credentials"]',
  passwordHint: '[data-test="login-password"]',
};

export class LoginLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    for (const [name, selector] of Object.entries(LOGIN_SELECTORS)) {
      this[name] = page.locator(selector);
    }
  }
}
