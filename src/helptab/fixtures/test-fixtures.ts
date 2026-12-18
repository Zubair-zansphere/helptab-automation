import { test as base, expect, request as pwRequest, type APIRequestContext } from '@playwright/test';
import { HelpTabApiClient } from '../api/clients/helptab-api.client.js';
import { helptabEnv } from '../config/env.config.js';
import { AppiumDriver } from '../../shared/mobile/appium-driver.js';
import { AndroidDevice } from '../../shared/mobile/android-device.js';
import { createTestCustomer, slotLabel, type TestCustomer } from '../test-data/helptab-test-data.js';
import { mintAccessToken } from '../support/test-auth.js';
import { userIdByEmail } from '../support/test-db.js';
import { waitUntil } from '../../shared/utils/wait.js';
import { AuthenticationWorkflow } from '../workflows/authentication.workflow.js';
import { BookingWorkflow } from '../workflows/booking.workflow.js';
import { PaymentWorkflow } from '../workflows/payment.workflow.js';
import { AssignmentWorkflow } from '../workflows/assignment.workflow.js';
import { JobLifecycleWorkflow } from '../workflows/job-lifecycle.workflow.js';
import { AdditionalChargeWorkflow } from '../workflows/additional-charge.workflow.js';
import { CustomerApp } from '../mobile/customer/customer-app.js';

interface ApiFixtures {
  helptabApi: HelpTabApiClient;
  /** Customer API client for `testCustomer`. Call `authenticateCustomer()` once the user exists. */
  helptabCustomerApi: HelpTabApiClient;
  helptabTechnicianApi: HelpTabApiClient;
  /** Admin API client (minted token for the seeded admin): precondition setup only. */
  helptabAdminApi: HelpTabApiClient;
  testCustomer: TestCustomer;
  /** Binds helptabCustomerApi to testCustomer (user must already exist, e.g. after UI login). */
  authenticateCustomer: () => Promise<string>;
  /** Creates the testCustomer account via real OTP login and binds the customer client. */
  registerCustomerViaApi: () => Promise<string>;
  /**
   * Makes the only seeded technician busy: a different customer books + pays (mocked gateway) the first free
   * slot from tomorrow, and the technician accepts it. Returns the slot (local date + app label).
   */
  blockingBooking: () => Promise<{ bookingId: string; date: Date; apiDate: string; apiSlot: string; label: string }>;
  auth: AuthenticationWorkflow;
  bookingFlow: BookingWorkflow;
  payments: PaymentWorkflow;
  assignment: AssignmentWorkflow;
  jobs: JobLifecycleWorkflow;
  charges: AdditionalChargeWorkflow;
}

interface MobileFixtures {
  customerDriver: AppiumDriver;
  customerApp: CustomerApp;
  device: AndroidDevice;
}

const newContext = () => pwRequest.newContext();

