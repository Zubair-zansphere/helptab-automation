import { test, expect } from '@helptab/fixtures/test-fixtures.js';
import { tc } from '@helptab/test-data/test-case.js';
import { userIdByEmail } from '@helptab/support/test-db.js';
import { lapseLoginOtp, loginOtpTtl, suppressDevOtpAutofill } from '@helptab/support/test-redis.js';
import { helptabEnv } from '@helptab/config/env.config.js';
import { acquireOtpSlot, acquireVerifySlot } from '@helptab/support/test-auth.js';

/**
 * Onboarding & Login. The app authenticates with an EMAIL OTP (the workbook describes a mobile-number
 * OTP); cases are executed against the email flow and the adaptation is recorded in
 * Automation_Testcases_Info.md. OTP delivery uses the backend's development simulation mode (no
 * real email/SMS provider is configured) — the OTP comes back in the API response as `devOtp`.
 *
 * "Manual OTP" technique: the test requests the OTP through the API first and lets the backend's
 * development-only plaintext copy lapse. The app's own request then falls inside the 60 s resend
 * cooldown and gets no dev OTP to auto-fill, so the code has to be typed — exactly like a real user
 * reading it from their inbox.
 */
test.describe('Customer onboarding & login', () => {
  let manualOtp: (email: string) => Promise<string>;
  test.beforeEach(({ auth }) => {
    manualOtp = async (email) => { const otp = await auth.requestOtp(email); await suppressDevOtpAutofill(email); return otp; };
  });

  test(...tc('CA-ONB-001'), async ({ customerApp: app, testCustomer }) => {
    // manual-OTP technique: without it the dev build auto-fills and submits the code before the OTP screen can be checked
    await manualOtp(testCustomer.email);
    await app.welcome.getStarted();
    await app.login.waitForScreen();
    await app.login.enterEmail(testCustomer.email);
    expect(await app.login.isContinueEnabled(), 'Continue enabled for a valid email').toBe(true);
    // the app's send-otp (and the dev build's auto-submitted verify) share the backend's per-IP throttles
    await acquireOtpSlot();
    await acquireVerifySlot();
    await app.login.tapContinue();
    await app.otp.waitForScreen();
    expect(await app.otp.isTextDisplayed(testCustomer.email), 'OTP screen names the address the code went to').toBe(true);
    expect(await loginOtpTtl(testCustomer.email), 'a login OTP is active for that address').toBeGreaterThan(0);
  });

  test(...tc('CA-ONB-002'), async ({ customerApp: app, testCustomer, auth }) => {
    const otp = await manualOtp(testCustomer.email);
    await app.loginWithEmail(testCustomer.email);
    await app.otp.waitForScreen();
    await app.typeOtp(otp);
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
    expect(await userIdByEmail(testCustomer.email), 'customer account created').toBeTruthy();
  });

  test(...tc('CA-ONB-003'), async ({ customerApp: app, testCustomer, auth }) => {
    const otp = await manualOtp(testCustomer.email);
    const wrong = otp.split('').map((d) => String((Number(d) + 1) % 10)).join('');
    await app.loginWithEmail(testCustomer.email);
    await app.otp.waitForScreen();
    await app.typeOtp(wrong);
    await app.otp.waitForText('Invalid OTP');
    expect(await app.otp.isShown(), 'still on OTP screen').toBe(true);
    expect(await app.permission.isShown(), 'not logged in → no post-login prompt').toBe(false);
    expect(await userIdByEmail(testCustomer.email), 'no account created for a rejected OTP').toBeFalsy();
  });

  test(...tc('CA-ONB-004'), async ({ customerApp: app }) => {
    await app.welcome.getStarted();
    await app.login.waitForScreen();
    for (const invalid of ['plainaddress', 'user@', '@example.test', 'user@example', 'user name@example.test']) {
      await app.login.enterEmail(invalid);
      expect(await app.login.isContinueEnabled(), `Continue must stay disabled for "${invalid}"`).toBe(false);
    }
    await app.login.enterEmail('');
    expect(await app.login.isContinueEnabled(), 'Continue disabled for an empty field').toBe(false);
  });

  test(...tc('CA-ONB-005'), async ({ customerApp: app, testCustomer, auth }) => {
    test.setTimeout(300_000);
    await manualOtp(testCustomer.email);
    await app.loginWithEmail(testCustomer.email);
    await app.otp.waitForScreen();
    expect(await app.otp.timerText()).toMatch(/Resend OTP in/);
    expect(await app.otp.isDisplayed(app.otp.resendButton), 'Resend not offered while the timer runs').toBe(false);
    await app.otp.waitForDisplayed(app.otp.resendButton, 75_000, 'Resend Code after timer');
    expect(await app.otp.isDisplayed(app.otp.resendTimer), 'timer gone once it expires').toBe(false);
    // the 60 s backend cooldown has also elapsed, so a resend is accepted and the flow continues
    await app.resendOtp();
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
  });

  test(...tc('CA-ONB-006'), async ({ customerApp: app, testCustomer, auth }) => {
    const otp = await manualOtp(testCustomer.email);
    await app.loginWithEmail(testCustomer.email);
    await app.otp.waitForScreen();
    await lapseLoginOtp(testCustomer.email); // simulate the 5-minute validity lapsing
    await app.typeOtp(otp);
    await app.otp.waitForText('expired');
    expect(await app.otp.isShown()).toBe(true);
    expect(await userIdByEmail(testCustomer.email)).toBeFalsy();
  });

  test(...tc('CA-ONB-007'), async ({ customerApp: app, testCustomer, auth }) => {
    const otp = await manualOtp(testCustomer.email);
    const wrong = otp.split('').map((d) => String((Number(d) + 1) % 10)).join('');
    await app.loginWithEmail(testCustomer.email);
    await app.otp.waitForScreen();
    for (let i = 1; i <= 5; i++) {
      await app.typeOtp(wrong);
      // each wrong attempt is rejected and the remaining-attempt counter goes down (5 allowed)
      await app.otp.waitForText(`${5 - i} attempts remaining`);
      await app.otp.waitForGone(`${5 - i} attempts remaining`, 15_000).catch(() => undefined);
    }
    // attempts are exhausted: the correct code is now refused too
    await app.typeOtp(otp);
    await app.otp.waitForText('Too many failed attempts');
    expect(await userIdByEmail(testCustomer.email), 'locked-out email is not logged in').toBeFalsy();
  });

  test(...tc('CA-ONB-009'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    const message = await app.permission.waitForPrompt(45_000);
    expect(message).toMatch(/notifications/i);
    expect(message).toContain('HelpTab');
  });

  test(...tc('CA-ONB-010'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    const message = await app.permission.waitForPrompt(45_000);
    expect(message, 'step 2 is the notification prompt').toMatch(/notifications/i);
    expect(await app.locationAccess.isShown(), 'location step not shown before notifications are answered').toBe(false);
    await app.permission.allow();
    await app.locationAccess.waitForScreen();
    expect(await app.home.isShown(), 'Home is not reachable before location is set').toBe(false);
    await app.locationAccess.enterManually();
    await app.setLocation.submitPincode(helptabEnv.pilotPincode);
    await app.home.waitForScreen();
  });

  test(...tc('CA-ONB-011'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('deny');
    await app.locationAccess.waitForScreen();
    await app.setPincodeManually(helptabEnv.pilotPincode);
    await app.home.waitForScreen();
  });

  test(...tc('CA-ONB-012'), async ({ customerApp: app, testCustomer }) => {
    await app.onboard(testCustomer.email);
    await app.restart();
    await app.home.waitForScreen();
    expect(await app.welcome.isDisplayed(app.welcome.getStartedButton), 'no login prompt after relaunch').toBe(false);
  });

  test(...tc('CA-ONB-013'), async ({ customerApp: app, testCustomer }) => {
    await app.onboard(testCustomer.email);
    await app.home.openProfile();
    await app.profile.waitForScreen();
    await app.profile.logOut();
    await app.welcome.waitForScreen();
    await app.restart();
    await app.welcome.waitForScreen(); // session is not restored after logout
    expect(await app.home.isShown()).toBe(false);
  });
});
