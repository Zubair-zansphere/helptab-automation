import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

/** "Enable Location" step shown after login when no serviceable location is stored. */
export class LocationAccessScreen extends BaseScreen {
  get title() { return this.byTextContains('We need your location'); }
  get enableLocationButton() { return this.byClickableContains('Enable Location'); }
  get enterManuallyLink() { return this.byClickableContains('Enter manually'); }

  async waitForScreen(timeout = 45_000) { await this.waitForDisplayed(this.title, timeout, 'Location access screen'); }
  async isShown() { return this.isDisplayed(this.title); }
  async enableLocation() { await this.tap(this.enableLocationButton, 'Enable Location'); }
  /** Error snackbars from the GPS attempt sit over the "Enter manually" link until they time out. */
  static readonly SNACKBARS = ['Location services are disabled', 'Location permission denied', 'Could not determine pincode', 'Failed to detect location'];
  async enterManually() {
    for (const msg of LocationAccessScreen.SNACKBARS) await this.waitForGone(msg, 15_000);
    await this.tap(this.enterManuallyLink, 'Enter manually');
  }
}

export class SetLocationScreen extends BaseScreen {
  get title() { return this.byContentDesc('Enter Pincode'); }
  get pincodeField() { return this.byHint('Enter 6-digit Pincode'); }
  get chooseLocationButton() { return this.byClickableContains('Choose your location'); }
  get formatError() { return this.byTextContains('valid 6-digit pincode'); }

  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.pincodeField, timeout, 'Set location screen'); }
  async isShown() { return this.isDisplayed(this.pincodeField); }
  async enterPincode(pincode: string) { await this.type(this.driver.$('//android.widget.EditText'), pincode); await this.hideKeyboard(); }
  async submit() { await this.tap(this.chooseLocationButton, 'Choose your location'); }
  async submitPincode(pincode: string) { await this.enterPincode(pincode); await this.submit(); }
  async fieldValue() { return (await this.driver.$('//android.widget.EditText').getText()) ?? ''; }
}

export class ServiceAreaNotCoveredScreen extends BaseScreen {
  get notifyMeButton() { return this.byClickableContains('Notify me when live'); }
  get changeLocationButton() { return this.byClickableContains('Change Location'); }

  async waitForScreen(timeout = 30_000) { await this.waitForDisplayed(this.notifyMeButton, timeout, '"not here yet" screen'); }
  async isShown() { return this.isDisplayed(this.notifyMeButton); }
  async notifyMe() { await this.tap(this.notifyMeButton, 'Notify me when live'); }
  /** "Get Notified" sheet (Name / Phone Number / Email Address → Submit), shown when the app lacks contact details. */
  async completeWaitlistFormIfShown(data: { name: string; phone: string; email: string }) {
    await this.driver.pause(1_500);
    if (!(await this.isTextDisplayed('Get Notified'))) return false;
    const fields: [string, string][] = [['Name', data.name], ['Phone Number', data.phone], ['Email Address', data.email]];
    for (const [hint, value] of fields) {
      const el = this.driver.$(`//android.widget.EditText[starts-with(@hint, '${hint}')]`);
      if (await this.isDisplayed(el)) { await this.type(el, value); await this.hideKeyboard(); }
    }
    await this.tap(this.byClickableContains('Submit'), 'Submit');
    return true;
  }
}
