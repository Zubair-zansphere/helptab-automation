import { BaseScreen } from '../../../../shared/mobile/base-screen.js';
import { decodePng, contrastingPixels } from '../../../../shared/utils/png.js';

/** Category → list of sub-services (the app has no intermediate sub-category layer). */
export class CategoryServicesScreen extends BaseScreen {
  serviceCard(name: string) { return this.byClickableContains(name); }
  async waitForScreen(serviceName: string, timeout = 20_000) { await this.waitForDisplayed(this.byTextContains(serviceName), timeout, `service "${serviceName}" in list`); }
  async openService(name: string) { await this.tap(this.serviceCard(name), `service ${name}`); }
  /** content-desc of the card for `name`, e.g. "Fan Repair\nRepair of ceiling…\n₹299". */
  async serviceCardText(name: string) { return this.getText(this.serviceCard(name)); }
  /**
   * Flutter icons carry no semantics node, so the icon is verified visually: the card's leading square
   * (where the 56dp icon tile sits, left of the text column) must contain icon-glyph pixels.
   */
  async hasIcon(name: string) {
    const card = await this.waitForDisplayed(this.serviceCard(name));
    const img = decodePng(Buffer.from(await this.driver.takeElementScreenshot(await card.elementId), 'base64'));
    const side = Math.round(img.height * 0.85);
    return contrastingPixels(img, 0, 0, side, img.height) > 40;
  }
  /** Y position of a service card — used to check scroll position is preserved. */
  async elementTop(name: string) { return (await (await this.waitForDisplayed(this.serviceCard(name))).getLocation()).y; }
}

export class ServiceDetailScreen extends BaseScreen {
  get bookNowButton() { return this.byClickableContains('Book Now'); }
  async waitForScreen() { await this.scrollToText("Book Now", 4); }
  async bookNowText() { return this.getText(this.bookNowButton); }
  async bookNow() { await this.scrollToText('Book Now', 4); await this.tap(this.bookNowButton, 'Book Now'); }
}
