import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

/** In-app payment step; "Pay Now" opens the native Razorpay checkout (a separate activity). */
export class PaymentScreen extends BaseScreen {
  get title() { return this.byContentDesc('Payment'); }
  get payNowButton() { return this.byClickableContains('Pay Now'); }
  get retryButton() { return this.byClickableContains('Retry Payment'); }
  get cancelButton() { return this.byContentDesc('Cancel'); }
  get securedBy() { return this.byTextContains('Secured by Razorpay'); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.securedBy, timeout, 'Payment screen'); }
  async isShown() { return this.isDisplayed(this.securedBy); }
  async payNow() { await this.tap(this.payNowButton, 'Pay Now'); }
  async cancel() { await this.tap(this.cancelButton, 'Cancel'); }
}

export class BookingSuccessScreen extends BaseScreen {
  get title() { return this.byTextContains('Booking Confirmed!'); }
  get viewDetailsButton() { return this.byClickableContains('View Booking Details'); }
  get addDetailsButton() { return this.byClickableContains('Add Photos & Details'); }
  get backHomeButton() { return this.byClickableContains('Back to Home'); }
  async waitForScreen(timeout = 60_000) { await this.waitForDisplayed(this.title, timeout, 'Booking Confirmed'); }
  async viewBookingDetails() { await this.tap(this.viewDetailsButton, 'View Booking Details'); }
}
