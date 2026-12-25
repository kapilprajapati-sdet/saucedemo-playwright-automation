import { test, expect, reportKnownDefect, expectBrowserErrors } from "../common.js";
import { MESSAGES, PATHS, PRODUCTS, TITLES, USERS, expectedTotals } from "../fixtures/testData.js";

/**
 * SD-TC-014 — Real defects found with standard_user
 *
 * While a defect is still there, its test ends as PASSED WITH WARNING (with screenshot and
 * video). Run with STRICT_KNOWN_DEFECTS=true to make them fail instead.
 */
const { backpack, fleeceJacket, onesie } = PRODUCTS;

test.describe("Known defects @known-defect", () => {
  test.beforeEach(async ({ startSession }) => {
    await startSession();
  });

  test("SD-TC-014-01 | Item total is rounded to 2 decimals @p1 @checkout", async ({ inventoryPage, checkoutPage }) => {
    let shown = "";

    await test.step("Step 1: Order the Onesie and the Fleece Jacket", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(onesie, fleeceJacket);
      await checkoutPage.openOverview();
      shown = await checkoutPage.locators.subtotal.textContent();
    });

    await test.step("Step 2: Verify the item total", async () => {
      const expected = `Item total: ${expectedTotals([onesie, fleeceJacket]).subtotal}`;
      await reportKnownDefect("KD-01", `"${shown}" is shown instead of "${expected}"`, shown !== expected);
    });
  });

  test("SD-TC-014-02 | Checkout is not possible with an empty cart @p1 @checkout", async ({ cartPage, checkoutPage }) => {
    let completed = false;

    await test.step("Step 1: Try to order with an empty cart", async () => {
      await cartPage.open();
      await cartPage.assertItems([]);
      if (await cartPage.locators.checkoutBtn.isEnabled()) {
        await cartPage.checkout();
        await checkoutPage.submitInfo();
        await checkoutPage.finish();
        await checkoutPage.assertComplete();
        completed = true;
      }
    });

    await test.step("Step 2: Verify the order was refused", async () => {
      await reportKnownDefect("KD-02", "An order with no products can be completed", completed);
    });
  });

  test("SD-TC-014-03 | Reset App State also resets the product buttons @p1 @cart", async ({ inventoryPage, menuPage }) => {
    await test.step("Step 1: Add a product, then reset", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(backpack);
      await menuPage.resetAppState();
      await inventoryPage.assertCartCount(0);
    });

    await test.step("Step 2: Verify the button is back to Add to cart", async () => {
      const stillRemove = (await inventoryPage.locators.removeBtn(backpack.name).count()) > 0;
      await reportKnownDefect("KD-03", 'The cart is empty but the product still shows "Remove"', stillRemove);
    });
  });

  test("SD-TC-014-04 | Names made of spaces are rejected at checkout @p2 @checkout", async ({ checkoutPage }) => {
    await test.step("Step 1: Submit the form with only spaces", async () => {
      await checkoutPage.openInfo();
      await checkoutPage.submitInfo({ firstName: "   ", lastName: "   ", postalCode: "   " });
      await expect(checkoutPage.locators.error.or(checkoutPage.locators.finishBtn)).toBeVisible();
    });

    await test.step("Step 2: Verify the form was refused", async () => {
      const accepted = await checkoutPage.locators.finishBtn.isVisible();
      await reportKnownDefect("KD-04", "Name and postal code are accepted when they contain only spaces", accepted);
    });
  });

  test("SD-TC-014-05 | A product that does not exist cannot be added to the cart @p1 @cart", async ({
    itemPage,
    cartPage,
    checkoutPage,
  }) => {
    expectBrowserErrors(/reading 'price'/);
    let counter = 0;
    let overviewCrashed = false;

    await test.step("Step 1: Open an unknown product and try to add it", async () => {
      await itemPage.open(99);
      await itemPage.validateHasText(itemPage.locators.itemName, "Product name", MESSAGES.itemNotFound);
      if (await itemPage.locators.detailsAddBtn.isEnabled()) await itemPage.addToCart();
      counter = await itemPage.header.cartBadge.count();
    });

    await test.step("Step 2: Check the cart and the order overview", async () => {
      if (!counter) return;
      await cartPage.open();
      await cartPage.assertItems([]); // counter says 1, but no product is listed
      await checkoutPage.openInfo();
      await checkoutPage.submitInfo();
      // A crashed page is blank: not even the header is left.
      overviewCrashed = await checkoutPage.header.title
        .filter({ hasText: TITLES.checkoutOverview })
        .waitFor({ timeout: 5_000 })
        .then(() => false, () => true);
    });

    await test.step("Step 3: Verify it was refused", async () => {
      await reportKnownDefect(
        "KD-05",
        `"ITEM NOT FOUND" can be added to the cart${overviewCrashed ? ", and the order overview then crashes to a blank page" : ""}`,
        counter > 0
      );
    });
  });

  test("SD-TC-014-06 | The next user does not see the previous user's cart @p1 @cart @security", async ({
    inventoryPage,
    menuPage,
    loginPage,
  }) => {
    await test.step("Step 1: standard_user adds a product and logs out", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(backpack);
      await menuPage.logout();
      await loginPage.validateUrl(PATHS.login);
    });

    await test.step("Step 2: visual_user logs in on the same browser", async () => {
      await loginPage.login(USERS.visual);
      await inventoryPage.assertOpen();
      const leftOver = (await inventoryPage.header.cartBadge.count()) > 0;
      await reportKnownDefect("KD-06", "The cart of the previous user is shown after another user logs in", leftOver);
    });
  });

  test("SD-TC-014-07 | The order overview needs the customer information @p1 @checkout", async ({
    inventoryPage,
    checkoutPage,
  }) => {
    let skipped = false;

    await test.step("Step 1: Open the overview directly, without entering a name or address", async () => {
      await inventoryPage.open();
      await inventoryPage.addToCart(backpack);
      await checkoutPage.navigate(PATHS.checkoutOverview);
      const { finishBtn, firstName } = checkoutPage.locators;
      await expect(finishBtn.or(firstName)).toBeVisible();
      if (await finishBtn.isVisible()) {
        await checkoutPage.finish();
        await checkoutPage.assertComplete();
        skipped = true;
      }
    });

    await test.step("Step 2: Verify the order was refused", async () => {
      await reportKnownDefect("KD-07", "An order can be completed without any customer information", skipped);
    });
  });
});
