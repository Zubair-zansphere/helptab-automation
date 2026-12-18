import { test, expect } from '../../../src/helptab/fixtures/test-fixtures.js';
import { SendOtpResponseSchema } from '../../../src/helptab/api/schemas/helptab-schemas.js';

test.describe('Auth API', () => {
  test('TC-HT-API-001: customer email OTP login issues tokens and creates the account @smoke @regression', async ({ helptabApi, testCustomer, auth }) => {
    const send = await helptabApi.sendOtp(testCustomer.email);
    expect(send.status).toBe(200);
    const parsed = SendOtpResponseSchema.parse(send.data);
    expect(parsed.devOtp, 'dev-mode OTP must be present on the test backend').toMatch(/^\d{6}$/);

    const wrong = await helptabApi.verifyOtp(testCustomer.email, parsed.devOtp === '000000' ? '111111' : '000000');
    expect(wrong.status).toBe(401);

    const ok = await helptabApi.verifyOtp(testCustomer.email, parsed.devOtp!);
    expect(ok.status).toBe(200);
    expect(ok.data.isNewUser).toBe(true);
    helptabApi.setAuthToken(ok.data.accessToken);
    const me = await helptabApi.me();
    expect(me.status).toBe(200);
    expect(me.data.email).toBe(testCustomer.email);
    expect(me.data.role).toBe('CUSTOMER');
    void auth;
  });
});
