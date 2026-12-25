import { test, expect } from "../common.js";
import { PATHS, PRODUCTS, SOCIAL_LINKS } from "../fixtures/testData.js";

/** SD-TC-011 — Burger menu and footer */
test.describe("Menu and footer @menu", () => {
  test.beforeEach(async ({ startSession, inventoryPage }) => {
    await startSession();
    await inventoryPage.open();
  });

  test("SD-TC-011-01 | Menu opens, shows its entries and closes @p1", async ({ menuPage }) => {
    await test.step("Step 1: Verify the menu starts closed, then open it", async () => {
      await menuPage.assertMenuOpen(false);
      await menuPage.openMenu();
    });

    await test.step("Step 2: Verify the entries", async () => {
      const { allItemsLink, dynamicCatalogLink, aboutLink, logoutLink, resetLink } = menuPage.header;
      await menuPage.validateHasText(allItemsLink, "Entry 1", "All Items");
      await menuPage.validateHasText(dynamicCatalogLink, "Entry 2", "Dynamic Catalog");
      await menuPage.validateHasText(aboutLink, "Entry 3", "About");
      await menuPage.validateHasText(logoutLink, "Entry 4", "Logout");
      await menuPage.validateHasText(resetLink, "Entry 5", "Reset App State");
    });

    await test.step("Step 3: Close the menu", async () => {
      await menuPage.closeMenu();
      await menuPage.assertMenuOpen(false);
    });
  });

  test("SD-TC-011-02 | All Items returns to the products @p1", async ({ cartPage, menuPage, inventoryPage }) => {
    await test.step("Step 1: Open the cart, then click All Items", async () => {
      await cartPage.open();
      await menuPage.openMenu();
      await menuPage.clickAllItems();
    });

    await test.step("Step 2: Verify the product list", async () => {
      await inventoryPage.assertOpen();
    });
  });

  test("SD-TC-011-03 | About links to saucelabs.com @p2", async ({ menuPage }) => {
    await test.step("Step 1: Open the menu and verify the link", async () => {
      await menuPage.openMenu();
      await menuPage.validateAttribute(menuPage.header.aboutLink, "About link", "href", "https://saucelabs.com/");
    });
  });

  test("SD-TC-011-04 | Logout returns to an empty login form @smoke @p0", async ({ menuPage, loginPage }) => {
    await test.step("Step 1: Log out", async () => {
      await menuPage.logout();
    });

    await test.step("Step 2: Verify the login page", async () => {
      await loginPage.validateUrl(PATHS.login);
      await loginPage.assertReady();
    });
  });

  test("SD-TC-011-05 | Reset App State empties the cart @p1", async ({ inventoryPage, menuPage, cartPage }) => {
    await test.step("Step 1: Add two products", async () => {
      await inventoryPage.addToCart(PRODUCTS.backpack, PRODUCTS.onesie);
      await inventoryPage.assertCartCount(2);
    });

    await test.step("Step 2: Reset and verify counter and cart (buttons: see SD-TC-014-03)", async () => {
      await menuPage.resetAppState();
      await inventoryPage.assertCartCount(0);
      await cartPage.open();
      await cartPage.assertItems([]);
    });
  });

  test("SD-TC-011-06 | Dynamic Catalog opens and closes its submenu @p2", async ({ menuPage }) => {
    const { dynamicCatalogLink, dynamicCatalogSubmenu, lazyLoadLink, spinnerLink, sliderLink } = menuPage.header;

    await test.step("Step 1: Expand the submenu", async () => {
      await menuPage.openMenu();
      await menuPage.validateAttribute(dynamicCatalogLink, "Dynamic Catalog", "aria-expanded", "false");
      await menuPage.toggleDynamicCatalog();
      await menuPage.validateAttribute(dynamicCatalogLink, "Dynamic Catalog", "aria-expanded", "true");
      await menuPage.validateHasText(lazyLoadLink, "Submenu entry 1", "Lazy Load");
      await menuPage.validateHasText(spinnerLink, "Submenu entry 2", "Spinner");
      await menuPage.validateHasText(sliderLink, "Submenu entry 3", "Slider");
    });

    await test.step("Step 2: Collapse it", async () => {
      await menuPage.toggleDynamicCatalog();
      await menuPage.validateCount(dynamicCatalogSubmenu, "Submenu", 0);
    });
  });

  test("SD-TC-011-07 | Footer shows the copyright and safe social links @p2", async ({ menuPage }) => {
    const { footerCopy, socialX, socialFacebook, socialLinkedin } = menuPage.header;

    await test.step("Step 1: Verify the copyright with the current year", async () => {
      await menuPage.validateContainsText(footerCopy, "Copyright", `© ${new Date().getFullYear()} Sauce Labs.`);
    });

    await test.step("Step 2: Verify the social links open the right address in a new tab", async () => {
      for (const [name, locator, href] of [
        ["X", socialX, SOCIAL_LINKS.x],
        ["Facebook", socialFacebook, SOCIAL_LINKS.facebook],
        ["LinkedIn", socialLinkedin, SOCIAL_LINKS.linkedin],
      ]) {
        await menuPage.validateAttribute(locator, `${name} link`, "href", href);
        await menuPage.validateAttribute(locator, `${name} link`, "target", "_blank");
        expect(await locator.getAttribute("rel"), `${name} link rel`).toContain("noreferrer");
      }
    });
  });
});
