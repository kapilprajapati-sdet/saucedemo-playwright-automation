import { test, expect } from "../common.js";
import { PATHS, PROTECTED_PATHS, SESSION_COOKIE, USERS } from "../fixtures/testData.js";

/** SD-TC-004 — Pages behind the login */
test.describe("Access control @login @security", () => {
  PROTECTED_PATHS.forEach((path, index) => {
    const id = String(index + 1).padStart(2, "0");
    test(`SD-TC-004-${id} | ${path} cannot be opened without login @p0`, async ({ loginPage }) => {
      await test.step(`Step 1: Open ${path} without logging in`, async () => {
        await loginPage.navigate(path);
      });

      await test.step("Step 2: Verify the redirect to login with the right message", async () => {
        await loginPage.assertRedirectedToLogin(path);
      });
    });
  });

  test("SD-TC-004-11 | Browser Back does not reopen the shop after logout @p0", async ({
    page,
    context,
    startSession,
    inventoryPage,
    menuPage,
    loginPage,
  }) => {
    await test.step("Step 1: Open the products and log out", async () => {
      await startSession();
      await inventoryPage.open();
      await menuPage.logout();
      await loginPage.validateUrl(PATHS.login);
      const cookies = await context.cookies();
      expect(cookies.some((c) => c.name === SESSION_COOKIE), "Session cookie still present").toBe(false);
    });

    await test.step("Step 2: Press Back and verify the login page is shown", async () => {
      await page.goBack({ waitUntil: "commit" });
      await loginPage.assertRedirectedToLogin(PATHS.inventory);
    });
  });

  test("SD-TC-004-12 | Expired session sends the user back to login @p1", async ({
    page,
    context,
    startSession,
    inventoryPage,
    loginPage,
  }) => {
    await test.step("Step 1: Open the products, then let the session cookie expire", async () => {
      await startSession();
      await inventoryPage.open();
      await context.clearCookies({ name: SESSION_COOKIE });
    });

    await test.step("Step 2: Reload and verify the login page is shown", async () => {
      await page.reload({ waitUntil: "commit" });
      await loginPage.assertRedirectedToLogin(PATHS.inventory);
    });
  });

  test("SD-TC-004-13 | locked_out_user and unknown users are refused even with a session cookie @p1", async ({
    startSession,
    loginPage,
  }) => {
    for (const user of [USERS.locked, "unknown_user"]) {
      await test.step(`Set a session cookie for ${user} and open the products`, async () => {
        await startSession(user);
        await loginPage.navigate(PATHS.inventory);
        await loginPage.assertRedirectedToLogin(PATHS.inventory);
      });
    }
  });
});
