import { expect } from "@playwright/test";
import { HeaderPage } from "./HeaderPage.js";
import { PRODUCT_SELECTORS, ProductLocators } from "../locators/ProductLocators.js";
import { PATHS, money } from "../fixtures/testData.js";

/** Product details (/inventory-item.html?id=N). */
export class ItemPage extends HeaderPage {
  constructor(page) {
    super(page);
    this.locators = new ProductLocators(page);
    // The URL changes just before the details page is shown. Looking only inside the
    // details page keeps these checks from seeing the product list that is still there.
    const details = page.locator(".inventory_details_container");
    for (const name of ["itemName", "itemDesc", "itemPrice"]) {
      this.locators[name] = details.locator(PRODUCT_SELECTORS[name]);
    }
  }

  async open(id) {
    await this.navigate(`${PATHS.item}?id=${id}`);
    await this.locators.backBtn.waitFor();
  }

  async addToCart() {
    await this.click(this.locators.detailsAddBtn, "Add to cart");
  }

  async removeFromCart() {
    await this.click(this.locators.detailsRemoveBtn, "Remove");
  }

  async backToProducts() {
    await this.click(this.locators.backBtn, "Back to products");
  }

  // ─── Validations ─────────────────────────────────────────────────────────

  async assertProduct(product) {
    await this.validateUrl(`${PATHS.item}?id=${product.id}`);
    await this.validateHasText(this.locators.itemName, "Product name", product.name);
    await this.validateHasText(this.locators.itemDesc, "Product description", product.desc);
    await this.validateHasText(this.locators.itemPrice, "Product price", money(product.price));
    await this.validateAttribute(this.locators.detailsImage, "Product image", "alt", product.name);
    await this.validateAssertion("Product image loaded", () =>
      expect.poll(() => this.locators.detailsImage.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
    );
  }

  async assertInCart(inCart) {
    const { detailsAddBtn, detailsRemoveBtn } = this.locators;
    await this.validateVisible(inCart ? detailsRemoveBtn : detailsAddBtn, inCart ? "Remove button" : "Add to cart button");
    await this.validateCount(inCart ? detailsAddBtn : detailsRemoveBtn, "Opposite button", 0);
  }
}
