import { test, expect, logInfo } from "../common.js";
import { USERS } from "../fixtures/testData.js";

/** SD-TC-001 — Login page (before logging in) */
test.describe("Login page @login", () => {
  test("SD-TC-001-01 | Login page opens with an empty form @smoke @p0", async ({ page, loginPage }) => {
    await test.step("Step 1: Open the site", async () => {
      await loginPage.open();
    });

    await test.step("Step 2: Verify the page title and the empty form", async () => {
      await expect(page).toHaveTitle("Swag Labs");
      await loginPage.assertReady();
    });
  });

  test("SD-TC-001-02 | Accepted usernames and the password are listed @p1", async ({ loginPage }) => {
    await test.step("Step 1: Open the site", async () => {
      await loginPage.open();
    });

    await test.step("Step 2: Verify the login help lists every user and the password", async () => {
      await loginPage.assertCredentialsHelp();
    });
  });

  test("SD-TC-001-03 | Password is masked while typing @p1", async ({ loginPage }) => {
    await test.step("Step 1: Open the site and type a password", async () => {
      await loginPage.open();
      await loginPage.fill(loginPage.locators.password, "password", "any-text", { secret: true });
    });

    await test.step("Step 2: Verify the field type is password", async () => {
      await loginPage.validateAttribute(loginPage.locators.password, "Password field", "type", "password");
    });
  });

  test("SD-TC-001-04 | No JavaScript errors while the login page loads @p1", async ({ page, loginPage }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await test.step("Step 1: Open the site", async () => {
      await loginPage.open();
      await page.waitForLoadState("load");
    });

    await test.step("Step 2: Verify no uncaught JavaScript error was thrown", async () => {
      expect(errors, "Uncaught JavaScript errors").toEqual([]);
    });
  });

  test("SD-TC-001-05 | Login form works with the keyboard only @p2", async ({ page, loginPage, inventoryPage }) => {
    const { username, password } = loginPage.locators;

    await test.step("Step 1: Open the site and focus the username", async () => {
      await loginPage.open();
      await username.focus();
    });

    await test.step("Step 2: Type, move with Tab, submit with Enter", async () => {
      await page.keyboard.type(USERS.standard);
      await page.keyboard.press("Tab");
      await expect(password).toBeFocused();
      await page.keyboard.type("secret_sauce");
      await page.keyboard.press("Enter");
    });

    await test.step("Step 3: Verify the product page opened", async () => {
      await inventoryPage.assertOpen();
      logInfo("Keyboard login works");
    });
  });
});
