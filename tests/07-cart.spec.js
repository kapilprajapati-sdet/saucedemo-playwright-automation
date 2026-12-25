import { test } from "../common.js";
import { ALL_PRODUCTS, PATHS, PRODUCTS } from "../fixtures/testData.js";

/** SD-TC-007 — Cart */
const { backpack, bikeLight, onesie } = PRODUCTS;

test.describe("Cart @cart", () => {
  test.beforeEach(async ({ startSession, inventoryPage }) => {
    await startSession();
    await inventoryPage.open();
  });

  test("SD-TC-007-01 | Added product appears in the cart @smoke @p0", async ({ inventoryPage, cartPage }) => {
    await test.step("Step 1: Add one product", async () => {
      await inventoryPage.assertCartCount(0);
      await inventoryPage.addToCart(backpack);
      await inventoryPage.assertInCart(backpack, true);
      await inventoryPage.assertCartCount(1);
    });

    await test.step("Step 2: Open the cart and verify its content", async () => {
      await inventoryPage.openCart();
      await cartPage.assertOpen();
      await cartPage.assertItems([backpack]);
    });
  });

  test("SD-TC-007-02 | All 6 products can be added @p0", async ({ inventoryPage, cartPage }) => {
    await test.step("Step 1: Add every product, checking the counter each time", async () => {
      for (const [index, product] of ALL_PRODUCTS.entries()) {
        await inventoryPage.addToCart(product);
        await inventoryPage.assertCartCount(index + 1);
      }
    });

    await test.step("Step 2: Verify the cart lists them in the order they were added", async () => {
      await inventoryPage.openCart();
      await cartPage.assertItems(ALL_PRODUCTS);
    });
  });

  test("SD-TC-007-03 | Product can be removed from the product list @p0", async ({ inventoryPage, cartPage }) => {
    await test.step("Step 1: Add two products and remove one", async () => {
      await inventoryPage.addToCart(backpack, bikeLight);
      await inventoryPage.removeFromCart(backpack);
    });

    await test.step("Step 2: Verify button, counter and cart", async () => {
      await inventoryPage.assertInCart(backpack, false);
      await inventoryPage.assertCartCount(1);
      await inventoryPage.openCart();
      await cartPage.assertItems([bikeLight]);
    });
  });

  test("SD-TC-007-04 | Products can be removed inside the cart @p0", async ({ inventoryPage, cartPage }) => {
    await test.step("Step 1: Put three products in the cart", async () => {
      await inventoryPage.addToCart(backpack, bikeLight, onesie);
      await inventoryPage.openCart();
      await cartPage.assertItems([backpack, bikeLight, onesie]);
    });

    await test.step("Step 2: Remove the middle one", async () => {
      await cartPage.remove(bikeLight);
      await cartPage.assertItems([backpack, onesie]);
      await cartPage.assertCartCount(2);
    });

    await test.step("Step 3: Remove the rest and verify the cart is empty", async () => {
      await cartPage.remove(backpack);
      await cartPage.remove(onesie);
      await cartPage.assertItems([]);
      await cartPage.assertCartCount(0);
    });
  });

  test("SD-TC-007-05 | Continue Shopping returns to the products and keeps the cart @p1", async ({
    inventoryPage,
    cartPage,
  }) => {
    await test.step("Step 1: Add a product and open the cart", async () => {
      await inventoryPage.addToCart(onesie);
      await inventoryPage.openCart();
    });

    await test.step("Step 2: Continue shopping and verify the product is still added", async () => {
      await cartPage.continueShopping();
      await inventoryPage.assertOpen();
      await inventoryPage.assertInCart(onesie, true);
      await inventoryPage.assertCartCount(1);
    });
  });

  test("SD-TC-007-06 | Cart content survives a page reload @p1", async ({ page, inventoryPage, cartPage }) => {
    await test.step("Step 1: Add two products and open the cart", async () => {
      await inventoryPage.addToCart(backpack, onesie);
      await inventoryPage.openCart();
    });

    await test.step("Step 2: Reload and verify the cart", async () => {
      await page.reload({ waitUntil: "commit" });
      await cartPage.assertItems([backpack, onesie]);
      await cartPage.assertCartCount(2);
    });
  });

  test("SD-TC-007-07 | Empty cart shows no products and no counter @p2", async ({ inventoryPage, cartPage }) => {
    await test.step("Step 1: Open the empty cart", async () => {
      await inventoryPage.openCart();
    });

    await test.step("Step 2: Verify it is empty", async () => {
      await cartPage.assertOpen();
      await cartPage.assertItems([]);
      await cartPage.assertCartCount(0);
    });
  });

  test("SD-TC-007-08 | Product title in the cart opens its details @p2", async ({
    inventoryPage,
    cartPage,
    itemPage,
  }) => {
    await test.step("Step 1: Add a product and click its title in the cart", async () => {
      await inventoryPage.addToCart(backpack);
      await inventoryPage.openCart();
      await cartPage.validateUrl(PATHS.cart);
      await cartPage.click(cartPage.locators.titleLink(backpack.id), "product title in the cart");
    });

    await test.step("Step 2: Verify the details page, with the product marked as added", async () => {
      await itemPage.assertProduct(backpack);
      await itemPage.assertInCart(true);
    });
  });
});
