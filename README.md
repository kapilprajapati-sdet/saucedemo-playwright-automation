<div align="center">

# 🛒 SauceDemo Automation Suite

**End-to-end tests for [www.saucedemo.com](https://www.saucedemo.com) (Swag Labs)**<br/>
*Login · Products · Cart · Checkout · PDF receipt · Special users · Known defects*

![Playwright](https://img.shields.io/badge/Playwright-1.63.0-2EAD33?style=for-the-badge&logo=playwright&logoColor=white&labelColor=0B1E36)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?style=for-the-badge&logo=javascript&labelColor=0B1E36)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-5FA04E?style=for-the-badge&logo=nodedotjs&labelColor=0B1E36)

![Tests](https://img.shields.io/badge/Tests-118-7c3aed?style=for-the-badge&labelColor=0B1E36)
![Spec files](https://img.shields.io/badge/Spec%20files-15-2563EB?style=for-the-badge&labelColor=0B1E36)
![CI](https://img.shields.io/badge/CI-4%20shards-2088FF?style=for-the-badge&logo=githubactions&logoColor=white&labelColor=0B1E36)
![Reports](https://img.shields.io/badge/Reports-Daily%20%2B%20QA%20email-EA4335?style=for-the-badge&logo=gmail&logoColor=white&labelColor=0B1E36)

</div>

---

## ⚡ Quick start

```bash
npm ci                      # install the packages
npm run install:browsers    # install Chromium
npm test                    # run everything in a visible, maximized window
```

> [!TIP]
> Want a fast result without watching the browser? `npm run test:fast` takes about 3 minutes.

## 📑 Contents

| Understand | Use | Maintain |
| --- | --- | --- |
| [1. What is tested](#1-what-is-tested) | [8. Run the tests](#8-run-the-tests) | [12. CI/CD pipeline](#12-cicd-pipeline) |
| [2. Architecture](#2-architecture) | [9. What you see during a run](#9-what-you-see-during-a-run) | [13. Add a new test](#13-add-a-new-test) |
| [3. Project structure](#3-project-structure) | [10. Results and reports](#10-results-and-reports) | [14. Troubleshooting](#14-troubleshooting) |
| [4. How one test runs](#4-how-one-test-runs) | [11. Settings](#11-settings) | [15. Quality gates](#15-quality-gates) |
| [5. Test cases](#5-test-cases) | | [16. Ideas for later](#16-ideas-for-later) |
| [6. Test users](#6-test-users) · [7. Known defects](#7-known-defects) | | |

---

## 1. What is tested

The complete path of a customer, plus everything that can go wrong on the way:

```mermaid
flowchart LR
  L[Login]:::act --> P[Products]:::act --> D[Details]:::act --> C[Cart]:::act
  C --> I[Your information]:::act --> O[Overview]:::act --> F[Order complete]:::ok --> R[PDF receipt]:::ok
  P --> C
  L -.-> A[Access control]
  P -.-> M[Menu · footer]
  P -.-> Y[Dynamic Catalog]
  C -.-> S[4 screen sizes]
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

| Spec | Area | Tests |
| :-: | --- | :-: |
| 01 | Login page | 5 |
| 02 | Valid login | 9 |
| 03 | Invalid login | 12 |
| 04 | Access control | 12 |
| 05 | Product list | 7 |
| 06 | Product details | 9 |
| 07 | Cart | 8 |
| 08 | Checkout: your information | 9 |
| 09 | Checkout: overview | 5 |
| 10 | Checkout: complete | 5 |
| 11 | Menu and footer | 7 |
| 12 | Dynamic Catalog | 5 |
| 13 | Special users | 14 |
| 14 | Known defects | 7 |
| 15 | Screen sizes | 4 |
| | **Total** | **118** |

**By priority:** 38 × P0 (must work) · 60 × P1 (important) · 20 × P2 (nice to have) · 11 of them are smoke tests

## 2. Architecture

Each layer has one job, so a change on the site is usually fixed in one file.

```mermaid
flowchart TB
  T["tests/*.spec.js<br/><b>WHAT</b> is tested"]:::act --> C["common.js<br/>test, expect, step logging"]
  T --> P["pages/*.js<br/><b>HOW</b> it is done"]:::act
  T --> D["fixtures/testData.js<br/>users, products, messages"]
  C --> F["fixtures/saucedemo.js<br/>browser, session, video"]
  F --> P
  P --> B[pages/BasePage.js]
  P --> L["locators/*.js<br/><b>WHERE</b> elements are"]:::act
  B --> H["utils/helper.js<br/>logs, step bar, popups, warnings"]
  F --> H
  H --> G[(diagnostics/)]
  G --> E["reporter/*.cjs<br/>emails, CI summaries"]:::ok
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

<details>
<summary>Page objects in detail</summary>

```mermaid
classDiagram
  BasePage <|-- LoginPage
  BasePage <|-- HeaderPage
  HeaderPage <|-- InventoryPage
  HeaderPage <|-- ItemPage
  HeaderPage <|-- CartPage
  HeaderPage <|-- CheckoutPage
  HeaderPage <|-- MenuPage
  HeaderPage <|-- CatalogPage
  class BasePage {
    click()
    fill()
    navigate()
    validateHasText()
    validateUrl()
  }
  class HeaderPage {
    openCart()
    assertTitle()
    assertCartCount()
  }
  class LoginPage {
    login()
    assertError()
  }
  class InventoryPage {
    addToCart()
    sortBy()
    assertProductCard()
  }
  class ItemPage {
    addToCart()
    assertProduct()
  }
  class CartPage {
    remove()
    checkout()
    assertItems()
  }
  class CheckoutPage {
    submitInfo()
    assertTotals()
    downloadPdf()
  }
  class MenuPage {
    openMenu()
    logout()
    resetAppState()
  }
  class CatalogPage {
    scrollToEnd()
    assertSlide()
  }
```

</details>

**Technology:** Playwright Test 1.63.0 · JavaScript (ES modules) · Chromium · GitHub Actions · Nodemailer

## 3. Project structure

```text
saucedemo/
├── tests/                      # 15 spec files, SD-TC-001 to SD-TC-015
├── pages/                      # page objects
│   ├── BasePage.js             #   shared actions and checks
│   ├── HeaderPage.js           #   title and cart, on every page after login
│   └── Login · Inventory · Item · Cart · Checkout · Menu · Catalog
├── locators/                   # every selector of the site
│   ├── Login · Header · Product · Checkout · Catalog
│   └── OverlayLocators.js      #   step bar and warning banner of the automation
├── fixtures/
│   ├── saucedemo.js            # browser per test, page objects, startSession(), video
│   ├── testData.js             # users, products, prices, messages, expected totals
│   └── globalSetup.js          # clears old diagnostics before a local run
├── utils/helper.js             # logging, step bar, popups, warnings, monitoring
├── reporter/
│   ├── email-reporter.cjs      # sends the daily summary and the Detailed Report
│   ├── failure-report.cjs      # builds the Detailed Report
│   ├── shard-metrics.cjs       # result of one CI shard
│   ├── matrix-summary.cjs      # result of all shards
│   └── diag-errors-summary.cjs # browser errors and warnings
├── assets/logo.png             # logo in the emails
├── .github/workflows/playwright.yml
├── common.js                   # every spec imports test / expect from here
├── playwright.config.js
├── .env.example                # copy to .env
└── TEST_CASES.md               # plain list of all test cases
```

## 4. How one test runs

```mermaid
sequenceDiagram
  autonumber
  participant S as Spec
  participant F as Fixture
  participant B as Browser
  participant W as saucedemo.com
  participant R as Reporter
  F->>B: New clean browser context, video on
  S->>F: startSession("standard_user")
  F->>B: Set the session cookie
  loop every step
    S->>B: Show test case and step in the bar
    S->>W: Click, type, open
    W-->>S: Check the result, popup PASS or FAIL
  end
  alt Failed or warning
    F->>R: Logs, screenshot, video (failed: also trace)
  else Passed
    F->>R: Logs only
  end
```

> [!NOTE]
> `startSession()` logs in by setting the site's own session cookie. It is faster, and a problem on the login page does not break the cart tests. The real login form is tested in specs 01-03 and in the full purchase test.

## 5. Test cases

**How to read an ID:** `SD-TC-007-02` is test **02** in spec file **07** (`07-cart.spec.js`).

**Colours:** 🟦 action · 🟩 passed · 🟨 passed with warning · 🟥 failed

### 01 · Login page

`tests/01-login.page.spec.js` · **5 tests** · The login page is complete and usable before anyone logs in.

```mermaid
flowchart LR
  A[Open the site]:::act --> B{Form empty,<br/>help text shown?}
  B -->|Yes| C{Password masked,<br/>no JavaScript errors?}
  C -->|Yes| D{Keyboard-only<br/>login works?}
  D -->|Yes| P[PASSED]:::ok
  B -->|No| X[FAILED]:::bad
  C -->|No| X
  D -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** The form starts empty, all 6 usernames and the password are listed, the password is hidden while typing, and Tab + Enter are enough to log in.

<details>
<summary>Show the 5 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-001-01` | Login page opens with an empty form | P0 | ✅ |
| `SD-TC-001-02` | Accepted usernames and the password are listed | P1 |  |
| `SD-TC-001-03` | Password is masked while typing | P1 |  |
| `SD-TC-001-04` | No JavaScript errors while the login page loads | P1 |  |
| `SD-TC-001-05` | Login form works with the keyboard only | P2 |  |

</details>

### 02 · Valid login

`tests/02-login.valid.spec.js` · **9 tests** · Every user that is allowed to log in reaches the products.

```mermaid
flowchart LR
  A[Open the site]:::act --> B[Enter username<br/>and password]:::act --> C{Products page<br/>with 6 products?}
  C -->|Yes| P[PASSED]:::ok
  C -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** URL is `/inventory.html`, the title is "Products" and 6 products are shown. The login survives a reload, and the session cookie lasts 10 minutes.

<details>
<summary>Show the 9 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-002-01` | standard_user can log in | P0 | ✅ |
| `SD-TC-002-02` | problem_user can log in | P1 |  |
| `SD-TC-002-03` | performance_glitch_user can log in | P1 |  |
| `SD-TC-002-04` | error_user can log in | P1 |  |
| `SD-TC-002-05` | visual_user can log in | P1 |  |
| `SD-TC-002-06` | Enter key submits the login form | P1 |  |
| `SD-TC-002-07` | Login survives a page reload | P1 |  |
| `SD-TC-002-08` | Session cookie holds the username and expires after 10 minutes | P2 |  |
| `SD-TC-002-09` | Login works after a failed attempt | P1 |  |

</details>

### 03 · Invalid login

`tests/03-login.invalid.spec.js` · **12 tests** · Wrong or missing login data is refused with the right message.

```mermaid
flowchart LR
  A[Submit wrong<br/>or missing data]:::act --> B{Expected error<br/>message shown?}
  B -->|Yes| C{Still on the<br/>login page?}
  C -->|Yes| P[PASSED]:::ok
  B -->|No| X[FAILED]:::bad
  C -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** Exact error text, a red icon on both fields, and no redirect. Includes capitals, extra spaces, SQL and script text.

<details>
<summary>Show the 12 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-003-01` | Empty form is rejected | P0 |  |
| `SD-TC-003-02` | Missing username is rejected | P0 |  |
| `SD-TC-003-03` | Missing password is rejected | P0 |  |
| `SD-TC-003-04` | Wrong password is rejected | P0 | ✅ |
| `SD-TC-003-05` | Unknown username is rejected | P0 |  |
| `SD-TC-003-06` | Locked out user is rejected | P0 | ✅ |
| `SD-TC-003-07` | Username in capitals is rejected | P1 |  |
| `SD-TC-003-08` | Password in capitals is rejected | P1 |  |
| `SD-TC-003-09` | Username with spaces around it is rejected | P2 |  |
| `SD-TC-003-10` | SQL injection text is rejected | P1 |  |
| `SD-TC-003-11` | Script text is rejected | P1 |  |
| `SD-TC-003-12` | Error message can be dismissed | P1 |  |

</details>

### 04 · Access control

`tests/04-access.control.spec.js` · **12 tests** · No page behind the login can be opened without a valid session.

```mermaid
flowchart LR
  A[Open a protected<br/>page directly]:::act --> B{Valid session<br/>cookie?}
  B -->|No| C{Back at login with<br/>the right message?}
  C -->|Yes| P[PASSED]:::ok
  C -->|No| X[FAILED]:::bad
  B -->|Yes| D[Page opens<br/>covered by other specs]
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** All 9 protected pages, the browser Back button after logout, an expired session, and session cookies for users that may not log in.

<details>
<summary>Show the 12 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-004-01` | /inventory.html cannot be opened without login | P0 |  |
| `SD-TC-004-02` | /inventory-item.html cannot be opened without login | P0 |  |
| `SD-TC-004-03` | /cart.html cannot be opened without login | P0 |  |
| `SD-TC-004-04` | /checkout-step-one.html cannot be opened without login | P0 |  |
| `SD-TC-004-05` | /checkout-step-two.html cannot be opened without login | P0 |  |
| `SD-TC-004-06` | /checkout-complete.html cannot be opened without login | P0 |  |
| `SD-TC-004-07` | /dynamic-catalog-lazy-load.html cannot be opened without login | P0 |  |
| `SD-TC-004-08` | /dynamic-catalog-spinner.html cannot be opened without login | P0 |  |
| `SD-TC-004-09` | /dynamic-catalog-slider.html cannot be opened without login | P0 |  |
| `SD-TC-004-11` | Browser Back does not reopen the shop after logout | P0 |  |
| `SD-TC-004-12` | Expired session sends the user back to login | P1 |  |
| `SD-TC-004-13` | locked_out_user and unknown users are refused even with a session cookie | P1 |  |

</details>

### 05 · Product list

`tests/05-inventory.spec.js` · **7 tests** · Products are shown correctly and can be sorted.

```mermaid
flowchart LR
  A[Open products]:::act --> B[Check name, text,<br/>price, image]:::act --> C[Sort: A-Z, Z-A,<br/>low-high, high-low]:::act --> D{Right order, and each<br/>price still on its product?}
  D -->|Yes| P[PASSED]:::ok
  D -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** 6 products with the exact texts and prices, 6 different images that really load, and all 4 sort options.

<details>
<summary>Show the 7 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-005-01` | All 6 products show the right name, description and price | P0 | ✅ |
| `SD-TC-005-02` | Every product has its own image and it loads | P1 |  |
| `SD-TC-005-03` | Products are sorted by name A to Z by default | P1 |  |
| `SD-TC-005-04` | Sort by name Z to A | P0 |  |
| `SD-TC-005-05` | Sort by Price (low to high) | P0 |  |
| `SD-TC-005-06` | Sort by Price (high to low) | P0 |  |
| `SD-TC-005-07` | Sorting keeps the products that are in the cart | P1 |  |

</details>

### 06 · Product details

`tests/06-item.details.spec.js` · **9 tests** · The details page matches the product that was clicked.

```mermaid
flowchart LR
  A[Click title<br/>or image]:::act --> B{Same name, text,<br/>price and image?}
  B -->|Yes| C[Add / remove]:::act --> D{List and cart<br/>counter follow?}
  D -->|Yes| P[PASSED]:::ok
  B -->|No| X[FAILED]:::bad
  D -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** Every product, opened by title and by image. Unknown product ids show "ITEM NOT FOUND".

<details>
<summary>Show the 9 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-006-01` | Sauce Labs Bike Light: details match the list | P0 | ✅ |
| `SD-TC-006-02` | Sauce Labs Bolt T-Shirt: details match the list | P1 |  |
| `SD-TC-006-03` | Sauce Labs Onesie: details match the list | P1 |  |
| `SD-TC-006-04` | Test.allTheThings() T-Shirt (Red): details match the list | P1 |  |
| `SD-TC-006-05` | Sauce Labs Backpack: details match the list | P1 |  |
| `SD-TC-006-06` | Sauce Labs Fleece Jacket: details match the list | P1 |  |
| `SD-TC-006-07` | Clicking the product image opens its details | P1 |  |
| `SD-TC-006-08` | Add and remove on the details page updates the cart | P0 |  |
| `SD-TC-006-09` | Unknown product id shows ITEM NOT FOUND | P2 |  |

</details>

### 07 · Cart

`tests/07-cart.spec.js` · **8 tests** · The cart always holds exactly what the user added.

```mermaid
flowchart LR
  A[Add products]:::act --> B[Open cart]:::act --> C[Remove, reload or<br/>continue shopping]:::act --> D{Right products, prices<br/>and counter?}
  D -->|Yes| P[PASSED]:::ok
  D -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** Products, order, quantity 1, prices and the red counter. The counter disappears when the cart is empty.

<details>
<summary>Show the 8 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-007-01` | Added product appears in the cart | P0 | ✅ |
| `SD-TC-007-02` | All 6 products can be added | P0 |  |
| `SD-TC-007-03` | Product can be removed from the product list | P0 |  |
| `SD-TC-007-04` | Products can be removed inside the cart | P0 |  |
| `SD-TC-007-05` | Continue Shopping returns to the products and keeps the cart | P1 |  |
| `SD-TC-007-06` | Cart content survives a page reload | P1 |  |
| `SD-TC-007-07` | Empty cart shows no products and no counter | P2 |  |
| `SD-TC-007-08` | Product title in the cart opens its details | P2 |  |

</details>

### 08 · Checkout: your information

`tests/08-checkout.information.spec.js` · **9 tests** · The customer form accepts good data and explains what is missing.

```mermaid
flowchart LR
  A[Cart → Checkout]:::act --> B[Fill the form]:::act --> C{All 3 fields<br/>filled?}
  C -->|Yes| D{Overview opens?}
  C -->|No| E{Right<br/>error message?}
  D -->|Yes| P[PASSED]:::ok
  E -->|Yes| P
  D -->|No| X[FAILED]:::bad
  E -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** First name, last name and postal code are required. Accents, apostrophes and non-Latin names are accepted.

<details>
<summary>Show the 9 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-008-01` | Valid information opens the overview | P0 | ✅ |
| `SD-TC-008-02` | Empty form is rejected | P0 |  |
| `SD-TC-008-03` | Missing first name is rejected | P0 |  |
| `SD-TC-008-04` | Missing last name is rejected | P0 |  |
| `SD-TC-008-05` | Missing postal code is rejected | P0 |  |
| `SD-TC-008-06` | Error can be dismissed, and typed values stay | P1 |  |
| `SD-TC-008-07` | Cancel returns to the cart and keeps the products | P1 |  |
| `SD-TC-008-08` | Accents, apostrophe and hyphen are accepted in the names | P2 |  |
| `SD-TC-008-09` | Non-Latin letters are accepted in the names | P2 |  |

</details>

### 09 · Checkout: overview

`tests/09-checkout.overview.spec.js` · **5 tests** · The money is right.

```mermaid
flowchart LR
  A[Overview]:::act --> B[Expected totals<br/>calculated in cents]:::act --> C{Item total, 8% tax<br/>and total match?}
  C -->|Yes| P[PASSED]:::ok
  C -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** The test calculates the totals itself, so a wrong total on the site is found. Also checks payment, shipping and Cancel.

<details>
<summary>Show the 5 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-009-01` | One product: items, tax and total are right ($10.79) | P0 | ✅ |
| `SD-TC-009-02` | Two products: items, tax and total are right ($43.18) | P0 |  |
| `SD-TC-009-03` | Four products: items, tax and total are right ($75.56) | P1 |  |
| `SD-TC-009-04` | Payment and shipping information are shown | P1 |  |
| `SD-TC-009-05` | Cancel returns to the products and keeps the cart | P1 |  |

</details>

### 10 · Checkout: complete

`tests/10-checkout.complete.spec.js` · **5 tests** · An order can be placed from start to end.

```mermaid
flowchart LR
  A[Login]:::act --> B[Add to cart]:::act --> C[Information]:::act --> D[Overview]:::act --> E[Finish]:::act --> F{Confirmation shown,<br/>cart empty?}
  F -->|Yes| G{PDF receipt<br/>downloads?}
  G -->|Yes| P[PASSED]:::ok
  F -->|No| X[FAILED]:::bad
  G -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** `SD-TC-010-01` is the full purchase through the real login form. The PDF is checked for its name and for being a complete PDF file.

<details>
<summary>Show the 5 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-010-01` | Full purchase: login → cart → checkout → confirmation | P0 | ✅ |
| `SD-TC-010-02` | Cart is empty after the order | P0 |  |
| `SD-TC-010-03` | Back Home opens the products, ready for a new order | P1 |  |
| `SD-TC-010-04` | Order receipt downloads as a PDF | P1 |  |
| `SD-TC-010-05` | No PDF is offered when there is no order | P2 |  |

</details>

### 11 · Menu and footer

`tests/11-menu.footer.spec.js` · **7 tests** · The menu entries and footer links do what they say.

```mermaid
flowchart LR
  A[Wait until the<br/>menu is ready]:::act --> B[Open menu]:::act --> C[Use an entry]:::act --> D{Right page<br/>or result?}
  D -->|Yes| P[PASSED]:::ok
  D -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** All Items, Dynamic Catalog, About, Logout, Reset App State, the copyright year, and social links that open in a new tab.

<details>
<summary>Show the 7 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-011-01` | Menu opens, shows its entries and closes | P1 |  |
| `SD-TC-011-02` | All Items returns to the products | P1 |  |
| `SD-TC-011-03` | About links to saucelabs.com | P2 |  |
| `SD-TC-011-04` | Logout returns to an empty login form | P0 | ✅ |
| `SD-TC-011-05` | Reset App State empties the cart | P1 |  |
| `SD-TC-011-06` | Dynamic Catalog opens and closes its submenu | P2 |  |
| `SD-TC-011-07` | Footer shows the copyright and safe social links | P2 |  |

</details>

### 12 · Dynamic Catalog

`tests/12-dynamic.catalog.spec.js` · **5 tests** · Content that loads or changes by itself is handled without fixed waits.

```mermaid
flowchart LR
  A[Lazy Load]:::act --> A1{More cards<br/>after scrolling?}
  B[Spinner]:::act --> B1{Replaced by<br/>6 products?}
  C[Slider with a<br/>controlled clock]:::act --> C1{Next product<br/>every 2 seconds?}
  A1 -->|Yes| P[PASSED]:::ok
  B1 -->|Yes| P
  C1 -->|Yes| P
  A1 -->|No| X[FAILED]:::bad
  B1 -->|No| X
  C1 -->|No| X
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** The slider test controls the browser clock, so it never races against the 2-second timer.

<details>
<summary>Show the 5 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-012-01` | All three pages open from the menu | P1 |  |
| `SD-TC-012-02` | Lazy Load adds products while scrolling | P1 |  |
| `SD-TC-012-03` | Spinner is replaced by the 6 products | P1 |  |
| `SD-TC-012-04` | Slider moves every 2 seconds and starts over after the last product | P1 |  |
| `SD-TC-012-05` | Slider dots open the matching product | P2 |  |

</details>

### 13 · Special users

`tests/13-special.users.spec.js` · **14 tests** · The built-in bugs of the special users are detected.

```mermaid
flowchart LR
  A[Start session as<br/>a special user]:::act --> B{Built-in bug<br/>still there?}
  B -->|Yes| P[PASSED<br/>bug detected]:::ok
  B -->|No| X[FAILED<br/>behaviour changed]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** Here PASSED means the suite found the bug. The same functions are tested without the bug for `standard_user`. See [Test users](#6-test-users).

<details>
<summary>Show the 14 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-013-01` | problem_user: every product shows the same wrong image | P1 |  |
| `SD-TC-013-02` | problem_user: sorting does nothing | P1 |  |
| `SD-TC-013-03` | problem_user: 3 products cannot be added, 3 cannot be removed | P1 |  |
| `SD-TC-013-04` | problem_user: a product opens the wrong details page | P1 |  |
| `SD-TC-013-05` | problem_user: last name overwrites first name, so checkout is blocked | P1 |  |
| `SD-TC-013-06` | problem_user: About opens an error page | P2 |  |
| `SD-TC-013-07` | error_user: sorting shows an error alert | P1 |  |
| `SD-TC-013-08` | error_user: adding or removing some products throws an error | P1 |  |
| `SD-TC-013-09` | error_user: product description is missing | P1 |  |
| `SD-TC-013-10` | error_user: last name cannot be typed, and Finish does not work | P1 |  |
| `SD-TC-013-11` | performance_glitch_user: products open at least 4 seconds slower | P1 |  |
| `SD-TC-013-12` | visual_user: first product has the wrong image | P1 |  |
| `SD-TC-013-13` | visual_user: prices are random | P1 |  |
| `SD-TC-013-14` | visual_user: cart icon and Checkout button are in the wrong place | P2 |  |

</details>

### 14 · Known defects

`tests/14-known.defects.spec.js` · **7 tests** · Real bugs of the site stay visible without turning every run red.

```mermaid
flowchart LR
  A[Do the steps<br/>of the bug]:::act --> B{Bug still there?}
  B -->|No| P[PASSED<br/>bug is fixed]:::ok
  B -->|Yes| C{STRICT_KNOWN_DEFECTS<br/>= true?}
  C -->|No| W[PASSED WITH WARNING<br/>+ screenshot and video]:::warn
  C -->|Yes| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** See [Known defects](#7-known-defects) for the list.

<details>
<summary>Show the 7 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-014-01` | Item total is rounded to 2 decimals | P1 |  |
| `SD-TC-014-02` | Checkout is not possible with an empty cart | P1 |  |
| `SD-TC-014-03` | Reset App State also resets the product buttons | P1 |  |
| `SD-TC-014-04` | Names made of spaces are rejected at checkout | P2 |  |
| `SD-TC-014-05` | A product that does not exist cannot be added to the cart | P1 |  |
| `SD-TC-014-06` | The next user does not see the previous user's cart | P1 |  |
| `SD-TC-014-07` | The order overview needs the customer information | P1 |  |

</details>

### 15 · Screen sizes

`tests/15-responsive.layout.spec.js` · **4 tests** · Shopping works on desktop, laptop, tablet and phone.

```mermaid
flowchart LR
  A[Set screen size]:::act --> B[Add a product,<br/>open the cart]:::act --> C{No sideways scrolling,<br/>Checkout inside the screen?}
  C -->|Yes| P[PASSED]:::ok
  C -->|No| X[FAILED]:::bad
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**What is checked:** These 4 tests always run without a visible window, because 1920×1080 does not fit on most laptop screens.

<details>
<summary>Show the 4 test cases</summary>

| ID | Test case | Priority | Smoke |
| --- | --- | :-: | :-: |
| `SD-TC-015-01` | Desktop 1920×1080: shopping works, nothing is cut off | P2 |  |
| `SD-TC-015-02` | Laptop 1366×768: shopping works, nothing is cut off | P2 |  |
| `SD-TC-015-03` | Tablet 768×1024: shopping works, nothing is cut off | P2 |  |
| `SD-TC-015-04` | Phone 390×844: shopping works, nothing is cut off | P2 |  |

</details>

## 6. Test users

The password for every user is `secret_sauce`. It is public and printed on the login page.

| User | What is special | Covered in |
| --- | --- | --- |
| `standard_user` | Works normally | 01-12, 14, 15 |
| `locked_out_user` | Cannot log in | 03, 04 |
| `problem_user` | Wrong images, sorting does nothing, 3 products cannot be added, last name overwrites first name | 13 |
| `error_user` | Sorting shows an error, some products cannot be added or removed, description missing, Finish does not work | 13 |
| `performance_glitch_user` | Products open about 5 seconds slower | 13 |
| `visual_user` | Wrong first image, random prices, buttons in the wrong place | 13 |

> [!IMPORTANT]
> Sauce Labs broke these users **on purpose**. A test in spec 13 passes when it detects the built-in bug.

## 7. Known defects

Real bugs, found with `standard_user`. Each one is checked on every run.

| ID | Defect | Test |
| --- | --- | --- |
| **KD-01** | Onesie + Fleece Jacket shows `Item total: $57.980000000000004` | `SD-TC-014-01` |
| **KD-02** | An order can be completed with an empty cart | `SD-TC-014-02` |
| **KD-03** | Reset App State empties the cart, but products still show "Remove" | `SD-TC-014-03` |
| **KD-04** | Checkout accepts names and postal codes made only of spaces | `SD-TC-014-04` |
| **KD-05** | "ITEM NOT FOUND" can be added to the cart, and the overview then becomes a blank page | `SD-TC-014-05` |
| **KD-06** | After logout, the next user sees the previous user's cart | `SD-TC-014-06` |
| **KD-07** | An order can be completed without any customer information | `SD-TC-014-07` |

| I want to… | How |
| --- | --- |
| see them as warnings | Nothing to do, this is the default |
| make them fail the run | Set `STRICT_KNOWN_DEFECTS=true` |
| leave them out | `npx playwright test --grep-invert "@known-defect"` |

---

## 8. Run the tests

| Command | What it runs |
| --- | --- |
| `npm test` | Everything, visible browser with step bar and popups |
| `npm run test:fast` | Everything, no window and no popups |
| `npm run test:smoke` | The 11 most important tests |
| `npm run test:p0` · `npm run test:p1` | By priority |
| `npm run test:login` | Login and access control |
| `npm run test:cart` · `npm run test:checkout` | Cart · checkout |
| `npm run test:users` · `npm run test:defects` | Special users · known defects |
| `npm run test:list` | List all tests without running them |
| `npm run test:report` | Open the last HTML report |

```bash
npx playwright test -g "SD-TC-007-02"              # one test case
npx playwright test tests/07-cart.spec.js          # one spec file
npx playwright test --debug -g "SD-TC-007-02"      # step through one test
```

**All tags:** `@smoke` `@p0` `@p1` `@p2` `@login` `@security` `@inventory` `@cart` `@checkout` `@e2e` `@menu` `@catalog` `@users` `@known-defect` `@responsive`

> [!TIP]
> In PowerShell, put tags in quotes: `npx playwright test --grep "@cart"`.

<details>
<summary>Set an option for one run (Windows and Mac/Linux)</summary>

```powershell
# Windows PowerShell (stays set until you close the terminal)
$env:STRICT_KNOWN_DEFECTS="true"; npx playwright test
```

```bash
# Mac / Linux
STRICT_KNOWN_DEFECTS=true npx playwright test
```

</details>

## 9. What you see during a run

| On the screen | Meaning |
| --- | --- |
| Dark bar at the top | Test ID, test name and current step |
| Coloured frame | The element that is clicked, filled or checked |
| 🔵 VALIDATING | What is being checked now |
| 🟢 PASS · 🔴 FAIL · 🟡 WARNING | Result of that check |

The window opens maximized at 100% zoom. The terminal shows the same steps as text: `[STEP]` `[ACTION]` `[VALIDATION]` `[PASS]` `[FAIL]` `[WARNING]`.

## 10. Results and reports

```mermaid
flowchart LR
  A[Test ends] --> B{Result?}
  B -->|failed or timed out| F[FAILED]:::bad
  B -->|skipped| S[SKIPPED]
  B -->|passed| C{Warnings?}
  C -->|Yes| W[PASSED WITH WARNING]:::warn
  C -->|No| P[PASSED]:::ok
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

| Result | Logs | Screenshot | Video | Trace |
| --- | :-: | :-: | :-: | :-: |
| FAILED | ✅ | ✅ | ✅ | ✅ |
| PASSED WITH WARNING | ✅ | ✅ | ✅ | |
| PASSED | ✅ | | | |

| Output | Where |
| --- | --- |
| HTML report | `playwright-report/` → `npm run test:report` |
| JSON and JUnit | `test-results/results.json` · `test-results/junit.xml` |
| Step logs and browser errors | `diagnostics/shard-NN.json` |

### Emails

| Email | For | Content | Setting |
| --- | --- | --- | --- |
| **Daily summary** | Director | Totals only | `DAILY_REPORT_EMAILS` |
| **Detailed Report** | Testers | One report with every test: status and logs. Failed and warning tests also with the message, screenshots and videos | `FAILURE_ALERT_EMAILS` |

Both emails are sent after **every** run.

```mermaid
flowchart LR
  A[All tests finished]:::act --> B[email-reporter.cjs]:::act
  B --> D[Daily summary<br/>totals only]:::ok
  B --> F[failure-report.cjs<br/>builds the full report]:::act
  F --> G{Files fit in<br/>one email?}
  G -->|Yes| H[1 Detailed Report]:::ok
  G -->|No| I[Detailed Report<br/>+ emails with the other files]:::warn
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**Attached to the Detailed Report:** `full-test-report.html` (all tests with complete logs and a filter by status), the full log of each shard, and the screenshots and videos. Gmail shortens long emails; the attached report is always complete.

> [!TIP]
> Set `ENABLE_EMAIL_REPORTER=true` and `EMAIL_DRY_RUN=true` to try the emails safely. They are saved in `test-results/email-preview/` and nothing is sent.

## 11. Settings

Copy `.env.example` to `.env` and change what you need.

> [!CAUTION]
> Never commit `.env`. For Gmail, use an **App Password**, not your normal password.

| Variable | Default | Use |
| --- | --- | --- |
| `BASE_URL` | `https://www.saucedemo.com` | Site under test |
| `HEADLESS` | `false` | `true` hides the browser |
| `VALIDATION_POPUPS` | `true` | `false` turns the popups off |
| `STRICT_KNOWN_DEFECTS` | `false` | `true` makes known defects fail |
| `ENABLE_EMAIL_REPORTER` | `false` | `true` sends emails after a local run |
| `EMAIL_DRY_RUN` | `false` | `true` saves emails instead of sending them |

<details>
<summary>More settings: speed, email server, folders</summary>

| Variable | Default | Use |
| --- | --- | --- |
| `VISUAL_STEP_DELAY_MS` | `500` | Highlight time before an action (at most 400 ms is used for clicks and typing) |
| `VALIDATION_POPUP_DELAY_MS` | `250` | Pause when a check starts |
| `VALIDATION_RESULT_DURATION` | `800` | How long PASS / FAIL is shown |
| `VALIDATION_TEST_RESULT_DURATION` | `1500` | How long the result of the whole test is shown |
| `PW_SLOWMO` | `0` | Slows down every browser action (ms) |
| `SMTP_HOST` `SMTP_PORT` `SMTP_SECURE` | port `587`, secure `false` | Email server |
| `SMTP_USER` `SMTP_PASS` `SMTP_FROM` | | Email login and sender |
| `DAILY_REPORT_EMAILS` `FAILURE_ALERT_EMAILS` | | Recipients, separated by commas |
| `EMAIL_MAX_ATTACHMENT_MB` `EMAIL_MAX_PARTS` | `17` · `6` | Size of the files per email, and how many emails at most |
| `PROJECT_NAME` `PROJECT_SUBTITLE` | Swag Labs (SauceDemo) | Text in the email header |
| `REPORT_TIMEZONE` | `Asia/Kolkata` | Time shown in the emails |

</details>

<details>
<summary>Playwright settings</summary>

| Setting | Value |
| --- | --- |
| Window | Visible: maximized. Hidden: 1366 × 768 |
| Time limits | Test 120 s · check 10 s · action 15 s · page load 45 s |
| Retries | 0 locally · 1 in CI |
| Workers | 1 per machine (CI uses 4 machines instead) |
| Trace · screenshot | Kept on failure |

</details>

---

## 12. CI/CD pipeline

`.github/workflows/playwright.yml`

```mermaid
flowchart LR
  A[Run workflow]:::act --> B[Delete all<br/>old runs]:::act
  B --> C[Check that all<br/>118 tests are found]:::act
  C --> S1[Shard 1]:::act & S2[Shard 2]:::act & S3[Shard 3]:::act & S4[Shard 4]:::act
  S1 & S2 & S3 & S4 --> M[Merge reports,<br/>build summary]:::act
  M --> E[Daily email]:::ok
  M --> Q[Detailed Report]:::ok
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

**Start it:** GitHub → **Actions** → *🎭 Playwright Tests - SauceDemo* → **Run workflow**

| Option | Default | Use |
| --- | :-: | --- |
| `suite` | All tests | Choose a group, for example `@smoke` or `@cart` |
| `test_grep` | empty | Or one test ID, for example `SD-TC-007-02` |
| `send_report` | on | Send the emails |
| `include_known_defects` | on | Off: leaves out the 7 known defects |
| `strict_known_defects` | off | Known defects fail the run |
| `headless` | on | Run without a visible browser |
| `debug_mode` | off | Detailed Playwright logs |

### Email setup on GitHub

Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

| Secret | Value | Needed |
| --- | --- | :-: |
| `SMTP_USER` | Gmail address that sends the emails | ✅ |
| `SMTP_PASS` | Gmail App Password (16 letters) | ✅ |
| `DAILY_REPORT_EMAILS` | Who gets the daily summary | ✅ |
| `FAILURE_ALERT_EMAILS` | Who gets the Detailed Report | ✅ |
| `SMTP_HOST` `SMTP_PORT` `SMTP_SECURE` `SMTP_FROM` | Only if you do not use Gmail | |

> [!NOTE]
> The workflow starts only by hand. For a daily run, remove the `#` in front of the `schedule` lines at the top of the file. 

> [!WARNING]
> Every run first deletes **all** earlier completed runs of this workflow, with their logs and reports. Download a report you want to keep before you start a new run. The emails are not affected.

## 13. Add a new test

```mermaid
flowchart LR
  A[Next free ID in<br/>the right spec]:::act --> B[New selector?<br/>locators/]:::act --> C[New action or check?<br/>pages/]:::act --> D[Write the steps<br/>in tests/]:::act --> E[Run it with -g]:::act --> F[Update the docs<br/>and the test count]:::ok
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

```js
import { test } from "../common.js";
import { PRODUCTS } from "../fixtures/testData.js";

test("SD-TC-007-09 | Two products can be added @p1", async ({ startSession, inventoryPage }) => {
  await test.step("Step 1: Add two products", async () => {
    await startSession();
    await inventoryPage.open();
    await inventoryPage.addToCart(PRODUCTS.backpack, PRODUCTS.onesie);
  });

  await test.step("Step 2: Verify the cart counter", async () => {
    await inventoryPage.assertCartCount(2);
  });
});
```

**Rules**

- Import `test` and `expect` from `common.js`, never directly from Playwright. Otherwise the logs, step bar and evidence are missing.
- Keep selectors in `locators/` and expected texts in `fixtures/testData.js`.
- Do not use fixed waits. Wait for something that is visible on the page.
- After adding tests, update `TEST_CASES.md`, this README and `MIN_EXPECTED_TESTS` in the workflow.

## 14. Troubleshooting

| Problem | Solution |
| --- | --- |
| `does not provide an export named '…'` | A file has the wrong content, often after copying files by hand. Restore the file named in the message |
| `No tests found` | Read the error above it. Then check with `npm run test:list`: it must end with 118 tests in 15 files |
| `Executable doesn't exist` | Run `npm run install:browsers` |
| `Cannot find module` or `Cannot find package` | Run `npm ci` |
| Test window is cut off | Check that `playwright.config.js` contains `--start-maximized` |
| Many tests fail at once | Open the site by hand first. It may be down or changed |
| Emails do not arrive (local) | Check `ENABLE_EMAIL_REPORTER=true`, the App Password and the recipients. Try `EMAIL_DRY_RUN=true` |
| Emails do not arrive (GitHub) | Open the job **📨 Send emails**: it says which secret is missing or wrong |
| Everything is slow | Use `npm run test:fast`, or lower the popup times in [Settings](#11-settings) |

**Look at a failure:** run `npm run test:report`, click the failed test and open its **trace**. It shows every action with the page before and after it.

<details>
<summary>Special behaviour of the site that the tests already handle</summary>

| Behaviour | How it is handled |
| --- | --- |
| Opening `/cart.html` directly first answers 404, then loads the shop | `navigate()` does not wait for the first page, and this 404 is not reported |
| The closed menu is only moved off the screen | The menu state is read from `aria-hidden`, not from visibility |
| The menu can hide itself when it is opened about half a second after the page loads | `openMenu()` waits until the menu is ready |
| The login lasts only 10 minutes | Every test starts its own new session |

</details>

## 15. Quality gates

```mermaid
flowchart LR
  A[Smoke<br/>11 tests]:::act --> B{All passed?}
  B -->|Yes| C[Full suite<br/>118 tests]:::act
  B -->|No| X[Stop and fix]:::bad
  C --> D{0 failed?}
  D -->|No| X
  D -->|Yes| E{Only known<br/>warnings?}
  E -->|Yes| P[Ready]:::ok
  E -->|No| R[Review the<br/>new warnings]:::warn
  classDef act fill:#bfdbfe,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#bbf7d0,stroke:#16a34a,color:#14532d
  classDef bad fill:#fecaca,stroke:#dc2626,color:#7f1d1d
  classDef warn fill:#fef08a,stroke:#ca8a04,color:#713f12
```

| Gate | Requirement |
| --- | --- |
| Smoke and P0 | All passed |
| Full suite | 0 failed |
| Warnings | Only KD-01 to KD-07 |

## 16. Ideas for later

- **More browsers:** Firefox and WebKit projects in `playwright.config.js`
- **Visual comparison:** reference screenshots of the main pages
- **Accessibility:** automatic checks with axe
- **History:** compare results from day to day
- **Bug tickets:** create a ticket from a failed test

---

<div align="center">

**🛒 SauceDemo Automation Suite** · 118 tests · 15 specs · 4 shards

</div>
