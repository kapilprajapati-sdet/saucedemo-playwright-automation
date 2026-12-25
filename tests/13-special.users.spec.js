import { test, expect, logInfo, expectBrowserErrors } from "../common.js";
import { ALL_PRODUCTS, CUSTOMER, MESSAGES, PATHS, PRODUCTS, SORT, USERS } from "../fixtures/testData.js";

/**
 * SD-TC-013 — Users that are broken on purpose
 *
 * Sauce Labs built these users so that automation has bugs to find. A test here PASSES
 * when it detects the built-in bug, and fails if the behaviour changes. The same checks
 * pass without the bug for standard_user in specs 05-11.
 */
const { backpack, bikeLight, boltShirt, fleeceJacket, onesie, redShirt } = PRODUCTS;
const ODD_IDS = [boltShirt, redShirt, fleeceJacket]; // cannot be added
const EVEN_IDS = [bikeLight, onesie, backpack]; // can be added, cannot be removed
const defaultOrder = [...ALL_PRODUCTS].sort((a, b) => a.name.localeCompare(b.name)).map((p) => p.name);

test.describe("problem_user @users", () => {
  test.beforeEach(async ({ startSession }) => {
    await startSession(USERS.problem);
  });

  test("SD-TC-013-01 | problem_user: every product shows the same wrong image @p1", async ({ inventoryPage }) => {
    await test.step("Step 1: Verify all images are the 'not found' picture", async () => {
      await inventoryPage.open();
      const sources = await inventoryPage.imageSources();
      expect(new Set(sources).size, "Different product images").toBe(1);
      expect(sources[0], "Image file").toContain("sl-404");
    });
  });

  test("SD-TC-013-02 | problem_user: sorting does nothing @p1", async ({ inventoryPage }) => {
    await test.step("Step 1: Sort by name Z to A", async () => {
      await inventoryPage.open();
      await inventoryPage.sortBy(SORT.nameDesc);
    });

    await test.step("Step 2: Verify the order did not change", async () => {
      await inventoryPage.assertActiveSort(SORT.nameAsc);
      await inventoryPage.assertNames(defaultOrder);
    });
  });

  test("SD-TC-013-03 | problem_user: 3 products cannot be added, 3 cannot be removed @p1", async ({
    inventoryPage,
  }) => {
    await test.step("Step 1: Try to add every product", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(...ALL_PRODUCTS);
      await inventoryPage.assertCartCount(EVEN_IDS.length);
      for (const product of ODD_IDS) await inventoryPage.assertInCart(product, false);
    });

    await test.step("Step 2: Try to remove the added ones", async () => {
      for (const product of EVEN_IDS) await inventoryPage.removeFromCart(product);
      await inventoryPage.assertCartCount(EVEN_IDS.length);
    });
  });

  test("SD-TC-013-04 | problem_user: a product opens the wrong details page @p1", async ({
    inventoryPage,
    itemPage,
  }) => {
    await test.step("Step 1: Open the Backpack and verify the Fleece Jacket is shown", async () => {
      await inventoryPage.open();
      await inventoryPage.openByTitle(backpack);
      await itemPage.validateUrl(`${PATHS.item}?id=${backpack.id + 1}`);
      await itemPage.validateHasText(itemPage.locators.itemName, "Product name", fleeceJacket.name);
    });
  });

  test("SD-TC-013-05 | problem_user: last name overwrites first name, so checkout is blocked @p1", async ({
    checkoutPage,
  }) => {
    await test.step("Step 1: Fill the form", async () => {
      await checkoutPage.openInfo();
      await checkoutPage.fillInfo(CUSTOMER);
    });

    await test.step("Step 2: Verify the last name went into the first name field", async () => {
      await checkoutPage.validateValue(checkoutPage.locators.firstName, "First name", CUSTOMER.lastName);
      await checkoutPage.validateValue(checkoutPage.locators.lastName, "Last name", "");
      await checkoutPage.continue();
      await checkoutPage.assertInfoError(MESSAGES.lastNameRequired);
    });
  });

  test("SD-TC-013-06 | problem_user: About opens an error page @p2", async ({ inventoryPage, menuPage }) => {
    await test.step("Step 1: Verify the About link", async () => {
      await inventoryPage.open();
      await menuPage.openMenu();
      await menuPage.validateAttribute(menuPage.header.aboutLink, "About link", "href", "https://saucelabs.com/error/404");
    });
  });
});

