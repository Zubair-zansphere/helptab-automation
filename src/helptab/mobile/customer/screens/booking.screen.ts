import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export class SelectSlotScreen extends BaseScreen {
  get title() { return this.byContentDesc('Choose a Time'); }
  get confirmButton() { return this.byTextContains('Confirm & Continue'); }
  get noSlotMessage() { return this.byTextContains('There is no slot available for this day'); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.title, timeout, 'Choose a Time screen'); }
  async isShown() { return this.isDisplayed(this.title); }
  /** Date chips are labelled "Fri\n18". */
  dateChip(date: Date) {
    return this.driver.$(`//*[@clickable='true' and starts-with(@content-desc, '${WEEKDAY[date.getDay()]}') and contains(@content-desc, '${date.getDate()}')]`);
  }
  async selectDate(date: Date) { await this.tap(this.dateChip(date), `date chip ${date.toDateString()}`); await this.waitForText('available'); }
  /** Slots read "9:00 AM - 11:00 AM"; an unavailable slot carries "\nUnavailable". */
  availableSlots() { return this.driver.$$(`//*[(contains(@content-desc, 'AM - ') or contains(@content-desc, 'PM - ')) and not(contains(@content-desc, 'Unavailable')) and not(starts-with(@content-desc, 'Selected'))]`); }
  slot(label: string) { return this.driver.$(`//*[starts-with(@content-desc, '${label}')]`); }
  async availableCountText() { return this.getText(this.byTextContains(' available')); }
  async selectFirstAvailableSlot(): Promise<string> {
    const slots = await this.availableSlots().getElements();
    if (!slots.length) throw new Error('No available slot on the selected day');
    const label = (await slots[0].getAttribute('content-desc')) ?? '';
    await slots[0].click();
    await this.waitForText('Selected:');
    return label;
  }
  async slotLabels() {
    const src = await this.driver.getPageSource();
    return [...src.matchAll(/content-desc="(\d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M)(&#10;Unavailable)?"/g)].map((m) => ({ label: m[1], available: !m[2] }));
  }
  async isConfirmEnabled() { return (await (await this.waitForDisplayed(this.confirmButton)).getAttribute('enabled')) === 'true'; }
  async confirm() { await this.tap(this.confirmButton, 'Confirm & Continue'); }
}

export class BookingSummaryScreen extends BaseScreen {
  get title() { return this.byContentDesc('Review Booking'); }
  get contactField() { return this.byHint('Enter mobile number for technician'); }
  get proceedButton() { return this.byTextContains('Proceed to Pay'); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.title, timeout, 'Review Booking'); }
  async isShown() { return this.isDisplayed(this.title); }
  /** Clickable "Edit" / "Change" actions on the review screen (whole scrollable content). */
  async editOptionCount() {
    const xp = `//*[@clickable='true' and (@content-desc='Edit' or @content-desc='Change' or @text='Edit' or @text='Change')]`;
    const count = async () => (await this.driver.$$(xp).getElements()).length;
    let n = await count();
    await this.swipeUp(); n = Math.max(n, await count());
    await this.swipeUp(-0.5);
    return n;
  }
  /** Edit on the "Scheduled For" section. */
  async editSchedule() {
    await this.scrollToTextUp('Scheduled For');
    const xp = `//*[contains(@content-desc,'Scheduled For') or contains(@text,'Scheduled For')]/following::*[@clickable='true' and (@content-desc='Edit' or @content-desc='Change')][1]`;
    await this.tap(this.driver.$(xp), 'Edit schedule');
  }
  async section(label: 'Service Details' | 'Scheduled For' | 'Address' | 'Contact Number' | 'Payment Summary') {
    if (!(await this.isTextDisplayed(label))) await this.scrollToText(label, 4);
    return (await this.getText(this.byTextContains(label))).replace(/\n/g, ' | ');
  }
  async enterContact(phone: string) { await this.type(this.contactField, phone); await this.hideKeyboard(); }
  async proceedText() { return this.getText(this.proceedButton); }
  async proceedToPay() { await this.hideKeyboard(); await this.tap(this.proceedButton, 'Proceed to Pay'); }
  async changeAddress() { await this.tapText('Change'); }
}
