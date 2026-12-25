import { test, expect, logInfo } from "../common.js";
import { PRODUCTS } from "../fixtures/testData.js";

/** SD-TC-015 — Layout on common screen sizes */
const SCREENS = [
  { id: "01", name: "Desktop", width: 1920, height: 1080 },
  { id: "02", name: "Laptop", width: 1366, height: 768 },
  { id: "03", name: "Tablet", width: 768, height: 1024 },
  { id: "04", name: "Phone", width: 390, height: 844 },
];

// Always without a visible window: 1920×1080 does not fit on most laptop screens.
// Screenshots and video of failures are still kept.
test.use({ headless: true, viewport: { width: 1366, height: 768 }, launchOptions: { args: [] } });

test.describe("Screen sizes @responsive", () => {
  for (const { id, name, width, height } of SCREENS) {
    test(`SD-TC-015-${id} | ${name} ${width}×${height}: shopping works, nothing is cut off @p2`, async ({
      page,
      startSession,
      inventoryPage,
      cartPage,
    }) => {
      const overflow = () =>
        page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

      await test.step("Step 1: Open the products on this screen size", async () => {
        await page.setViewportSize({ width, height });
        await startSession();
        await inventoryPage.open();
        await inventoryPage.assertOpen();
        expect(await overflow(), "Horizontal scrolling in px").toBeLessThanOrEqual(1);
      });

      await test.step("Step 2: Add a product and open the cart", async () => {
        await inventoryPage.addToCart(PRODUCTS.backpack);
        await inventoryPage.openCart();
        await cartPage.assertItems([PRODUCTS.backpack]);
        expect(await overflow(), "Horizontal scrolling in px").toBeLessThanOrEqual(1);
      });

      await test.step("Step 3: Verify Checkout is inside the screen", async () => {
        const box = await cartPage.locators.checkoutBtn.boundingBox();
        logInfo(`Checkout button: ${JSON.stringify(box)}`);
        expect(box.x, "Left edge").toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, "Right edge").toBeLessThanOrEqual(width);
      });
    });
  }
});