test.describe("error_user @users", () => {
  test.beforeEach(async ({ startSession }) => {
    await startSession(USERS.error);
  });

  test("SD-TC-013-07 | error_user: sorting shows an error alert @p1", async ({ page, inventoryPage }) => {
    let alertText = "";
    page.on("dialog", async (dialog) => {
      alertText = dialog.message();
      await dialog.accept();
    });

    await test.step("Step 1: Sort by price", async () => {
      await inventoryPage.open();
      await inventoryPage.sortBy(SORT.priceAsc);
    });

    await test.step("Step 2: Verify the alert and that the order did not change", async () => {
      expect(alertText, "Alert text").toContain("Sorting is broken!");
      await inventoryPage.assertNames(defaultOrder);
    });
  });

  test("SD-TC-013-08 | error_user: adding or removing some products throws an error @p1", async ({
    page,
    inventoryPage,
  }) => {
    expectBrowserErrors(/Failed to (add item to the|remove item from) cart/);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await test.step("Step 1: Try to add the Bolt T-Shirt", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(boltShirt);
      await inventoryPage.assertCartCount(0);
      expect(errors, "JavaScript errors").toEqual(["Failed to add item to the cart."]);
    });

    await test.step("Step 2: Add the Backpack and try to remove it", async () => {
      await inventoryPage.addToCart(backpack);
      await inventoryPage.removeFromCart(backpack);
      await inventoryPage.assertCartCount(1);
      expect(errors.at(-1), "JavaScript error").toBe("Failed to remove item from cart.");
    });
  });

  test("SD-TC-013-09 | error_user: product description is missing @p1", async ({ page, itemPage }) => {
    expectBrowserErrors(/This component failed to render/);

    // The site means to show "A description should be here, but it failed to render!",
    // but that text never appears either, so only the missing description is checked.
    await test.step("Step 1: Open a product and verify its description is missing", async () => {
      await itemPage.open(backpack.id);
      await itemPage.validateHasText(itemPage.locators.itemName, "Product name", backpack.name);
      await itemPage.validateHidden(page.getByText(backpack.desc), "Product description");
    });
  });

  test("SD-TC-013-10 | error_user: last name cannot be typed, and Finish does not work @p1", async ({
    page,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    expectBrowserErrors(/reading 'value'/, /is not a function/);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await test.step("Step 1: Go to the checkout form and fill it", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(backpack);
      await inventoryPage.openCart();
      await cartPage.checkout();
      await checkoutPage.fillInfo(CUSTOMER);
      await checkoutPage.validateValue(checkoutPage.locators.lastName, "Last name", "");
    });

    await test.step("Step 2: Verify the form continues without a last name", async () => {
      await checkoutPage.continue();
      await checkoutPage.assertOverviewOpen();
    });

    await test.step("Step 3: Click Finish and verify the order is not completed", async () => {
      errors.length = 0;
      await checkoutPage.finish();
      await expect.poll(() => errors.length, "JavaScript errors after Finish").toBe(1);
      await checkoutPage.assertOverviewOpen();
      await checkoutPage.assertCartCount(1);
    });
  });
});

test.describe("performance_glitch_user @users", () => {
  test("SD-TC-013-11 | performance_glitch_user: products open at least 4 seconds slower @p1", async ({
    startSession,
    inventoryPage,
  }) => {
    const measure = async (user) => {
      await startSession(user);
      const started = Date.now();
      await inventoryPage.open();
      const ms = Date.now() - started;
      logInfo(`${user}: products opened in ${ms} ms`);
      return ms;
    };

    await test.step("Compare the loading time with standard_user", async () => {
      const standard = await measure(USERS.standard);
      const glitch = await measure(USERS.performance);
      expect(glitch - standard, "Extra loading time in ms").toBeGreaterThan(4_000);
    });
  });
});

test.describe("visual_user @users", () => {
  test.beforeEach(async ({ startSession, inventoryPage }) => {
    await startSession(USERS.visual);
    await inventoryPage.open();
  });

  test("SD-TC-013-12 | visual_user: first product has the wrong image @p1", async ({ inventoryPage }) => {
    await test.step("Step 1: Verify only the first image is the 'not found' picture", async () => {
      const wrong = (await inventoryPage.imageSources()).map((src) => src.includes("sl-404"));
      expect(wrong, "Wrong images").toEqual([true, false, false, false, false, false]);
    });
  });

  test("SD-TC-013-13 | visual_user: prices are random @p1", async ({ page, inventoryPage }) => {
    await test.step("Step 1: Read the prices, reload, and verify they changed", async () => {
      const first = await inventoryPage.prices();
      await page.reload({ waitUntil: "commit" });
      await inventoryPage.locators.list.waitFor();
      const second = await inventoryPage.prices();
      logInfo(`Before: ${first.join(", ")} — after: ${second.join(", ")}`);
      expect(second, "Prices after reload").not.toEqual(first);
    });
  });

  test("SD-TC-013-14 | visual_user: cart icon and Checkout button are in the wrong place @p2", async ({
    startSession,
    inventoryPage,
    cartPage,
  }) => {
    const positions = async () => {
      await inventoryPage.open();
      const icon = await inventoryPage.header.cartLink.boundingBox();
      await cartPage.open();
      const button = await cartPage.locators.checkoutBtn.boundingBox();
      return { icon, button };
    };

    await test.step("Compare the positions with standard_user", async () => {
      const visual = await positions();
      await startSession(USERS.standard);
      const standard = await positions();
      logInfo(`visual_user: ${JSON.stringify(visual)} — standard_user: ${JSON.stringify(standard)}`);
      expect(Math.abs(visual.icon.x - standard.icon.x), "Cart icon shift in px").toBeGreaterThan(50);
      expect(Math.abs(visual.button.y - standard.button.y), "Checkout button shift in px").toBeGreaterThan(50);
    });
  });
});