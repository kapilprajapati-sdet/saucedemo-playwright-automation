/** Locators — header, burger menu and footer shared by every page after login. */
export const HEADER_SELECTORS = {
  header: '[data-test="header-container"]',
  appLogo: ".app_logo",
  title: '[data-test="title"]',
  cartLink: '[data-test="shopping-cart-link"]',
  cartBadge: '[data-test="shopping-cart-badge"]',

  // The closed menu stays in the DOM (moved off screen), so its state is read from
  // aria-hidden: toBeVisible() is true even while the menu is closed.
  menuPanel: ".bm-menu-wrap",
  menuReady: ".bm-menu-wrap[hidden]", // set about 500 ms after the page opened or the menu closed
  openMenuBtn: "#react-burger-menu-btn",
  closeMenuBtn: "#react-burger-cross-btn",
  allItemsLink: '[data-test="inventory-sidebar-link"]',
  dynamicCatalogLink: '[data-test="dynamic-catalog-sidebar-link"]',
  dynamicCatalogSubmenu: '[data-test="dynamic-catalog-submenu"]',
  lazyLoadLink: '[data-test="dynamic-catalog-lazy-load-link"]',
  spinnerLink: '[data-test="dynamic-catalog-spinner-link"]',
  sliderLink: '[data-test="dynamic-catalog-slider-link"]',
  aboutLink: '[data-test="about-sidebar-link"]',
  logoutLink: '[data-test="logout-sidebar-link"]',
  resetLink: '[data-test="reset-sidebar-link"]',

  footer: '[data-test="footer"]',
  footerCopy: '[data-test="footer-copy"]',
  socialX: '[data-test="social-x"]',
  socialFacebook: '[data-test="social-facebook"]',
  socialLinkedin: '[data-test="social-linkedin"]',
};

export class HeaderLocators {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    for (const [name, selector] of Object.entries(HEADER_SELECTORS)) {
      this[name] = page.locator(selector);
    }
  }
}
