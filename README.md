# SauceDemo (Swag Labs) automation

Playwright tests for https://www.saucedemo.com: **118 test cases in 15 spec files**. It uses the same framework as the MrSID Viewer project: page objects, numbered steps, PASS / FAIL popups, sharded CI and two report emails.

The full list of cases is in [TEST_CASES.md](TEST_CASES.md).

## Setup

Needs Node.js 18 or newer.

```bash
npm ci
npm run install:browsers
```

## Run

| Command | What it does |
| --- | --- |
| `npm test` | All tests, visible browser, with step bar and popups |
| `npm run test:fast` | All tests, no visible browser, no popups (about 3 minutes) |
| `npm run test:smoke` | The most important cases |
| `npm run test:p0` / `test:p1` | By priority |
| `npm run test:login` / `test:cart` / `test:checkout` / `test:users` / `test:defects` | By area |
| `npx playwright test -g "SD-TC-007-02"` | One test case |
| `npm run test:report` | Open the last HTML report |

## Structure

```text
tests/*.spec.js        what is tested: numbered steps
pages/*.js             how: actions and checks (all extend BasePage)
locators/*.js          where: every selector
fixtures/testData.js   users, products, prices, messages
fixtures/saucedemo.js  browser per test, page objects, startSession(), video / screenshots
common.js              import test / expect from here; logs every step
utils/helper.js        logging, popups, status bar, warnings, diagnostics
reporter/              emails and CI summaries
```

To add a test, use the next free ID in the matching spec file, put new selectors in `locators/`, and update `TEST_CASES.md`.

`startSession("error_user")` logs in by setting the site's session cookie. The login form is tested in specs 01-03 and in the full purchase test; the other tests skip it to save time.

## Results

| Result | Meaning |
| --- | --- |
| PASSED | All checks passed |
| PASSED WITH WARNING | A known defect is still there. Screenshot and video are kept |
| FAILED | Something changed or broke. Screenshot, video and trace are kept |

### Known defects

Found with `standard_user`, checked in `14-known.defects.spec.js`. Use `STRICT_KNOWN_DEFECTS=true` to make them fail instead of warn, or `--grep-invert @known-defect` to leave them out.

| ID | Defect | Test |
| --- | --- | --- |
| KD-01 | Onesie + Fleece Jacket shows "Item total: $57.980000000000004" | SD-TC-014-01 |
| KD-02 | An order can be completed with an empty cart | SD-TC-014-02 |
| KD-03 | Reset App State empties the cart, but products still show "Remove" | SD-TC-014-03 |
| KD-04 | Checkout accepts names and postal codes made only of spaces | SD-TC-014-04 |
| KD-05 | "ITEM NOT FOUND" can be added to the cart; the order overview then crashes to a blank page | SD-TC-014-05 |
| KD-06 | After logout, the next user sees the previous user's cart | SD-TC-014-06 |
| KD-07 | Opening the overview URL directly skips the customer information | SD-TC-014-07 |

`problem_user`, `error_user`, `visual_user` and `performance_glitch_user` are broken on purpose by Sauce Labs. Spec 13 passes when it detects those built-in bugs.

## Settings

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Default | Use |
| --- | --- | --- |
| `BASE_URL` | https://www.saucedemo.com | Site under test |
| `HEADLESS` | `false` | `true` hides the browser |
| `VISUAL_STEP_DELAY_MS` | `500` | Highlight time before each action (at most 400 ms is used) |
| `VALIDATION_POPUPS` | `true` | `false` turns the popups off |
| `STRICT_KNOWN_DEFECTS` | `false` | `true` makes known defects fail |
| `ENABLE_EMAIL_REPORTER` | `false` | Send emails after a local run |
| `EMAIL_DRY_RUN` | `false` | Write the emails to `test-results/email-preview` instead |

## CI

`.github/workflows/playwright.yml` runs 4 shards, merges the reports, then sends the emails. It starts manually (Actions → Run workflow); the schedule, push and pull request triggers are commented out at the top of the file. If you add or remove tests, update `MIN_EXPECTED_TESTS`.

Add these repository secrets for the emails: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `DAILY_REPORT_EMAILS`, `FAILURE_ALERT_EMAILS` (optional: `SMTP_SECURE`, `SMTP_FROM`).

- **Daily email**: totals only.
- **Test case emails**: one per failed or warning test case, with its logs, screenshot and video.

"Delete old runs" is off by default. When switched on, it deletes every earlier completed run of this workflow.
