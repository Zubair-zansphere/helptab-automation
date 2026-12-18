import { expect } from '@playwright/test';
import type { HelpTabApiClient, Role } from '../api/clients/helptab-api.client.js';
import { AuthResponseSchema } from '../api/schemas/helptab-schemas.js';

/**
 * OTP login through the API. The backend runs in development mode without an email
 * provider, so /auth/send-otp returns `devOtp` (OtpService simulation mode). No real email is sent.
 */
export class AuthenticationWorkflow {
  constructor(private readonly api: HelpTabApiClient) {}

  async requestOtp(email: string): Promise<string> {
    const res = await this.api.sendOtp(email);
    expect(res.status, `send-otp for ${email}: ${JSON.stringify(res.body)}`).toBe(200);
    const otp = res.data.devOtp;
    if (!otp) throw new Error('Backend did not return devOtp — it must run with NODE_ENV=development|test and no RESEND_API_KEY');
    return otp;
  }

  async login(email: string, role: Role = 'CUSTOMER') {
    const otp = await this.requestOtp(email);
    const res = await this.api.verifyOtp(email, otp, role);
    expect(res.status, `verify-otp: ${JSON.stringify(res.body)}`).toBe(200);
    const auth = AuthResponseSchema.parse(res.data);
    this.api.setAuthToken(auth.accessToken);
    return auth;
  }
  loginCustomer(email: string) { return this.login(email, 'CUSTOMER'); }
  loginTechnician(email: string) { return this.login(email, 'TECHNICIAN'); }
}
