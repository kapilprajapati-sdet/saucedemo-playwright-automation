import { test, expect, logInfo } from "../common.js";
import { ALL_PRODUCTS, SORT } from "../fixtures/testData.js";

/** SD-TC-005 — Product list */
const byName = [...ALL_PRODUCTS].sort((a, b) => a.name.localeCompare(b.name)).map((p) => p.name);
const priceOf = Object.fromEntries(ALL_PRODUCTS.map((p) => [p.name, p.price]));

test.describe("Product list @inventory", () => {
  test.beforeEach(async ({ startSession, inventoryPage }) => {
    await startSession();
    await inventoryPage.open();
  });

  test("SD-TC-005-01 | All 6 products show the right name, description and price @smoke @p0", async ({
    inventoryPage,
  }) => {
    await test.step("Step 1: Verify the page", async () => {
      await inventoryPage.assertOpen();
    });

    for (const [index, product] of ALL_PRODUCTS.entries()) {
      await test.step(`Step ${index + 2}: Verify ${product.name}`, async () => {
        await inventoryPage.assertProductCard(product);
      });
    }
  });

  test("SD-TC-005-02 | Every product has its own image and it loads @p1", async ({ inventoryPage }) => {
    await test.step("Step 1: Verify all images are loaded", async () => {
      await inventoryPage.assertImagesLoaded();
    });

    await test.step("Step 2: Verify no two products share an image", async () => {
      const sources = await inventoryPage.imageSources();
      expect(new Set(sources).size, "Different product images").toBe(ALL_PRODUCTS.length);
    });
  });

  test("SD-TC-005-03 | Products are sorted by name A to Z by default @p1", async ({ inventoryPage }) => {
    await test.step("Step 1: Verify the selected option and the order", async () => {
      await inventoryPage.assertActiveSort(SORT.nameAsc);
      await inventoryPage.assertNames(byName);
    });
  });

  test("SD-TC-005-04 | Sort by name Z to A @p0", async ({ inventoryPage }) => {
    await test.step("Step 1: Sort by name Z to A", async () => {
      await inventoryPage.sortBy(SORT.nameDesc);
    });

    await test.step("Step 2: Verify the order", async () => {
      await inventoryPage.assertActiveSort(SORT.nameDesc);
      await inventoryPage.assertNames([...byName].reverse());
    });
  });

  for (const { id, option, direction } of [
    { id: "05", option: SORT.priceAsc, direction: 1 },
    { id: "06", option: SORT.priceDesc, direction: -1 },
  ]) {
    test(`SD-TC-005-${id} | Sort by ${option.label} @p0`, async ({ inventoryPage }) => {
      await test.step(`Step 1: Sort by ${option.label}`, async () => {
        await inventoryPage.sortBy(option);
        await inventoryPage.assertActiveSort(option);
      });

      await test.step("Step 2: Verify the price order", async () => {
        const prices = await inventoryPage.prices();
        logInfo(`Prices: ${prices.join(", ")}`);
        expect(prices, "Price order").toEqual([...prices].sort((a, b) => direction * (a - b)));
        expect(prices).toHaveLength(ALL_PRODUCTS.length);
      });

      await test.step("Step 3: Verify every product kept its own price", async () => {
        const names = await inventoryPage.names();
        const prices = await inventoryPage.prices();
        expect(prices, "Price per product").toEqual(names.map((name) => priceOf[name]));
      });
    });
  }

  test("SD-TC-005-07 | Sorting keeps the products that are in the cart @p1", async ({ inventoryPage }) => {
    const [product, other] = ALL_PRODUCTS;

    await test.step("Step 1: Add a product, then change the sort order", async () => {
      await inventoryPage.addToCart(product);
      await inventoryPage.sortBy(SORT.priceDesc);
    });

    await test.step("Step 2: Verify only that product is still marked as in the cart", async () => {
      await inventoryPage.assertCartCount(1);
      await inventoryPage.assertInCart(product, true);
      await inventoryPage.assertInCart(other, false);
    });
  });
});
