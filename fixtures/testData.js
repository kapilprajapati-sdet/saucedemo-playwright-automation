/**
 * Central test data. Expected values were taken from the live site.
 */

/** Public demo password, printed on the login page itself. */
export const PASSWORD = process.env.SAUCE_PASSWORD || "secret_sauce";

export const USERS = {
  standard: "standard_user",
  locked: "locked_out_user",
  problem: "problem_user",
  performance: "performance_glitch_user",
  error: "error_user",
  visual: "visual_user",
};

export const PATHS = {
  login: "/",
  inventory: "/inventory.html",
  item: "/inventory-item.html",
  cart: "/cart.html",
  checkoutInfo: "/checkout-step-one.html",
  checkoutOverview: "/checkout-step-two.html",
  checkoutComplete: "/checkout-complete.html",
  lazyLoad: "/dynamic-catalog-lazy-load.html",
  spinner: "/dynamic-catalog-spinner.html",
  slider: "/dynamic-catalog-slider.html",
};

/** Every page that must not open without a login. */
export const PROTECTED_PATHS = Object.values(PATHS).filter((path) => path !== PATHS.login);

export const SESSION_COOKIE = "session-username";
export const SESSION_MINUTES = 10;

export const TITLES = {
  inventory: "Products",
  cart: "Your Cart",
  checkoutInfo: "Checkout: Your Information",
  checkoutOverview: "Checkout: Overview",
  checkoutComplete: "Checkout: Complete!",
  lazyLoad: "Dynamic Catalog - Lazy Load",
  spinner: "Dynamic Catalog - Spinner",
  slider: "Dynamic Catalog - Slider",
};

/** id = product id used in the URL (?id=) and in the element ids. */
export const PRODUCTS = {
  bikeLight: {
    id: 0,
    name: "Sauce Labs Bike Light",
    price: 9.99,
    desc: "A red light isn't the desired state in testing but it sure helps when riding your bike at night. Water-resistant with 3 lighting modes, 1 AAA battery included.",
  },
  boltShirt: {
    id: 1,
    name: "Sauce Labs Bolt T-Shirt",
    price: 15.99,
    desc: "Get your testing superhero on with the Sauce Labs bolt T-shirt. From American Apparel, 100% ringspun combed cotton, heather gray with red bolt.",
  },
  onesie: {
    id: 2,
    name: "Sauce Labs Onesie",
    price: 7.99,
    desc: "Rib snap infant onesie for the junior automation engineer in development. Reinforced 3-snap bottom closure, two-needle hemmed sleeved and bottom won't unravel.",
  },
  redShirt: {
    id: 3,
    name: "Test.allTheThings() T-Shirt (Red)",
    price: 15.99,
    desc: "This classic Sauce Labs t-shirt is perfect to wear when cozying up to your keyboard to automate a few tests. Super-soft and comfy ringspun combed cotton.",
  },
  backpack: {
    id: 4,
    name: "Sauce Labs Backpack",
    price: 29.99,
    desc: "carry.allTheThings() with the sleek, streamlined Sly Pack that melds uncompromising style with unequaled laptop and tablet protection.",
  },
  fleeceJacket: {
    id: 5,
    name: "Sauce Labs Fleece Jacket",
    price: 49.99,
    desc: "It's not every day that you come across a midweight quarter-zip fleece jacket capable of handling everything from a relaxing day outdoors to a busy day at the office.",
  },
};

export const ALL_PRODUCTS = Object.values(PRODUCTS);

export const SORT = {
  nameAsc: { value: "az", label: "Name (A to Z)" },
  nameDesc: { value: "za", label: "Name (Z to A)" },
  priceAsc: { value: "lohi", label: "Price (low to high)" },
  priceDesc: { value: "hilo", label: "Price (high to low)" },
};

export const CUSTOMER = { firstName: "Test", lastName: "User", postalCode: "395007" };

export const TAX_RATE = 0.08;

export const MESSAGES = {
  usernameRequired: "Epic sadface: Username is required",
  passwordRequired: "Epic sadface: Password is required",
  noMatch: "Epic sadface: Username and password do not match any user in this service",
  lockedOut: "Epic sadface: Sorry, this user has been locked out.",
  loginNeeded: (path) => `Epic sadface: You can only access '${path}' when you are logged in.`,
  firstNameRequired: "Error: First Name is required",
  lastNameRequired: "Error: Last Name is required",
  postalCodeRequired: "Error: Postal Code is required",
  orderHeader: "Thank you for your order!",
  orderText:
    "Your order has been dispatched, and will arrive just as fast as the pony can get there!",
  payment: "SauceCard #31337",
  shipping: "Free Pony Express Delivery!",
  itemNotFound: "ITEM NOT FOUND",
};

export const SOCIAL_LINKS = {
  x: "https://x.com/saucelabs",
  facebook: "https://www.facebook.com/saucelabs",
  linkedin: "https://www.linkedin.com/company/sauce-labs/",
};

/** 29.99 → "$29.99" */
export const money = (amount) => `$${amount.toFixed(2)}`;

/** "Sauce Labs Backpack" → "sauce-labs-backpack" (used in the site's button ids) */
export const slug = (name) => name.replace(/\s+/g, "-").toLowerCase();

/** Expected order totals, calculated in cents so rounding is exact. */
export function expectedTotals(products) {
  const subtotal = products.reduce((sum, p) => sum + Math.round(p.price * 100), 0);
  const tax = Math.round(subtotal * TAX_RATE);
  return {
    subtotal: money(subtotal / 100),
    tax: money(tax / 100),
    total: money((subtotal + tax) / 100),
  };
}
