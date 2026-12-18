import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class SelectAddressScreen extends BaseScreen {
  get title() { return this.byContentDesc('Select Address'); }
  get continueButton() { return this.byTextContains('Continue to Time Slot'); }
  get emptyState() { return this.byTextContains('No saved addresses'); }
  get addAddressButton() { return this.byClickableContains('Add Address'); }
  get addNewAddressButton() { return this.byClickableContains('Add New Address'); }
  addressCard(line1: string) { return this.byClickableContains(line1); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.title, timeout, 'Select Address screen'); }
  async selectAddress(line1: string) { await this.tap(this.addressCard(line1), `address ${line1}`); }
  async isContinueEnabled() {
    const el = await this.waitForDisplayed(this.continueButton);
    return (await el.getAttribute('enabled')) === 'true' && (await el.getAttribute('clickable')) === 'true';
  }
  /** "Add Address" (empty state) or "Add New Address" (list). */
  async openAddForm() {
    if (await this.isDisplayed(this.addAddressButton)) await this.tap(this.addAddressButton, 'Add Address');
    else { await this.scrollToText('Add New Address', 4); await this.tap(this.addNewAddressButton, 'Add New Address'); }
  }
  async continueToSlot() { await this.tap(this.continueButton, 'Continue to Time Slot'); }
}

export interface AddressForm { label?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string; isDefault?: boolean }

export class AddAddressScreen extends BaseScreen {
  get title() { return this.byContentDesc('Add New Address'); }
  get saveButton() { return this.byClickableContains('Save Address'); }
  field(hint: string) { return this.byHint(hint); }

  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.byHint('Flat / House No.'), timeout, 'Add address form'); }
  /**
   * Fills fields in on-screen order (scrolling as needed). Full-width fields expose their label in the EditText's
   * hint; the City/State row shows its labels beside the fields, so those are found by their placeholder hint.
   */
  async fill(form: AddressForm) {
    const entries: [string, string | undefined][] = [
      ['Label', form.label], ['Flat / House No.', form.line1], ['Street / Area', form.line2],
      ['e.g. Bangalore', form.city], ['e.g. Karnataka', form.state], ['Pincode', form.pincode],
    ];
    for (const [hint, value] of entries) {
      if (value === undefined) continue;
      // the form can scroll while typing (keyboard/focus), so the next field may be above or below the viewport
      if (!(await this.isDisplayed(this.field(hint)))) await this.scrollToTextUp(hint, 3).catch(() => this.scrollToText(hint, 4));
      await this.type(this.field(hint), value);
      await this.hideKeyboard();
    }
  }
  async isShown() { return (await this.isDisplayed(this.byHint('Flat / House No.'))) || this.isTextDisplayed('Save Address'); }
  async save() { await this.hideKeyboard(); await this.scrollToText('Save Address', 4); await this.tap(this.saveButton, 'Save Address'); }
}

export class SavedAddressesScreen extends BaseScreen {
  get title() { return this.byContentDesc('Saved Addresses'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.byTextContains('Saved Addresses'), timeout, 'Saved Addresses'); }
}
