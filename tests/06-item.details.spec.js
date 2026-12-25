import { test } from "../common.js";
import { ALL_PRODUCTS, MESSAGES, PRODUCTS } from "../fixtures/testData.js";

/** SD-TC-006 — Product details */
test.describe("Product details @inventory", () => {
  test.beforeEach(async ({ startSession }) => {
    await startSession();
  });

  ALL_PRODUCTS.forEach((product, index) => {
    const id = String(index + 1).padStart(2, "0");
    test(`SD-TC-006-${id} | ${product.name}: details match the list ${index ? "@p1" : "@smoke @p0"}`, async ({
      inventoryPage,
      itemPage,
    }) => {
      await test.step("Step 1: Open the product from its title", async () => {
        await inventoryPage.open();
        await inventoryPage.openByTitle(product);
      });

      await test.step("Step 2: Verify name, description, price and image", async () => {
        await itemPage.assertProduct(product);
      });
    });
  });

  test("SD-TC-006-07 | Clicking the product image opens its details @p1", async ({ inventoryPage, itemPage }) => {
    await test.step("Step 1: Click the image", async () => {
      await inventoryPage.open();
      await inventoryPage.openByImage(PRODUCTS.backpack);
    });

    await test.step("Step 2: Verify the details page", async () => {
      await itemPage.assertProduct(PRODUCTS.backpack);
    });
  });

  test("SD-TC-006-08 | Add and remove on the details page updates the cart @p0 @cart", async ({
    inventoryPage,
    itemPage,
  }) => {
    const product = PRODUCTS.onesie;

    await test.step("Step 1: Add the product", async () => {
      await itemPage.open(product.id);
      await itemPage.assertInCart(false);
      await itemPage.addToCart();
      await itemPage.assertInCart(true);
      await itemPage.assertCartCount(1);
    });

    await test.step("Step 2: Go back and verify the list shows it as added", async () => {
      await itemPage.backToProducts();
      await inventoryPage.assertOpen();
      await inventoryPage.assertInCart(product, true);
    });

    await test.step("Step 3: Remove it on the details page", async () => {
      await inventoryPage.openByTitle(product);
      await itemPage.removeFromCart();
      await itemPage.assertInCart(false);
      await itemPage.assertCartCount(0);
    });
  });

  test("SD-TC-006-09 | Unknown product id shows ITEM NOT FOUND @p2", async ({ itemPage }) => {
    for (const id of ["99", "-1", "abc"]) {
      await test.step(`Open product id "${id}"`, async () => {
        await itemPage.open(id);
        await itemPage.validateHasText(itemPage.locators.itemName, "Product name", MESSAGES.itemNotFound);
      });
    }
  });
});
