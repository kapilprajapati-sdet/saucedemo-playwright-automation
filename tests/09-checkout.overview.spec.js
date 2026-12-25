import { test } from "../common.js";
import { MESSAGES, PRODUCTS, expectedTotals } from "../fixtures/testData.js";

/**
 * SD-TC-009 — Checkout step two: overview
 * Onesie + Fleece Jacket shows a rounding bug on the site: see SD-TC-014-01.
 */
const { backpack, bikeLight, boltShirt, onesie, redShirt } = PRODUCTS;

const ORDERS = [
  { id: "01", name: "One product", products: [bikeLight], tags: "@smoke @p0" },
  { id: "02", name: "Two products", products: [backpack, bikeLight], tags: "@p0" },
  { id: "03", name: "Four products", products: [backpack, boltShirt, onesie, redShirt], tags: "@p1" },
];

async function openOverview({ startSession, inventoryPage, cartPage, checkoutPage }, products) {
  await startSession();
  await inventoryPage.open();
  await inventoryPage.addToCart(...products);
  await inventoryPage.openCart();
  await cartPage.checkout();
  await checkoutPage.submitInfo();
}

test.describe("Checkout overview @checkout", () => {
  for (const { id, name, products, tags } of ORDERS) {
    const { total } = expectedTotals(products);
    test(`SD-TC-009-${id} | ${name}: items, tax and total are right (${total}) ${tags}`, async ({
      startSession,
      inventoryPage,
      cartPage,
      checkoutPage,
    }) => {
      await test.step("Step 1: Go to the overview", async () => {
        await openOverview({ startSession, inventoryPage, cartPage, checkoutPage }, products);
        await checkoutPage.assertOverviewOpen();
      });

      await test.step("Step 2: Verify the ordered products", async () => {
        await checkoutPage.assertOverviewItems(products);
      });

      await test.step("Step 3: Verify item total, 8% tax and total", async () => {
        await checkoutPage.assertTotals(products);
      });
    });
  }

  test("SD-TC-009-04 | Payment and shipping information are shown @p1", async ({
    startSession,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await test.step("Step 1: Go to the overview", async () => {
      await openOverview({ startSession, inventoryPage, cartPage, checkoutPage }, [bikeLight]);
    });

    await test.step("Step 2: Verify payment and shipping", async () => {
      await checkoutPage.validateHasText(checkoutPage.locators.paymentValue, "Payment", MESSAGES.payment);
      await checkoutPage.validateHasText(checkoutPage.locators.shippingValue, "Shipping", MESSAGES.shipping);
    });
  });

  test("SD-TC-009-05 | Cancel returns to the products and keeps the cart @p1", async ({
    startSession,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await test.step("Step 1: Go to the overview and cancel", async () => {
      await openOverview({ startSession, inventoryPage, cartPage, checkoutPage }, [bikeLight]);
      await checkoutPage.assertOverviewOpen();
      await checkoutPage.cancel();
    });

    await test.step("Step 2: Verify the product list and the cart counter", async () => {
      await inventoryPage.assertOpen();
      await inventoryPage.assertCartCount(1);
    });
  });
});
