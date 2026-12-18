import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class CustomerHomeScreen extends BaseScreen {
  get searchBar() { return this.byTextContains('Search for services'); }
  get servicesHeader() { return this.byContentDesc('Services'); }
  get locationHeader() { return this.byTextContains('Chennai'); }
  /** Exact label match: `contains` would also hit the 'Electrical Services' promo banner. */
  categoryTile(name: string) { return this.byContentDesc(name); }
  get navHome() { return this.byContentDesc('Home'); }
  get navBookings() { return this.byClickableContains('Bookings'); }
  get navSupport() { return this.byClickableContains('Support'); }
  get navProfile() { return this.byClickableContains('Profile'); }
  get activeBookingBanner() { return this.byTextContains('Active Booking'); }

  async waitForScreen(timeout = 45_000) { await this.waitForDisplayed(this.searchBar, timeout, 'Home screen'); }
  async isShown() { return this.isDisplayed(this.searchBar); }
  async headerLocationText() {
    const src = await this.driver.getPageSource();
    return src.match(/content-desc="([^"]*\d{6})"/)?.[1] ?? '';
  }
  async openCategory(name: string) { await this.tap(this.categoryTile(name), `category ${name}`); }
  async tapLocationHeader() {
    const loc = await this.headerLocationText();
    await this.tap(this.byContentDesc(loc), 'location header');
  }
  async openBookings() { await this.tap(this.navBookings, 'Bookings tab'); }
  async openSupport() { await this.tap(this.navSupport, 'Support tab'); }
  async openProfile() { await this.tap(this.navProfile, 'Profile tab'); }
}
