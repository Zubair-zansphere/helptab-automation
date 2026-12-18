import { test, expect } from '@helptab/fixtures/test-fixtures.js';
import { tc } from '@helptab/test-data/test-case.js';
import { PILOT_SCOPE } from '@helptab/test-data/helptab-test-data.js';

/** Permissions & Location. GPS is simulated with `adb emu geo fix`; permissions are real system dialogs. */
test.describe('Customer permissions & location', () => {
  test.beforeEach(async ({ device }) => {
    await device.setLocationServices(true);
  });
  test.afterEach(async ({ device }) => {
    await device.setLocationServices(true); // restore for later tests
  });

  test(...tc('CA-LOC-001', '@device'), async ({ customerApp: app, device, testCustomer }) => {
    await device.setGeo(PILOT_SCOPE.latitude, PILOT_SCOPE.longitude);
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
    await app.locationAccess.enableLocation();
    await app.permission.waitForPrompt();
    await app.permission.allow();
    await app.home.waitForScreen(60_000);
    expect(await app.home.headerLocationText()).toContain(PILOT_SCOPE.pincode);
  });

  test(...tc('CA-LOC-002'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
    await app.locationAccess.enableLocation();
    await app.permission.waitForPrompt();
    await app.permission.deny();
    await app.locationAccess.waitForText('Location permission denied');
    expect(await app.locationAccess.isDisplayed(app.locationAccess.enterManuallyLink), 'manual entry still offered').toBe(true);
    await app.locationAccess.enterManually();
    await app.setLocation.waitForScreen(); // not blocked
  });

  test(...tc('CA-LOC-003'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.setPincodeManually(PILOT_SCOPE.pincode);
    await app.home.waitForScreen();
    const header = await app.home.headerLocationText();
    expect(header).toContain(PILOT_SCOPE.pincode);
    expect(header, 'Home is for Kolathur').toContain('Kolathur');
    expect(await app.home.isDisplayed(app.home.categoryTile(PILOT_SCOPE.category)), 'Electrical category shown').toBe(true);
  });

  test(...tc('CA-LOC-004'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
    await app.locationAccess.enterManually();
    await app.setLocation.waitForScreen();

    await app.setLocation.submitPincode('60009'); // 5 digits
    await app.setLocation.waitForDisplayed(app.setLocation.formatError, 10_000, '5-digit format error');
    expect(await app.home.isShown()).toBe(false);

    await app.setLocation.enterPincode('6000999'); // 7 digits
    const value = await app.setLocation.fieldValue();
    // either the field refuses the 7th digit, or submitting shows the format error
    if (value.replace(/\D/g, '').length === 7) {
      await app.setLocation.submit();
      await app.setLocation.waitForDisplayed(app.setLocation.formatError, 10_000, '7-digit format error');
    } else {
      expect(value.replace(/\D/g, ''), 'field caps input at 6 digits').toBe('600099');
    }
    expect(await app.home.isShown()).toBe(false);

    await app.setLocation.submitPincode(PILOT_SCOPE.pincode);
    await app.home.waitForScreen();
  });

  test(...tc('CA-LOC-005'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.setPincodeManually(PILOT_SCOPE.unsupportedPincode);
    await app.notCovered.waitForScreen();
    expect(await app.notCovered.isTextDisplayed("We're not here yet")).toBe(true);
    await app.restart();
    await expect.poll(async () => (await app.notCovered.isShown()) || (await app.locationAccess.isShown()), { timeout: 30_000 }).toBe(true);
    expect(await app.home.isShown(), 'Home unreachable for a non-serviceable pincode').toBe(false);
  });

  test(...tc('CA-LOC-006'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.setPincodeManually(PILOT_SCOPE.unsupportedPincode);
    await app.notCovered.waitForScreen();
    await app.notCovered.notifyMe();
    await app.notCovered.completeWaitlistFormIfShown({ name: testCustomer.name, phone: '9876543210', email: testCustomer.email });
    // Workbook wording: 'In future we will add the service area'. The app's confirmation reads
    // "You're on the waitlist! … as soon as HelpTab launches in your area." (wording mismatch recorded).
    await app.notCovered.waitForText("You're on the waitlist", 30_000);
  });

  test(...tc('CA-LOC-007'), async ({ customerApp: app, testCustomer }) => {
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.setPincodeManually(PILOT_SCOPE.unsupportedPincode);
    await app.notCovered.waitForScreen();
    await app.notCovered.back();
    await app.driver.pause(1_500);
    expect(await app.home.isShown(), 'back does not reach Home').toBe(false);
    await app.restart();
    await expect.poll(async () => (await app.notCovered.isShown()) || (await app.locationAccess.isShown()) || (await app.setLocation.isShown()), { timeout: 30_000 }).toBe(true);
    expect(await app.home.isShown(), 'reopening does not reach Home').toBe(false);
  });

  test(...tc('CA-LOC-008'), async ({ customerApp: app, testCustomer }) => {
    await app.onboard(testCustomer.email);
    await app.home.tapLocationHeader();
    await app.setLocation.waitForScreen();
    await app.setLocation.submitPincode(PILOT_SCOPE.unsupportedPincode);
    await app.notCovered.waitForScreen();
    expect(await app.home.isShown(), 'booking cannot start').toBe(false);
  });

  test(...tc('CA-LOC-010', '@device'), async ({ customerApp: app, device, testCustomer }) => {
    await device.setLocationServices(false);
    await app.loginWithEmail(testCustomer.email);
    await app.answerNotificationPrompt('allow');
    await app.locationAccess.waitForScreen();
    await app.locationAccess.enableLocation();
    // the user is asked to turn location on (system "No location access — Turn on location" dialog)
    // — either Google's "Turn on location" dialog or the system Location settings page
    const turnOn = app.locationAccess.byText('Turn on location');
    const settings = app.locationAccess.byText('Use location');
    await expect.poll(async () => (await app.locationAccess.isDisplayed(turnOn)) || (await app.locationAccess.isDisplayed(settings)),
      { timeout: 15_000, message: 'user asked to enable location' }).toBe(true);
    if (await app.locationAccess.isDisplayed(turnOn)) await app.locationAccess.tap(app.locationAccess.byResourceId('android:id/button2'), 'Close');
    else await app.driver.back();
    expect(await device.appState('com.fixhub.fixhub_customer'), 'app still running (not crashed)').toBeGreaterThanOrEqual(3);
    await app.locationAccess.waitForScreen();
    expect(await app.locationAccess.isDisplayed(app.locationAccess.enterManuallyLink), 'pincode entry offered').toBe(true);
    await app.locationAccess.enterManually();
    await app.setLocation.waitForScreen();
  });
});
