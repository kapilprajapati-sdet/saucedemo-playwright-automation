import { test } from "../common.js";
import { CUSTOMER, MESSAGES, PRODUCTS } from "../fixtures/testData.js";

/** SD-TC-008 — Checkout step one: your information */
const REQUIRED_FIELDS = [
  { id: "02", name: "Empty form", info: {}, message: MESSAGES.firstNameRequired },
  { id: "03", name: "Missing first name", info: { ...CUSTOMER, firstName: "" }, message: MESSAGES.firstNameRequired },
  { id: "04", name: "Missing last name", info: { ...CUSTOMER, lastName: "" }, message: MESSAGES.lastNameRequired },
  { id: "05", name: "Missing postal code", info: { ...CUSTOMER, postalCode: "" }, message: MESSAGES.postalCodeRequired },
];

const ACCEPTED_NAMES = [
  { id: "08", name: "Accents, apostrophe and hyphen", info: { firstName: "José-María", lastName: "O'Brien", postalCode: "SW1A 1AA" } },
  { id: "09", name: "Non-Latin letters", info: { firstName: "आरव", lastName: "山田", postalCode: "395007" } },
];

test.describe("Checkout information @checkout", () => {
  test.beforeEach(async ({ startSession, inventoryPage, cartPage }) => {
    await startSession();
    await inventoryPage.open();
    await inventoryPage.addToCart(PRODUCTS.backpack);
    await inventoryPage.openCart();
    await cartPage.checkout();
  });

  test("SD-TC-008-01 | Valid information opens the overview @smoke @p0", async ({ checkoutPage }) => {
    await test.step("Step 1: Verify the form opened", async () => {
      await checkoutPage.assertInfoOpen();
    });

    await test.step("Step 2: Fill the form and continue", async () => {
      await checkoutPage.submitInfo();
      await checkoutPage.assertOverviewOpen();
    });
  });

  for (const { id, name, info, message } of REQUIRED_FIELDS) {
    test(`SD-TC-008-${id} | ${name} is rejected @p0`, async ({ checkoutPage }) => {
      await test.step("Step 1: Submit the form", async () => {
        await checkoutPage.submitInfo(info);
      });

      await test.step("Step 2: Verify the error", async () => {
        await checkoutPage.assertInfoError(message);
      });
    });
  }

  test("SD-TC-008-06 | Error can be dismissed, and typed values stay @p1", async ({ checkoutPage }) => {
    const { firstName, error, fieldErrorIcons } = checkoutPage.locators;

    await test.step("Step 1: Submit with only the first name", async () => {
      await checkoutPage.submitInfo({ firstName: CUSTOMER.firstName });
      await checkoutPage.assertInfoError(MESSAGES.lastNameRequired);
    });

    await test.step("Step 2: Dismiss the error and verify the form", async () => {
      await checkoutPage.dismissError();
      await checkoutPage.validateHidden(error, "Error message");
      await checkoutPage.validateCount(fieldErrorIcons, "Field error icons", 0);
      await checkoutPage.validateValue(firstName, "First name", CUSTOMER.firstName);
    });
  });

  test("SD-TC-008-07 | Cancel returns to the cart and keeps the products @p1", async ({ checkoutPage, cartPage }) => {
    await test.step("Step 1: Cancel", async () => {
      await checkoutPage.cancel();
    });

    await test.step("Step 2: Verify the cart", async () => {
      await cartPage.assertOpen();
      await cartPage.assertItems([PRODUCTS.backpack]);
    });
  });

  for (const { id, name, info } of ACCEPTED_NAMES) {
    test(`SD-TC-008-${id} | ${name} are accepted in the names @p2`, async ({ checkoutPage }) => {
      await test.step("Step 1: Submit the form", async () => {
        await checkoutPage.submitInfo(info);
      });

      await test.step("Step 2: Verify the overview opened", async () => {
        await checkoutPage.assertOverviewOpen();
      });
    });
  }
});
