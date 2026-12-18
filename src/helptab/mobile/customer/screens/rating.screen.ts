import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class RatingScreen extends BaseScreen {
  get title() { return this.byTextContains('How was the service?'); }
  get commentField() { return this.byHint('Tell us what went well'); }
  get submitButton() { return this.byClickableContains('Submit Review'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.title, timeout, 'Rate Service'); }
  /** Stars are the 5 unlabeled tappables in the row below the title; tap the n-th. */
  async rate(stars: 1 | 2 | 3 | 4 | 5) {
    const src = await this.driver.getPageSource();
    const marker = 'Tap a star to rate';
    if (!src.includes(marker)) throw new Error('Star row not found');
    const row = await this.driver.$$(`//*[contains(@content-desc,'${marker}') or contains(@content-desc,'How was the service')]/following::*[@clickable='true'][not(@content-desc) or @content-desc='']`).getElements();
    if (row.length < stars) throw new Error(`Only ${row.length} star buttons found`);
    await row[stars - 1].click();
  }
  async comment(text: string) { await this.type(this.commentField, text); await this.hideKeyboard(); }
  async submit() { await this.hideKeyboard(); await this.tap(this.submitButton, 'Submit Review'); }
}
