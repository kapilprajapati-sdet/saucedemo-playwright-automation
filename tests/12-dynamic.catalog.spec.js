import { test } from "../common.js";
import { ALL_PRODUCTS } from "../fixtures/testData.js";

/** SD-TC-012 — Dynamic Catalog: content that appears or changes by itself */
test.describe("Dynamic Catalog @catalog", () => {
  test.beforeEach(async ({ startSession }) => {
    await startSession();
  });

  test("SD-TC-012-01 | All three pages open from the menu @p1", async ({ inventoryPage, menuPage, catalogPage }) => {
    await inventoryPage.open();
    for (const [name, link] of [
      ["lazyLoad", menuPage.header.lazyLoadLink],
      ["spinner", menuPage.header.spinnerLink],
      ["slider", menuPage.header.sliderLink],
    ]) {
      await test.step(`Open ${name} from the menu`, async () => {
        await menuPage.openMenu();
        await menuPage.toggleDynamicCatalog();
        await menuPage.click(link, `Dynamic Catalog → ${name}`);
        await catalogPage.assertOpen(name);
      });
    }
  });

  test("SD-TC-012-02 | Lazy Load adds products while scrolling @p1", async ({ catalogPage }) => {
    let before = 0;

    await test.step("Step 1: Open the page and count the loaded cards", async () => {
      await catalogPage.open("lazyLoad");
      await catalogPage.assertMoreCardsThan(5);
      before = await catalogPage.cardCount();
    });

    await test.step("Step 2: Scroll down and verify more cards are added", async () => {
      await catalogPage.scrollToEnd();
      await catalogPage.assertMoreCardsThan(before);
    });

    await test.step("Step 3: Verify the card that came into view has its content", async () => {
      await catalogPage.validateVisible(catalogPage.locators.lazyCardName(before - 1), `Card ${before} name`);
    });
  });

  test("SD-TC-012-03 | Spinner is replaced by the 6 products @p1", async ({ catalogPage }) => {
    const { spinner, spinnerGrid, cards } = catalogPage.locators;

    await test.step("Step 1: Open the page (it loads for 0.5 to 3 seconds)", async () => {
      await catalogPage.open("spinner");
    });

    await test.step("Step 2: Verify the products appear and the spinner is gone", async () => {
      await catalogPage.validateVisible(spinnerGrid, "Product grid");
      await catalogPage.validateCount(spinner, "Spinner", 0);
      await catalogPage.validateCount(cards, "Product cards", ALL_PRODUCTS.length);
    });
  });

  // The slider changes every 2 seconds. The browser clock is controlled here, so the
  // test decides when time passes and never races the slider.
  test("SD-TC-012-04 | Slider moves every 2 seconds and starts over after the last product @p1", async ({
    page,
    catalogPage,
  }) => {
    await test.step("Step 1: Open the slider with a paused clock", async () => {
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1_000);
      await catalogPage.open("slider");
      await catalogPage.assertSlide(0);
    });

    await test.step("Step 2: Let 2 seconds pass for each product", async () => {
      for (const index of [1, 2, 3, 4, 5, 0]) {
        await page.clock.runFor(2_000);
        await catalogPage.assertSlide(index);
      }
    });
  });

  test("SD-TC-012-05 | Slider dots open the matching product @p2", async ({ page, catalogPage }) => {
    await test.step("Step 1: Open the slider with a paused clock", async () => {
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1_000);
      await catalogPage.open("slider");
      await catalogPage.validateCount(catalogPage.locators.sliderDots, "Slider dots", ALL_PRODUCTS.length);
    });

    await test.step("Step 2: Click dots and verify the product", async () => {
      for (const index of [4, 1, 5]) {
        await catalogPage.click(catalogPage.locators.sliderDot(index), `dot ${index + 1}`);
        await catalogPage.assertSlide(index);
      }
    });
  });
});