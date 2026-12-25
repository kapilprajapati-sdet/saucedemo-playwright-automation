import { slug } from "../fixtures/testData.js";

/** Locators — product list, product details, cart and order overview share this markup. */
export const PRODUCT_SELECTORS = {
  list: '[data-test="inventory-list"]',
  cartList: '[data-test="cart-list"]',
  item: '[data-test="inventory-item"]',
  itemName: '[data-test="inventory-item-name"]',
  itemDesc: '[data-test="inventory-item-desc"]',
  itemPrice: '[data-test="inventory-item-price"]',
  itemQuantity: '[data-test="item-quantity"]',
  itemImage: "img.inventory_item_img",
  sort: '[data-test="product-sort-container"]',
  activeSort: '[data-test="active-option"]',

  detailsImage: "img.inventory_details_img",
  detailsAddBtn: '[data-test="add-to-cart"]',
  detailsRemoveBtn: '[data-test="remove"]',
  backBtn: '[data-test="back-to-products"]',

  continueShoppingBtn: '[data-test="continue-shopping"]',
  checkoutBtn: '[data-test="checkout"]',
};

export class ProductLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    for (const [name, selector] of Object.entries(PRODUCT_SELECTORS)) {
      this[name] = page.locator(selector);
    }
  }

  addBtn(productName) {
    return this.page.locator(`[data-test="add-to-cart-${slug(productName)}"]`);
  }

  removeBtn(productName) {
    return this.page.locator(`[data-test="remove-${slug(productName)}"]`);
  }

  titleLink(productId) {
    return this.page.locator(`[data-test="item-${productId}-title-link"]`);
  }

  imageLink(productId) {
    return this.page.locator(`[data-test="item-${productId}-img-link"]`);
  }

  /** The whole card / row of one product. */
  card(productName) {
    return this.item.filter({ has: this.page.getByText(productName, { exact: true }) });
  }
}
