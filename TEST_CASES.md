# Test cases (118)

The ID follows the spec file number: `SD-TC-007-02` is test 02 in `07-cart.spec.js`.

### 01-login.page.spec.js (5)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-001-01 | Login page opens with an empty form | P0 |
| SD-TC-001-02 | Accepted usernames and the password are listed | P1 |
| SD-TC-001-03 | Password is masked while typing | P1 |
| SD-TC-001-04 | No JavaScript errors while the login page loads | P1 |
| SD-TC-001-05 | Login form works with the keyboard only | P2 |

### 02-login.valid.spec.js (9)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-002-01 | standard_user can log in | P0 |
| SD-TC-002-02 | problem_user can log in | P1 |
| SD-TC-002-03 | performance_glitch_user can log in | P1 |
| SD-TC-002-04 | error_user can log in | P1 |
| SD-TC-002-05 | visual_user can log in | P1 |
| SD-TC-002-06 | Enter key submits the login form | P1 |
| SD-TC-002-07 | Login survives a page reload | P1 |
| SD-TC-002-08 | Session cookie holds the username and expires after 10 minutes | P2 |
| SD-TC-002-09 | Login works after a failed attempt | P1 |

### 03-login.invalid.spec.js (12)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-003-01 | Empty form is rejected | P0 |
| SD-TC-003-02 | Missing username is rejected | P0 |
| SD-TC-003-03 | Missing password is rejected | P0 |
| SD-TC-003-04 | Wrong password is rejected | P0 |
| SD-TC-003-05 | Unknown username is rejected | P0 |
| SD-TC-003-06 | Locked out user is rejected | P0 |
| SD-TC-003-07 | Username in capitals is rejected | P1 |
| SD-TC-003-08 | Password in capitals is rejected | P1 |
| SD-TC-003-09 | Username with spaces around it is rejected | P2 |
| SD-TC-003-10 | SQL injection text is rejected | P1 |
| SD-TC-003-11 | Script text is rejected | P1 |
| SD-TC-003-12 | Error message can be dismissed | P1 |

### 04-access.control.spec.js (12)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-004-01 | /inventory.html cannot be opened without login | P0 |
| SD-TC-004-02 | /inventory-item.html cannot be opened without login | P0 |
| SD-TC-004-03 | /cart.html cannot be opened without login | P0 |
| SD-TC-004-04 | /checkout-step-one.html cannot be opened without login | P0 |
| SD-TC-004-05 | /checkout-step-two.html cannot be opened without login | P0 |
| SD-TC-004-06 | /checkout-complete.html cannot be opened without login | P0 |
| SD-TC-004-07 | /dynamic-catalog-lazy-load.html cannot be opened without login | P0 |
| SD-TC-004-08 | /dynamic-catalog-spinner.html cannot be opened without login | P0 |
| SD-TC-004-09 | /dynamic-catalog-slider.html cannot be opened without login | P0 |
| SD-TC-004-11 | Browser Back does not reopen the shop after logout | P0 |
| SD-TC-004-12 | Expired session sends the user back to login | P1 |
| SD-TC-004-13 | locked_out_user and unknown users are refused even with a session cookie | P1 |

### 05-inventory.spec.js (7)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-005-01 | All 6 products show the right name, description and price | P0 |
| SD-TC-005-02 | Every product has its own image and it loads | P1 |
| SD-TC-005-03 | Products are sorted by name A to Z by default | P1 |
| SD-TC-005-04 | Sort by name Z to A | P0 |
| SD-TC-005-05 | Sort by Price (low to high) | P0 |
| SD-TC-005-06 | Sort by Price (high to low) | P0 |
| SD-TC-005-07 | Sorting keeps the products that are in the cart | P1 |

### 06-item.details.spec.js (9)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-006-01 | Sauce Labs Bike Light: details match the list | P0 |
| SD-TC-006-02 | Sauce Labs Bolt T-Shirt: details match the list | P1 |
| SD-TC-006-03 | Sauce Labs Onesie: details match the list | P1 |
| SD-TC-006-04 | Test.allTheThings() T-Shirt (Red): details match the list | P1 |
| SD-TC-006-05 | Sauce Labs Backpack: details match the list | P1 |
| SD-TC-006-06 | Sauce Labs Fleece Jacket: details match the list | P1 |
| SD-TC-006-07 | Clicking the product image opens its details | P1 |
| SD-TC-006-08 | Add and remove on the details page updates the cart | P0 |
| SD-TC-006-09 | Unknown product id shows ITEM NOT FOUND | P2 |

### 07-cart.spec.js (8)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-007-01 | Added product appears in the cart | P0 |
| SD-TC-007-02 | All 6 products can be added | P0 |
| SD-TC-007-03 | Product can be removed from the product list | P0 |
| SD-TC-007-04 | Products can be removed inside the cart | P0 |
| SD-TC-007-05 | Continue Shopping returns to the products and keeps the cart | P1 |
| SD-TC-007-06 | Cart content survives a page reload | P1 |
| SD-TC-007-07 | Empty cart shows no products and no counter | P2 |
| SD-TC-007-08 | Product title in the cart opens its details | P2 |

