import { test, expect } from '../../../src/helptab/fixtures/test-fixtures.js';

test.describe('Security API', () => {
  test('TC-HT-API-006: protected endpoints reject missing/invalid tokens; technicians cannot read OTPs @regression', async ({ helptabApi, registerCustomerViaApi, bookingFlow, helptabTechnicianApi, payments }) => {
    expect((await helptabApi.get('/bookings')).status).toBe(401);
    helptabApi.setAuthToken('not-a-jwt');
    expect((await helptabApi.get('/auth/me')).status).toBe(401);

    await registerCustomerViaApi();
    const booking = await bookingFlow.createConfirmedBooking();
    await payments.payForBooking(booking.id);
    await bookingFlow.waitForStatus(booking.id, ['ASSIGNED']);
    const techView = await helptabTechnicianApi.getBooking(booking.id);
    expect(techView.status).toBe(200);
    expect(techView.data.startOtp, 'technician must never see the start OTP').toBeUndefined();
    expect(techView.data.completionOtp).toBeUndefined();
  });
});
