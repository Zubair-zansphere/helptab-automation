import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class WelcomeScreen extends BaseScreen {
  get getStartedButton() { return this.byContentDesc('Get Started'); }
  async waitForScreen(timeout = 45_000) { await this.waitForDisplayed(this.getStartedButton, timeout, 'Welcome screen'); }
  async getStarted() { await this.waitForScreen(); await this.tap(this.getStartedButton, 'Get Started'); }
}

/** Email login (the app authenticates with an email OTP — not a mobile number). */
export class CustomerLoginScreen extends BaseScreen {
  get title() { return this.byContentDesc('Welcome'); }
  get emailField() { return this.byHint('Email address'); }
  get continueButton() { return this.byContentDesc('Continue'); }

  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.emailField, timeout, 'Login screen'); }
  async enterEmail(email: string) { await this.type(this.emailField, email); await this.hideKeyboard(); }
  async tapContinue() { await this.hideKeyboard(); await this.tap(this.continueButton, 'Continue'); }
  async submitEmail(email: string) { await this.enterEmail(email); await this.tapContinue(); }
  async isContinueEnabled() { return (await this.continueButton.getAttribute('clickable')) === 'true'; }
}

export class OtpScreen extends BaseScreen {
  get title() { return this.byContentDesc('Enter OTP'); }
  get otpField() { return this.driver.$('//android.widget.EditText'); }
  get verifyButton() { return this.byContentDesc('Verify'); }
  get resendButton() { return this.byTextContains('Resend Code'); }
  get resendTimer() { return this.byTextContains('Resend OTP in'); }

  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.title, timeout, 'OTP screen'); }
  async isShown() { return this.isDisplayed(this.title); }
  async enterOtp(otp: string) { await this.type(this.otpField, otp); }
  async verify() { await this.hideKeyboard(); await this.tap(this.verifyButton, 'Verify'); }
  async timerText() { return this.getText(this.resendTimer); }
  async resend() { await this.tap(this.resendButton, 'Resend Code'); }
}
