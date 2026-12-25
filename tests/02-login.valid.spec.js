import { test, expect, logInfo } from "../common.js";
import { PATHS, SESSION_COOKIE, SESSION_MINUTES, USERS } from "../fixtures/testData.js";

/** SD-TC-002 — Valid login. locked_out_user is covered in 03, user-specific bugs in 13. */
const LOGIN_USERS = [
  { id: "01", user: USERS.standard, tags: "@smoke @p0" },
  { id: "02", user: USERS.problem, tags: "@p1" },
  { id: "03", user: USERS.performance, tags: "@p1" },
  { id: "04", user: USERS.error, tags: "@p1" },
  { id: "05", user: USERS.visual, tags: "@p1" },
];

test.describe("Valid login @login", () => {
  for (const { id, user, tags } of LOGIN_USERS) {
    test(`SD-TC-002-${id} | ${user} can log in ${tags}`, async ({ loginPage, inventoryPage }) => {
      await test.step("Step 1: Open the site", async () => {
        await loginPage.open();
      });

      await test.step(`Step 2: Log in as ${user}`, async () => {
        await loginPage.login(user);
      });

      await test.step("Step 3: Verify the product page opened with 6 products", async () => {
        await inventoryPage.assertOpen();
      });
    });
  }

  test("SD-TC-002-06 | Enter key submits the login form @p1", async ({ loginPage, inventoryPage }) => {
    await test.step("Step 1: Fill the form and press Enter", async () => {
      await loginPage.open();
      await loginPage.login(USERS.standard, undefined, { pressEnter: true });
    });

    await test.step("Step 2: Verify the product page opened", async () => {
      await inventoryPage.assertOpen();
    });
  });

  test("SD-TC-002-07 | Login survives a page reload @p1", async ({ page, loginPage, inventoryPage }) => {
    await test.step("Step 1: Log in", async () => {
      await loginPage.open();
      await loginPage.login(USERS.standard);
      await inventoryPage.assertOpen();
    });

    await test.step("Step 2: Reload and verify the user is still logged in", async () => {
      await page.reload({ waitUntil: "commit" });
      await inventoryPage.assertOpen();
    });
  });

  test("SD-TC-002-08 | Session cookie holds the username and expires after 10 minutes @p2", async ({
    context,
    loginPage,
    inventoryPage,
  }) => {
    await test.step("Step 1: Log in", async () => {
      await loginPage.open();
      await loginPage.login(USERS.standard);
      await inventoryPage.assertOpen();
    });

    await test.step("Step 2: Verify the session cookie", async () => {
      const cookie = (await context.cookies()).find((c) => c.name === SESSION_COOKIE);
      expect(cookie?.value, "Session cookie value").toBe(USERS.standard);
      const minutes = (cookie.expires - Date.now() / 1000) / 60;
      logInfo(`Session expires in ${minutes.toFixed(1)} minutes`);
      expect(minutes, "Session lifetime in minutes").toBeGreaterThan(SESSION_MINUTES - 2);
      expect(minutes, "Session lifetime in minutes").toBeLessThanOrEqual(SESSION_MINUTES);
    });
  });

  test("SD-TC-002-09 | Login works after a failed attempt @p1", async ({ loginPage, inventoryPage }) => {
    await test.step("Step 1: Log in with a wrong password", async () => {
      await loginPage.open();
      await loginPage.login(USERS.standard, "wrong_password");
      await loginPage.validateVisible(loginPage.locators.error, "Error message");
    });

    await test.step("Step 2: Correct the password and log in", async () => {
      await loginPage.login(USERS.standard);
      await inventoryPage.validateUrl(PATHS.inventory);
      await inventoryPage.assertOpen();
    });
  });
});
