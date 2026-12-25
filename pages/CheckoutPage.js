import fs from "fs";
import { HeaderPage } from "./HeaderPage.js";
import { CheckoutLocators } from "../locators/CheckoutLocators.js";
import { ProductLocators } from "../locators/ProductLocators.js";
import { CUSTOMER, MESSAGES, PATHS, TITLES, expectedTotals, money } from "../fixtures/testData.js";

/** Checkout: your information → overview → complete. */
export class CheckoutPage extends HeaderPage {
  constructor(page) {
    super(page);
    this.locators = new CheckoutLocators(page);
    this.products = new ProductLocators(page);
  }

  // ─── Step one: your information ──────────────────────────────────────────

  async openInfo() {
    await this.navigate(PATHS.checkoutInfo);
    await this.locators.firstName.waitFor();
  }

  /** Fills only the given (non-empty) fields. */
  async fillInfo({ firstName, lastName, postalCode } = {}) {
    if (firstName) await this.fill(this.locators.firstName, "first name", firstName);
    if (lastName) await this.fill(this.locators.lastName, "last name", lastName);
    if (postalCode) await this.fill(this.locators.postalCode, "postal code", postalCode);
  }

  async continue() {
    await this.click(this.locators.continueBtn, "Continue");
  }

  async submitInfo(customer = CUSTOMER) {
    await this.fillInfo(customer);
    await this.continue();
  }

  async cancel() {
    await this.click(this.locators.cancelBtn, "Cancel");
  }

  async dismissError() {
    await this.click(this.locators.errorCloseBtn, "Dismiss error");
  }

  async assertInfoOpen() {
    await this.validateUrl(PATHS.checkoutInfo);
    await this.assertTitle(TITLES.checkoutInfo);
  }

  async assertInfoError(message) {
    await this.validateHasText(this.locators.error, "Error message", message);
    await this.validateCount(this.locators.fieldErrorIcons, "Field error icons", 3);
    await this.validateUrl(PATHS.checkoutInfo);
  }

  // ─── Step two: overview ──────────────────────────────────────────────────

  async openOverview() {
    await this.navigate(PATHS.checkoutOverview);
    await this.locators.finishBtn.waitFor();
  }

  async finish() {
    await this.click(this.locators.finishBtn, "Finish");
  }

  async assertOverviewOpen() {
    await this.validateUrl(PATHS.checkoutOverview);
    await this.assertTitle(TITLES.checkoutOverview);
  }

  async assertOverviewItems(products) {
    await this.validateCount(this.products.item, "Order rows", products.length);
    await this.validateHasText(this.products.itemName, "Order product names", products.map((p) => p.name));
    await this.validateHasText(this.products.itemPrice, "Order prices", products.map((p) => money(p.price)));
  }

  async assertTotals(products) {
    const { subtotal, tax, total } = expectedTotals(products);
    await this.validateHasText(this.locators.subtotal, "Item total", `Item total: ${subtotal}`);
    await this.validateHasText(this.locators.tax, "Tax (8%)", `Tax: ${tax}`);
    await this.validateHasText(this.locators.total, "Total", `Total: ${total}`);
  }

  // ─── Complete ────────────────────────────────────────────────────────────

  async openComplete() {
    await this.navigate(PATHS.checkoutComplete);
    await this.locators.completeHeader.waitFor();
  }

  async backHome() {
    await this.click(this.locators.backHomeBtn, "Back Home");
  }

  async assertComplete() {
    await this.validateUrl(PATHS.checkoutComplete);
    await this.assertTitle(TITLES.checkoutComplete);
    await this.validateHasText(this.locators.completeHeader, "Confirmation header", MESSAGES.orderHeader);
    await this.validateHasText(this.locators.completeText, "Confirmation text", MESSAGES.orderText);
    await this.validateVisible(this.locators.completeImage, "Confirmation image");
  }

  /** Clicks "Generate PDF order" and returns the downloaded file. */
  async downloadPdf() {
    const downloadPromise = this.page.waitForEvent("download", { timeout: 30_000 });
    await this.click(this.locators.pdfBtn, "Generate PDF order");
    const download = await downloadPromise;
    return {
      fileName: download.suggestedFilename(),
      content: fs.readFileSync(await download.path()),
    };
  }
}
