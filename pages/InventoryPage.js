import { expect } from "@playwright/test";
import { HeaderPage } from "./HeaderPage.js";
import { ProductLocators } from "../locators/ProductLocators.js";
import { PATHS, TITLES, money } from "../fixtures/testData.js";

/** Product list (/inventory.html). */
export class InventoryPage extends HeaderPage {
  constructor(page) {
    super(page);
    this.locators = new ProductLocators(page);
  }

  async open() {
    await this.navigate(PATHS.inventory);
    // performance_glitch_user blocks the page for 5 s per render
    await this.locators.list.waitFor({ timeout: 30_000 });
  }

  async addToCart(...products) {
    for (const product of products) {
      await this.click(this.locators.addBtn(product.name), `Add to cart — ${product.name}`);
    }
  }

  async removeFromCart(product) {
    await this.click(this.locators.removeBtn(product.name), `Remove — ${product.name}`);
  }

  async openByTitle(product) {
    await this.click(this.locators.titleLink(product.id), `product title — ${product.name}`);
  }

  async openByImage(product) {
    await this.click(this.locators.imageLink(product.id), `product image — ${product.name}`);
  }

  async sortBy(option) {
    await this.withHighlight(this.locators.sort, () =>
      this.runAction(`Sort by ${option.label}`, () => this.locators.sort.selectOption(option.value))
    );
  }

  // ─── Reads ───────────────────────────────────────────────────────────────

  async names() {
    return this.locators.itemName.allTextContents();
  }

  async prices() {
    return (await this.locators.itemPrice.allTextContents()).map((text) => Number(text.replace("$", "")));
  }

  async imageSources() {
    return this.locators.itemImage.evaluateAll((images) => images.map((img) => img.getAttribute("src")));
  }

  // ─── Validations ─────────────────────────────────────────────────────────

  async assertOpen() {
    await this.validateUrl(PATHS.inventory);
    await this.assertTitle(TITLES.inventory);
    await this.validateCount(this.locators.item, "Product cards", 6, { timeout: 30_000 });
  }

  async assertProductCard(product) {
    const card = this.locators.card(product.name);
    await this.validateHasText(card.locator('[data-test="inventory-item-name"]'), "Product name", product.name);
    await this.validateHasText(card.locator('[data-test="inventory-item-desc"]'), `${product.name} description`, product.desc);
    await this.validateHasText(card.locator('[data-test="inventory-item-price"]'), `${product.name} price`, money(product.price));
    await this.validateHasText(this.locators.addBtn(product.name), `${product.name} button`, "Add to cart");
  }

  async assertImagesLoaded() {
    await this.validateAssertion("All product images loaded", () =>
      expect
        .poll(() =>
          this.locators.itemImage.evaluateAll((images) =>
            images.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.alt)
          )
        )
        .toEqual([])
    );
  }

  async assertInCart(product, inCart) {
    const { addBtn, removeBtn } = this.locators;
    const [shown, gone] = inCart ? [removeBtn, addBtn] : [addBtn, removeBtn];
    const label = inCart ? "Remove" : "Add to cart";
    await this.validateVisible(shown.call(this.locators, product.name), `${product.name}: "${label}" button`);
    await this.validateCount(gone.call(this.locators, product.name), `${product.name}: opposite button`, 0);
  }

  async assertNames(expected, label = "Product order") {
    await this.validateHasText(this.locators.itemName, label, expected);
  }

  async assertActiveSort(option) {
    await this.validateHasText(this.locators.activeSort, "Selected sort option", option.label);
    await this.validateValue(this.locators.sort, "Sort dropdown", option.value);
  }
}
