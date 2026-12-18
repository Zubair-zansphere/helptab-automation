import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class ProfileScreen extends BaseScreen {
  get logOutButton() { return this.byClickableContains('Log Out'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.byTextContains('Personal Information'), timeout, 'Profile'); }
  async openPersonalInformation() { await this.tapText('Personal Information'); }
  async openSavedAddresses() { await this.tapText('Saved Addresses'); }
  async openBookingHistory() { await this.tapText('Booking History'); }
  async logOut() {
    await this.scrollToText('Log Out', 4);
    await this.tap(this.logOutButton, 'Log Out');
    await this.waitForText('Log out?');
    const buttons = await this.driver.$$(`//*[@clickable='true' and @content-desc='Log Out']`).getElements();
    await buttons[buttons.length - 1].click();
  }
}

export class EditProfileScreen extends BaseScreen {
  get nameField() { return this.byHint('Enter your full name'); }
  get saveButton() { return this.byClickableContains('Save Changes'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.byContentDesc('Edit Profile'), timeout, 'Edit Profile'); }
  async setName(name: string) { await this.type(this.driver.$(`(//android.widget.EditText)[1]`), name); await this.hideKeyboard(); }
  async save() { await this.scrollToText('Save Changes', 3); await this.tap(this.saveButton, 'Save Changes'); }
}

export class SupportScreen extends BaseScreen {
  async waitForScreen(timeout = 20_000) { await this.waitForText('How can we help you?', timeout); }
}

export class NotificationsScreen extends BaseScreen {
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.byContentDesc('Notifications'), timeout, 'Notifications'); }
}
