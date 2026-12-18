import { test, expect } from '../../../src/helptab/fixtures/test-fixtures.js';

test.describe('Assignment & job lifecycle API', () => {
  test('TC-HT-API-004: technician accepts, travels, starts with OTP and completes with completion OTP @regression @mocked-payment', async ({ registerCustomerViaApi, bookingFlow, payments, assignment, jobs }) => {
    await registerCustomerViaApi();
    const booking = await bookingFlow.createConfirmedBooking();
    await payments.payForBooking(booking.id);
    await bookingFlow.waitForStatus(booking.id, ['ASSIGNED']);
    await assignment.accept(booking.id);
    await jobs.enRoute(booking.id);
    await jobs.arrive(booking.id);
    await jobs.startWithOtp(booking.id);
    expect((await bookingFlow.getBooking(booking.id)).status).toBe('IN_PROGRESS');
    await jobs.finalize(booking.id, 0);
    const awaiting = await bookingFlow.getBooking(booking.id);
    expect(awaiting.status).toBe('AWAITING_COMPLETION_VERIFICATION');
    expect(awaiting.completionOtp).toMatch(/^\d{4}$/);
    await jobs.completeWithOtp(booking.id);
    expect((await bookingFlow.getBooking(booking.id)).status).toBe('COMPLETED');
  });
});
