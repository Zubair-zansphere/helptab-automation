import { test, expect } from '../../../src/helptab/fixtures/test-fixtures.js';
import { PILOT_SCOPE } from '../../../src/helptab/test-data/helptab-test-data.js';

test.describe('Booking API', () => {
  test('TC-HT-API-002: pilot pincode is serviceable, unsupported pincode is not @smoke @regression', async ({ bookingFlow }) => {
    const ok = await bookingFlow.checkServiceability(PILOT_SCOPE.pincode);
    expect(ok.isServiceable).toBe(true);
    expect(ok.reason).toBe('SERVICEABLE');
    const no = await bookingFlow.checkServiceability(PILOT_SCOPE.unsupportedPincode);
    expect(no.isServiceable).toBe(false);
    expect(no.reason).toBe('PINCODE_NOT_COVERED');
  });

  test('TC-HT-API-003: confirmed Fan Repair booking reserves the slot with a start OTP @regression', async ({ registerCustomerViaApi, bookingFlow, helptabCustomerApi }) => {
    await registerCustomerViaApi();
    const service = await helptabCustomerApi.findService(PILOT_SCOPE.service);
    const booking = await bookingFlow.createConfirmedBooking();
    expect(booking.status).toBe('CONFIRMED');
    expect(Number(booking.totalAmount)).toBe(Number(service.basePrice));
    const detail = await bookingFlow.getBooking(booking.id);
    expect(detail.startOtp).toMatch(/^\d{4}$/);
  });
});
