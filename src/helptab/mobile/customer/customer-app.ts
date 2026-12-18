import type { Browser } from '../../../shared/mobile/appium-driver.js';
import type { AndroidDevice } from '../../../shared/mobile/android-device.js';
import { helptabEnv } from '../../config/env.config.js';
import { acquireOtpSlot, acquireVerifySlot } from '../../support/test-auth.js';
import { SystemPermissionDialog } from './screens/system-dialogs.screen.js';
import { WelcomeScreen, CustomerLoginScreen, OtpScreen } from './screens/customer-login.screen.js';
import { LocationAccessScreen, SetLocationScreen, ServiceAreaNotCoveredScreen } from './screens/location.screen.js';
import { CustomerHomeScreen } from './screens/customer-home.screen.js';
import { CategoryServicesScreen, ServiceDetailScreen } from './screens/service-selection.screen.js';
import { SelectAddressScreen, AddAddressScreen, SavedAddressesScreen } from './screens/address.screen.js';
import { SelectSlotScreen, BookingSummaryScreen } from './screens/booking.screen.js';
import { PaymentScreen, BookingSuccessScreen } from './screens/payment.screen.js';
import { BookingsListScreen, BookingDetailScreen, IssueDetailsScreen } from './screens/booking-details.screen.js';
import { TechnicianTrackingScreen, JobProgressScreen } from './screens/technician-tracking.screen.js';
import { RatingScreen } from './screens/rating.screen.js';
import { ProfileScreen, EditProfileScreen, SupportScreen, NotificationsScreen } from './screens/profile.screen.js';

export type NotificationChoice = 'allow' | 'deny';

/** Facade over the customer app's screens plus the multi-screen journeys tests reuse. */
export class CustomerApp {
  readonly permission: SystemPermissionDialog;
  readonly welcome: WelcomeScreen;
  readonly login: CustomerLoginScreen;
  readonly otp: OtpScreen;
  readonly locationAccess: LocationAccessScreen;
  readonly setLocation: SetLocationScreen;
  readonly notCovered: ServiceAreaNotCoveredScreen;
  readonly home: CustomerHomeScreen;
  readonly categoryServices: CategoryServicesScreen;
  readonly serviceDetail: ServiceDetailScreen;
  readonly selectAddress: SelectAddressScreen;
  readonly addAddress: AddAddressScreen;
  readonly savedAddresses: SavedAddressesScreen;
  readonly selectSlot: SelectSlotScreen;
  readonly summary: BookingSummaryScreen;
  readonly payment: PaymentScreen;
  readonly success: BookingSuccessScreen;
  readonly bookings: BookingsListScreen;
  readonly bookingDetail: BookingDetailScreen;
  readonly issueDetails: IssueDetailsScreen;
  readonly tracking: TechnicianTrackingScreen;
  readonly progress: JobProgressScreen;
  readonly rating: RatingScreen;
  readonly profile: ProfileScreen;
  readonly editProfile: EditProfileScreen;
  readonly support: SupportScreen;
  readonly notifications: NotificationsScreen;

  constructor(readonly driver: Browser, readonly device: AndroidDevice) {
    this.permission = new SystemPermissionDialog(driver);
    this.welcome = new WelcomeScreen(driver);
    this.login = new CustomerLoginScreen(driver);
    this.otp = new OtpScreen(driver);
    this.locationAccess = new LocationAccessScreen(driver);
    this.setLocation = new SetLocationScreen(driver);
    this.notCovered = new ServiceAreaNotCoveredScreen(driver);
    this.home = new CustomerHomeScreen(driver);
    this.categoryServices = new CategoryServicesScreen(driver);
    this.serviceDetail = new ServiceDetailScreen(driver);
    this.selectAddress = new SelectAddressScreen(driver);
    this.addAddress = new AddAddressScreen(driver);
    this.savedAddresses = new SavedAddressesScreen(driver);
    this.selectSlot = new SelectSlotScreen(driver);
    this.summary = new BookingSummaryScreen(driver);
    this.payment = new PaymentScreen(driver);
    this.success = new BookingSuccessScreen(driver);
    this.bookings = new BookingsListScreen(driver);
    this.bookingDetail = new BookingDetailScreen(driver);
    this.issueDetails = new IssueDetailsScreen(driver);
    this.tracking = new TechnicianTrackingScreen(driver);
    this.progress = new JobProgressScreen(driver);
    this.rating = new RatingScreen(driver);
    this.profile = new ProfileScreen(driver);
    this.editProfile = new EditProfileScreen(driver);
    this.support = new SupportScreen(driver);
    this.notifications = new NotificationsScreen(driver);
  }

  /** Welcome → email → OTP (dev OTP is auto-filled and auto-submitted by the dev build). */
  async loginWithEmail(email: string) {
    await this.welcome.getStarted();
    await this.login.waitForScreen();
    await this.login.enterEmail(email);
    // the app's send-otp/verify-otp share the backend's per-IP throttles with API-side requests;
    // a verify slot is reserved too because the dev build auto-submits the OTP
    await acquireOtpSlot();
    await acquireVerifySlot();
    await this.login.tapContinue();
  }

  /** Taps "Resend Code" on the OTP screen, respecting the shared send-otp throttle. */
  async resendOtp() { await acquireOtpSlot(); await acquireVerifySlot(); await this.otp.resend(); }

  /** Types the OTP (the field auto-submits when complete). */
  async typeOtp(otp: string) { await acquireVerifySlot(); await this.otp.enterOtp(otp); }

  /** Answers the post-login notification prompt (Android 13+). */
  async answerNotificationPrompt(choice: NotificationChoice) {
    await this.permission.waitForPrompt(45_000);
    if (choice === 'allow') await this.permission.allow(); else await this.permission.deny();
  }

  /** Location step via manual pincode entry; ends on Home for a serviceable pincode. */
  async setPincodeManually(pincode: string) {
    await this.locationAccess.waitForScreen();
    await this.locationAccess.enterManually();
    await this.setLocation.waitForScreen();
    await this.setLocation.submitPincode(pincode);
  }

  /** Full first-run onboarding to Home. */
  async onboard(email: string, opts: { notifications?: NotificationChoice; pincode?: string } = {}) {
    await this.loginWithEmail(email);
    await this.answerNotificationPrompt(opts.notifications ?? 'allow');
    await this.setPincodeManually(opts.pincode ?? helptabEnv.pilotPincode);
    await this.home.waitForScreen();
  }

  /** Kill and relaunch (keeps app data) — also forces the app to re-fetch cached profile/addresses. */
  async restart() {
    await this.device.terminate(helptabEnv.customerAppPackage);
    await this.device.activate(helptabEnv.customerAppPackage);
  }

  async openService(category: string, service: string) {
    await this.home.openCategory(category);
    await this.categoryServices.waitForScreen(service);
    await this.categoryServices.openService(service);
    await this.serviceDetail.waitForScreen();
  }

  /** Home → service → Book Now → address (by line1) → slot on `date` → Review Booking. Returns the chosen slot label. */
  async goToReview(opts: { category: string; service: string; addressLine1: string; date: Date }) {
    await this.openService(opts.category, opts.service);
    await this.serviceDetail.bookNow();
    await this.selectAddress.waitForScreen();
    await this.selectAddress.selectAddress(opts.addressLine1);
    await this.selectAddress.continueToSlot();
    await this.selectSlot.waitForScreen();
    await this.selectSlot.selectDate(opts.date);
    const slot = await this.selectSlot.selectFirstAvailableSlot();
    await this.selectSlot.confirm();
    await this.summary.waitForScreen();
    return slot;
  }
}
