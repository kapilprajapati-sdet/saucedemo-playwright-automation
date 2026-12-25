import { test, expect, logInfo } from "../common.js";
import { PRODUCTS, USERS } from "../fixtures/testData.js";

/** SD-TC-010 — Finishing an order */
const { backpack, bikeLight } = PRODUCTS;

async function placeOrder({ startSession, inventoryPage, cartPage, checkoutPage }, products) {
  await startSession();
  await inventoryPage.open();
  await inventoryPage.addToCart(...products);
  await inventoryPage.openCart();
  await cartPage.checkout();
  await checkoutPage.submitInfo();
  await checkoutPage.finish();
}

test.describe("Checkout complete @checkout", () => {
  test("SD-TC-010-01 | Full purchase: login → cart → checkout → confirmation @smoke @p0 @e2e", async ({
    loginPage,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    const order = [backpack, bikeLight];

    await test.step("Step 1: Log in through the login form", async () => {
      await loginPage.open();
      await loginPage.login(USERS.standard);
      await inventoryPage.assertOpen();
    });

    await test.step("Step 2: Add two products and check the cart", async () => {
      await inventoryPage.addToCart(...order);
      await inventoryPage.openCart();
      await cartPage.assertItems(order);
    });

    await test.step("Step 3: Enter the customer information", async () => {
      await cartPage.checkout();
      await checkoutPage.submitInfo();
    });

    await test.step("Step 4: Verify the order overview", async () => {
      await checkoutPage.assertOverviewItems(order);
      await checkoutPage.assertTotals(order);
    });

    await test.step("Step 5: Finish and verify the confirmation", async () => {
      await checkoutPage.finish();
      await checkoutPage.assertComplete();
    });
  });

  test("SD-TC-010-02 | Cart is empty after the order @p0", async ({
    startSession,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await test.step("Step 1: Place an order", async () => {
      await placeOrder({ startSession, inventoryPage, cartPage, checkoutPage }, [backpack]);
      await checkoutPage.assertComplete();
    });

    await test.step("Step 2: Verify counter and cart are empty", async () => {
      await checkoutPage.assertCartCount(0);
      await checkoutPage.openCart();
      await cartPage.assertItems([]);
    });
  });

  test("SD-TC-010-03 | Back Home opens the products, ready for a new order @p1", async ({
    startSession,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await test.step("Step 1: Place an order and go back home", async () => {
      await placeOrder({ startSession, inventoryPage, cartPage, checkoutPage }, [backpack]);
      await checkoutPage.backHome();
    });

    await test.step("Step 2: Verify the product list is reset", async () => {
      await inventoryPage.assertOpen();
      await inventoryPage.assertInCart(backpack, false);
      await inventoryPage.assertCartCount(0);
    });
  });

  test("SD-TC-010-04 | Order receipt downloads as a PDF @p1", async ({
    startSession,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await test.step("Step 1: Place an order", async () => {
      await placeOrder({ startSession, inventoryPage, cartPage, checkoutPage }, [backpack, bikeLight]);
      await checkoutPage.assertComplete();
    });

    await test.step("Step 2: Generate the PDF and verify the file", async () => {
      const { fileName, content } = await checkoutPage.downloadPdf();
      logInfo(`Downloaded ${fileName} (${content.length} bytes)`);
      expect(fileName, "PDF file name").toMatch(/^swag-labs-order-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.pdf$/);
      expect(content.subarray(0, 5).toString("latin1"), "PDF file header").toBe("%PDF-");
      expect(content.toString("latin1").trimEnd().endsWith("%%EOF"), "PDF is complete").toBe(true);
    });

    await test.step("Step 3: Verify the button is ready again", async () => {
      await checkoutPage.validateHasText(checkoutPage.locators.pdfBtn, "PDF button", "Generate PDF order");
    });
  });

  test("SD-TC-010-05 | No PDF is offered when there is no order @p2", async ({ startSession, checkoutPage }) => {
    await test.step("Step 1: Open the confirmation page directly", async () => {
      await startSession();
      await checkoutPage.openComplete();
    });

    await test.step("Step 2: Verify the PDF button is not shown", async () => {
      await checkoutPage.validateVisible(checkoutPage.locators.backHomeBtn, "Back Home button");
      await checkoutPage.validateCount(checkoutPage.locators.pdfBtn, "PDF button", 0);
    });
  });
});