export const test = base.extend<ApiFixtures & MobileFixtures>({
  testCustomer: async ({}, use) => { await use(createTestCustomer()); },

  helptabApi: async ({}, use) => {
    const ctx: APIRequestContext = await newContext();
    await use(new HelpTabApiClient(ctx, helptabEnv.apiUrl, 'api'));
    await ctx.dispose();
  },
  helptabCustomerApi: async ({}, use) => {
    const ctx = await newContext();
    await use(new HelpTabApiClient(ctx, helptabEnv.apiUrl, 'customer-api'));
    await ctx.dispose();
  },
  helptabTechnicianApi: async ({}, use) => {
    const ctx = await newContext();
    const api = new HelpTabApiClient(ctx, helptabEnv.apiUrl, 'technician-api');
    const id = await userIdByEmail(helptabEnv.technicianEmail);
    if (!id) throw new Error(`Seeded technician ${helptabEnv.technicianEmail} not found — run the backend seed`);
    api.setAuthToken(mintAccessToken(id));
    await use(api);
    await ctx.dispose();
  },

  helptabAdminApi: async ({}, use) => {
    const ctx = await newContext();
    const api = new HelpTabApiClient(ctx, helptabEnv.apiUrl, 'admin-api');
    const id = await userIdByEmail(helptabEnv.adminEmail);
    if (!id) throw new Error(`Seeded admin ${helptabEnv.adminEmail} not found — run the backend seed`);
    api.setAuthToken(mintAccessToken(id));
    await use(api);
    await ctx.dispose();
  },

  authenticateCustomer: async ({ helptabCustomerApi, testCustomer }, use) => {
    await use(async () => {
      const id = await waitUntil(() => userIdByEmail(testCustomer.email), { timeoutMs: 20_000, message: `user ${testCustomer.email} to exist` });
      helptabCustomerApi.setAuthToken(mintAccessToken(id));
      return id;
    });
  },
  registerCustomerViaApi: async ({ helptabCustomerApi, testCustomer }, use) => {
    await use(async () => {
      const auth = await new AuthenticationWorkflow(helptabCustomerApi).loginCustomer(testCustomer.email);
      return auth.user.id;
    });
  },

  blockingBooking: async ({ helptabTechnicianApi }, use) => {
    const ctx = await newContext();
    await use(async () => {
      const other = new HelpTabApiClient(ctx, helptabEnv.apiUrl, 'blocking-customer-api');
      await new AuthenticationWorkflow(other).loginCustomer(createTestCustomer().email);
      const booking = await new BookingWorkflow(other).createConfirmedBooking();
      await new PaymentWorkflow(other, ctx).payForBooking(booking.id);
      await waitUntil(async () => {
        const jobs = (await helptabTechnicianApi.technicianJobs()).data as any;
        const list = Array.isArray(jobs) ? jobs : jobs?.items ?? jobs?.data ?? [];
        return list.some((j: any) => (j.id ?? j.bookingId) === booking.id);
      }, { timeoutMs: 45_000, message: `booking ${booking.id} offered to the technician` });
      await new AssignmentWorkflow(helptabTechnicianApi).accept(booking.id);
      const apiDate = String((booking as any).scheduledDate).slice(0, 10);
      const apiSlot = String((booking as any).scheduledSlot);
      const [y, m, d] = apiDate.split('-').map(Number);
      return { bookingId: booking.id, date: new Date(y, m - 1, d), apiDate, apiSlot, label: slotLabel(apiSlot) };
    });
    await ctx.dispose();
  },

  auth: async ({ helptabApi }, use) => { await use(new AuthenticationWorkflow(helptabApi)); },
  bookingFlow: async ({ helptabCustomerApi }, use) => { await use(new BookingWorkflow(helptabCustomerApi)); },
  payments: async ({ helptabCustomerApi }, use) => {
    const ctx = await newContext();
    await use(new PaymentWorkflow(helptabCustomerApi, ctx));
    await ctx.dispose();
  },
  assignment: async ({ helptabTechnicianApi }, use) => { await use(new AssignmentWorkflow(helptabTechnicianApi)); },
  jobs: async ({ helptabTechnicianApi, helptabCustomerApi }, use) => { await use(new JobLifecycleWorkflow(helptabTechnicianApi, helptabCustomerApi)); },
  charges: async ({ helptabTechnicianApi, helptabCustomerApi }, use) => { await use(new AdditionalChargeWorkflow(helptabTechnicianApi, helptabCustomerApi)); },

  // ── Mobile ──
  customerDriver: async ({}, use, testInfo) => {
    const driver = new AppiumDriver({
      appiumUrl: helptabEnv.appiumUrl,
      udid: helptabEnv.androidUdid,
      app: helptabEnv.customerApkPath,
      appPackage: helptabEnv.customerAppPackage,
      appActivity: helptabEnv.customerAppActivity,
      noReset: false, // fresh app data for every test → independent tests
    });
    await driver.start();
    await use(driver);
    if (testInfo.status !== testInfo.expectedStatus) {
      const shot = testInfo.outputPath('failure.png');
      const src = testInfo.outputPath('page-source.xml');
      await driver.saveScreenshot(shot).catch(() => undefined);
      await driver.savePageSource(src).catch(() => undefined);
      await testInfo.attach('failure-screenshot', { path: shot, contentType: 'image/png' }).catch(() => undefined);
      await testInfo.attach('page-source', { path: src, contentType: 'application/xml' }).catch(() => undefined);
    }
    await driver.quit();
  },
  device: async ({ customerDriver }, use) => { await use(new AndroidDevice(customerDriver.driver, helptabEnv.androidUdid)); },
  customerApp: async ({ customerDriver, device }, use) => { await use(new CustomerApp(customerDriver.driver, device)); },
});

export { expect };
