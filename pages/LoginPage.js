import { BasePage } from "./BasePage.js";
import { LoginLocators } from "../locators/LoginLocators.js";
import { MESSAGES, PASSWORD, PATHS, USERS } from "../fixtures/testData.js";

/** Login page (/). */
export class LoginPage extends BasePage {
  constructor(page) {
    super(page);
    this.locators = new LoginLocators(page);
  }

  async open() {
    await this.navigate(PATHS.login);
    await this.locators.loginBtn.waitFor();
  }

  /** Fills only the given fields, then submits (an empty value leaves the field untouched). */
  async login(username, password = PASSWORD, { pressEnter = false } = {}) {
    const { username: userInput, password: passwordInput, loginBtn } = this.locators;
    if (username) await this.fill(userInput, "username", username);
    if (password) await this.fill(passwordInput, "password", password, { secret: true });
    if (pressEnter) await this.runAction("Press Enter in the password field", () => passwordInput.press("Enter"));
    else await this.click(loginBtn, "Login");
  }

  async dismissError() {
    await this.click(this.locators.errorCloseBtn, "Dismiss error");
  }

  // ─── Validations ─────────────────────────────────────────────────────────

  async assertReady() {
    const { logo, username, password, loginBtn, error } = this.locators;
    await this.validateHasText(logo, "Login logo", "Swag Labs");
    await this.validateAttribute(username, "Username field", "placeholder", "Username");
    await this.validateAttribute(password, "Password field", "placeholder", "Password");
    await this.validateValue(username, "Username field", "");
    await this.validateValue(password, "Password field", "");
    await this.validateVisible(loginBtn, "Login button");
    await this.validateHidden(error, "Error message");
  }

  async assertCredentialsHelp() {
    for (const user of Object.values(USERS)) {
      await this.validateContainsText(this.locators.credentials, "Accepted usernames", user);
    }
    await this.validateContainsText(this.locators.passwordHint, "Password help", "secret_sauce");
  }

  /** Error text, both red field icons, and still on the login page. */
  async assertError(message) {
    await this.validateHasText(this.locators.error, "Error message", message);
    await this.validateCount(this.locators.fieldErrorIcons, "Field error icons", 2);
    await this.validateUrl(PATHS.login);
  }

  async assertErrorDismissed() {
    await this.validateHidden(this.locators.error, "Error message");
    await this.validateCount(this.locators.fieldErrorIcons, "Field error icons", 0);
  }

  async assertRedirectedToLogin(fromPath) {
    await this.assertError(MESSAGES.loginNeeded(fromPath));
  }
}
