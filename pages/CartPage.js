import { HeaderPage } from "./HeaderPage.js";
import { ProductLocators } from "../locators/ProductLocators.js";
import { PATHS, TITLES, money } from "../fixtures/testData.js";

/** Cart (/cart.html). */
export class CartPage extends HeaderPage {
  constructor(page) {
    super(page);
    this.locators = new ProductLocators(page);
  }

  async open() {
    await this.navigate(PATHS.cart);
    await this.locators.checkoutBtn.waitFor();
  }

  async remove(product) {
    await this.click(this.locators.removeBtn(product.name), `Remove — ${product.name}`);
  }

  async continueShopping() {
    await this.click(this.locators.continueShoppingBtn, "Continue Shopping");
  }

  async checkout() {
    await this.click(this.locators.checkoutBtn, "Checkout");
  }

  // ─── Validations ─────────────────────────────────────────────────────────

  async assertOpen() {
    await this.validateUrl(PATHS.cart);
    await this.assertTitle(TITLES.cart);
  }

  /** Exactly these products, in this order, each with quantity 1 and the right price. */
  async assertItems(products) {
    await this.validateCount(this.locators.item, "Cart rows", products.length);
    if (!products.length) return;
    await this.validateHasText(this.locators.itemName, "Cart product names", products.map((p) => p.name));
    await this.validateHasText(this.locators.itemPrice, "Cart prices", products.map((p) => money(p.price)));
    await this.validateHasText(this.locators.itemQuantity, "Cart quantities", products.map(() => "1"));
  }
}
