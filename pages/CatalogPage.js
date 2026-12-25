import { expect } from "@playwright/test";
import { HeaderPage } from "./HeaderPage.js";
import { CatalogLocators } from "../locators/CatalogLocators.js";
import { ALL_PRODUCTS, PATHS, TITLES } from "../fixtures/testData.js";

/** Dynamic Catalog: lazy load, spinner and slider pages. */
export class CatalogPage extends HeaderPage {
  constructor(page) {
    super(page);
    this.locators = new CatalogLocators(page);
  }

  /** @param {"lazyLoad"|"spinner"|"slider"} name */
  async open(name) {
    await this.navigate(PATHS[name]);
    await this.header.title.waitFor();
  }

  async assertOpen(name) {
    await this.validateUrl(PATHS[name]);
    await this.assertTitle(TITLES[name]);
  }

  async cardCount() {
    return this.locators.cards.count();
  }

  /** More cards load when the invisible marker below the last card comes into view. */
  async scrollToEnd() {
    await this.runAction("Scroll to the end of the loaded cards", () =>
      this.locators.loadMoreTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }))
    );
  }

  async assertMoreCardsThan(count) {
    await this.validateAssertion(`More than ${count} cards are loaded`, () =>
      expect.poll(() => this.cardCount()).toBeGreaterThan(count)
    );
  }

  /** The slider shows this product and exactly this product's dot is active. */
  async assertSlide(index) {
    const product = ALL_PRODUCTS[index];
    await this.validateHasText(this.locators.sliderName, "Slide product", product.name);
    await this.validateHasText(this.locators.sliderPrice, "Slide price", `$${product.price}`);
    await this.validateCount(this.locators.activeDot, "Active dots", 1);
    await this.validateAttribute(this.locators.sliderDot(index), `Dot ${index + 1}`, "aria-current", "true");
  }
}