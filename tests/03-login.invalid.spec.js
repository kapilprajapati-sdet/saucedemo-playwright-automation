import { test } from "../common.js";
import { MESSAGES, PASSWORD, USERS } from "../fixtures/testData.js";

/** SD-TC-003 — Rejected logins */
const REJECTED = [
  { id: "01", name: "Empty form", username: "", password: "", message: MESSAGES.usernameRequired, tags: "@p0" },
  { id: "02", name: "Missing username", username: "", password: PASSWORD, message: MESSAGES.usernameRequired, tags: "@p0" },
  { id: "03", name: "Missing password", username: USERS.standard, password: "", message: MESSAGES.passwordRequired, tags: "@p0" },
  { id: "04", name: "Wrong password", username: USERS.standard, password: "wrong_password", message: MESSAGES.noMatch, tags: "@smoke @p0" },
  { id: "05", name: "Unknown username", username: "unknown_user", password: PASSWORD, message: MESSAGES.noMatch, tags: "@p0" },
  { id: "06", name: "Locked out user", username: USERS.locked, password: PASSWORD, message: MESSAGES.lockedOut, tags: "@smoke @p0" },
  { id: "07", name: "Username in capitals", username: "STANDARD_USER", password: PASSWORD, message: MESSAGES.noMatch, tags: "@p1" },
  { id: "08", name: "Password in capitals", username: USERS.standard, password: "SECRET_SAUCE", message: MESSAGES.noMatch, tags: "@p1" },
  { id: "09", name: "Username with spaces around it", username: ` ${USERS.standard} `, password: PASSWORD, message: MESSAGES.noMatch, tags: "@p2" },
  { id: "10", name: "SQL injection text", username: "' OR '1'='1", password: "' OR '1'='1", message: MESSAGES.noMatch, tags: "@p1 @security" },
  { id: "11", name: "Script text", username: "<script>alert(1)</script>", password: PASSWORD, message: MESSAGES.noMatch, tags: "@p1 @security" },
];

test.describe("Invalid login @login", () => {
  for (const { id, name, username, password, message, tags } of REJECTED) {
    test(`SD-TC-003-${id} | ${name} is rejected ${tags}`, async ({ loginPage }) => {
      await test.step("Step 1: Open the site", async () => {
        await loginPage.open();
      });

      await test.step("Step 2: Submit the login form", async () => {
        await loginPage.login(username, password);
      });

      await test.step("Step 3: Verify the error and that the user stays on the login page", async () => {
        await loginPage.assertError(message);
      });
    });
  }

  test("SD-TC-003-12 | Error message can be dismissed @p1", async ({ loginPage }) => {
    await test.step("Step 1: Trigger an error", async () => {
      await loginPage.open();
      await loginPage.login("", "");
      await loginPage.assertError(MESSAGES.usernameRequired);
    });

    await test.step("Step 2: Close it and verify message and field icons are gone", async () => {
      await loginPage.dismissError();
      await loginPage.assertErrorDismissed();
    });
  });
});
