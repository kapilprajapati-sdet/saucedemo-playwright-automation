import { HeaderPage } from "./HeaderPage.js";

/** Burger menu and footer. */
export class MenuPage extends HeaderPage {
  /**
   * Waits until the closed menu is settled first. The site hides it 500 ms after the page
   * opened; a click at that same moment opens the menu and hides it again.
   */
  async openMenu() {
    await this.header.menuReady.waitFor({ state: "attached" });
    await this.click(this.header.openMenuBtn, "Open Menu");
    await this.assertMenuOpen(true);
  }

  async closeMenu() {
    await this.click(this.header.closeMenuBtn, "Close Menu");
  }

  async assertMenuOpen(open) {
    await this.validateAttribute(this.header.menuPanel, `Menu ${open ? "open" : "closed"}:`, "aria-hidden", String(!open));
  }

  async clickAllItems() {
    await this.click(this.header.allItemsLink, "All Items");
  }

  async logout() {
    await this.openMenu();
    await this.click(this.header.logoutLink, "Logout");
  }

  async resetAppState() {
    await this.openMenu();
    await this.click(this.header.resetLink, "Reset App State");
  }

  async toggleDynamicCatalog() {
    await this.click(this.header.dynamicCatalogLink, "Dynamic Catalog");
  }
}