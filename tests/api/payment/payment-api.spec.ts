import { test, expect } from '../../../src/helptab/fixtures/test-fixtures.js';
import { countPaymentsForBooking } from '../../../src/helptab/support/test-db.js';

test.describe('Payment API (MOCKED Razorpay gateway)', () => {
  test('TC-HT-API-005: mocked payment captures once, is auto-assigned, and a forged signature is rejected @smoke @regression @mocked-payment', async ({ registerCustomerViaApi, bookingFlow, payments, helptabCustomerApi }) => {
    await registerCustomerViaApi();
    const booking = await bookingFlow.createConfirmedBooking();

    const order = await helptabCustomerApi.createPaymentOrder(booking.id);
    expect(order.status).toBe(201);
    const forged = await helptabCustomerApi.verifyPayment({ razorpayOrderId: order.data.orderId, razorpayPaymentId: 'pay_forged', razorpaySignature: 'deadbeef' });
    expect(forged.status).toBe(401);
    expect(forged.body.errorCode).toBe('PAYMENT_VERIFICATION_FAILED');

    await payments.payForBooking(booking.id);
    const assigned = await bookingFlow.waitForStatus(booking.id, ['ASSIGNED', 'ACCEPTED']);
    expect(assigned.technicianId).toBeTruthy();
    expect(await countPaymentsForBooking(booking.id)).toBe(1);
  });
});
