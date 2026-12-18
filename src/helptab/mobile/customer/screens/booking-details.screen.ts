import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class BookingsListScreen extends BaseScreen {
  get title() { return this.byContentDesc('My Bookings'); }
  get activeTab() { return this.byClickableContains('Active'); }
  get historyTab() { return this.byClickableContains('History'); }
  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.title, timeout, 'My Bookings'); }
  async openActive() { await this.tap(this.activeTab, 'Active tab'); }
  async openHistory() { await this.tap(this.historyTab, 'History tab'); }
  bookingCard(serviceName: string) { return this.byClickableContains(serviceName); }
  async openBooking(serviceName: string) { await this.tap(this.bookingCard(serviceName), `booking card ${serviceName}`); }
  async pullToRefresh() {
    const { width, height } = await this.driver.getWindowSize();
    await this.driver.action('pointer', { parameters: { pointerType: 'touch' } })
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.3) }).down()
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.8), duration: 400 }).up().perform();
  }
}

/** Booking detail: status, OTP cards, additional-charge and final-bill cards, cancel, rate. */
export class BookingDetailScreen extends BaseScreen {
  get title() { return this.byContentDesc('Booking Details'); }
  get bookingIdLabel() { return this.byTextContains('Booking ID: #'); }
  get startOtpCard() { return this.byTextContains('Start Service OTP'); }
  get additionalChargeCard() { return this.byTextContains('Additional Charge Request'); }
  get finalBillCard() { return this.byTextContains('Final Bill & Verification'); }
  get rateButton() { return this.byClickableContains('Rate Service'); }
  get cancelBookingButton() { return this.byClickableContains('Cancel Booking'); }
  get addIssueButton() { return this.byClickableContains('Add Issue Photos & Notes'); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.title, timeout, 'Booking Details'); }
  async refresh() {
    const { width, height } = await this.driver.getWindowSize();
    await this.driver.action('pointer', { parameters: { pointerType: 'touch' } })
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.3) }).down()
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.85), duration: 400 }).up().perform();
  }
  /** Waits (refreshing) until `text` is visible anywhere on the detail screen, scrolling if needed. */
  async waitForTextWithRefresh(text: string, timeoutMs = 60_000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      for (let i = 0; i < 4; i++) {
        if (await this.isTextDisplayed(text)) return;
        await this.swipeUp(0.4);
      }
      await this.scrollToTop();
      await this.refresh();
      await this.driver.pause(2_000);
    }
    throw new Error(`"${text}" not shown on Booking Details within ${timeoutMs}ms`);
  }
  async scrollToTop() { for (let i = 0; i < 4 && !(await this.isDisplayed(this.title)); i++) await this.refresh(); }
  async approveCharges() { await this.scrollToText('Approve Additional Charges'); await this.tapText('Approve Additional Charges'); }
  async rejectCharges() {
    await this.scrollToText('Reject Additional Charges');
    await this.tapText('Reject Additional Charges');
    await this.tap(this.byClickableContains('Reject Charges'), 'confirm Reject Charges');
  }
  async cancelBooking() {
    await this.scrollToText('Cancel Booking');
    await this.tap(this.cancelBookingButton, 'Cancel Booking');
    await this.tap(this.byClickableContains('Yes, Cancel'), 'Yes, Cancel');
  }
}

export class IssueDetailsScreen extends BaseScreen {
  get title() { return this.byTextContains('Help your technician prepare'); }
  get descriptionField() { return this.byHint('Explain what happens'); }
  get saveButton() { return this.byClickableContains('Save Issue Details'); }
  get skipButton() { return this.byClickableContains('Skip for now'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.title, timeout, 'Issue Details'); }
  async enterDescription(text: string) { await this.scrollToText('Describe the Problem', 3); await this.type(this.descriptionField, text); await this.hideKeyboard(); }
  async save() { await this.scrollToText('Save Issue Details', 4); await this.tap(this.saveButton, 'Save Issue Details'); }
  async skip() { await this.scrollToText('Skip for now', 4); await this.tap(this.skipButton, 'Skip for now'); }
}