### 08-checkout.information.spec.js (9)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-008-01 | Valid information opens the overview | P0 |
| SD-TC-008-02 | Empty form is rejected | P0 |
| SD-TC-008-03 | Missing first name is rejected | P0 |
| SD-TC-008-04 | Missing last name is rejected | P0 |
| SD-TC-008-05 | Missing postal code is rejected | P0 |
| SD-TC-008-06 | Error can be dismissed, and typed values stay | P1 |
| SD-TC-008-07 | Cancel returns to the cart and keeps the products | P1 |
| SD-TC-008-08 | Accents, apostrophe and hyphen are accepted in the names | P2 |
| SD-TC-008-09 | Non-Latin letters are accepted in the names | P2 |

### 09-checkout.overview.spec.js (5)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-009-01 | One product: items, tax and total are right ($10.79) | P0 |
| SD-TC-009-02 | Two products: items, tax and total are right ($43.18) | P0 |
| SD-TC-009-03 | Four products: items, tax and total are right ($75.56) | P1 |
| SD-TC-009-04 | Payment and shipping information are shown | P1 |
| SD-TC-009-05 | Cancel returns to the products and keeps the cart | P1 |

### 10-checkout.complete.spec.js (5)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-010-01 | Full purchase: login → cart → checkout → confirmation | P0 |
| SD-TC-010-02 | Cart is empty after the order | P0 |
| SD-TC-010-03 | Back Home opens the products, ready for a new order | P1 |
| SD-TC-010-04 | Order receipt downloads as a PDF | P1 |
| SD-TC-010-05 | No PDF is offered when there is no order | P2 |

### 11-menu.footer.spec.js (7)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-011-01 | Menu opens, shows its entries and closes | P1 |
| SD-TC-011-02 | All Items returns to the products | P1 |
| SD-TC-011-03 | About links to saucelabs.com | P2 |
| SD-TC-011-04 | Logout returns to an empty login form | P0 |
| SD-TC-011-05 | Reset App State empties the cart | P1 |
| SD-TC-011-06 | Dynamic Catalog opens and closes its submenu | P2 |
| SD-TC-011-07 | Footer shows the copyright and safe social links | P2 |

### 12-dynamic.catalog.spec.js (5)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-012-01 | All three pages open from the menu | P1 |
| SD-TC-012-02 | Lazy Load adds products while scrolling | P1 |
| SD-TC-012-03 | Spinner is replaced by the 6 products | P1 |
| SD-TC-012-04 | Slider moves every 2 seconds and starts over after the last product | P1 |
| SD-TC-012-05 | Slider dots open the matching product | P2 |

### 13-special.users.spec.js (14)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-013-01 | problem_user: every product shows the same wrong image | P1 |
| SD-TC-013-02 | problem_user: sorting does nothing | P1 |
| SD-TC-013-03 | problem_user: 3 products cannot be added, 3 cannot be removed | P1 |
| SD-TC-013-04 | problem_user: a product opens the wrong details page | P1 |
| SD-TC-013-05 | problem_user: last name overwrites first name, so checkout is blocked | P1 |
| SD-TC-013-06 | problem_user: About opens an error page | P2 |
| SD-TC-013-07 | error_user: sorting shows an error alert | P1 |
| SD-TC-013-08 | error_user: adding or removing some products throws an error | P1 |
| SD-TC-013-09 | error_user: product description is missing | P1 |
| SD-TC-013-10 | error_user: last name cannot be typed, and Finish does not work | P1 |
| SD-TC-013-11 | performance_glitch_user: products open at least 4 seconds slower | P1 |
| SD-TC-013-12 | visual_user: first product has the wrong image | P1 |
| SD-TC-013-13 | visual_user: prices are random | P1 |
| SD-TC-013-14 | visual_user: cart icon and Checkout button are in the wrong place | P2 |

### 14-known.defects.spec.js (7)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-014-01 | Item total is rounded to 2 decimals | P1 |
| SD-TC-014-02 | Checkout is not possible with an empty cart | P1 |
| SD-TC-014-03 | Reset App State also resets the product buttons | P1 |
| SD-TC-014-04 | Names made of spaces are rejected at checkout | P2 |
| SD-TC-014-05 | A product that does not exist cannot be added to the cart | P1 |
| SD-TC-014-06 | The next user does not see the previous user's cart | P1 |
| SD-TC-014-07 | The order overview needs the customer information | P1 |

### 15-responsive.layout.spec.js (4)

| ID | Test case | Priority |
| --- | --- | --- |
| SD-TC-015-01 | Desktop 1920×1080: shopping works, nothing is cut off | P2 |
| SD-TC-015-02 | Laptop 1366×768: shopping works, nothing is cut off | P2 |
| SD-TC-015-03 | Tablet 768×1024: shopping works, nothing is cut off | P2 |
| SD-TC-015-04 | Phone 390×844: shopping works, nothing is cut off | P2 |
