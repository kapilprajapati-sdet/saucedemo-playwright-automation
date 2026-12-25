import { BasePage } from "./BasePage.js";
import { HeaderLocators } from "../locators/HeaderLocators.js";

/** Header (title, cart) shared by every page after login. */
export class HeaderPage extends BasePage {
  constructor(page) {
    super(page);
    this.header = new HeaderLocators(page);
  }

  async openCart() {
    await this.click(this.header.cartLink, "cart icon");
  }

  async assertTitle(title) {
    await this.validateHasText(this.header.title, "Page title", title);
  }

  /** The badge shows the count, and disappears completely for an empty cart. */
  async assertCartCount(count) {
    if (count === 0) await this.validateCount(this.header.cartBadge, "Cart badge", 0);
    else await this.validateHasText(this.header.cartBadge, "Cart badge", String(count));
  }
}
