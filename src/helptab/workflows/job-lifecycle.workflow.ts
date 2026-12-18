import { expect } from '@playwright/test';
import type { HelpTabApiClient, JobStatus } from '../api/clients/helptab-api.client.js';
import { OTPWorkflow } from './otp.workflow.js';

/** Drives the technician side of a job via the API so customer-app screens can be verified. */
export class JobLifecycleWorkflow {
  private readonly otp: OTPWorkflow;
  constructor(private readonly technicianApi: HelpTabApiClient, customerApi: HelpTabApiClient) {
    this.otp = new OTPWorkflow(customerApi);
  }

  async setStatus(bookingId: string, status: JobStatus, extra: { otp?: string } = {}) {
    const res = await this.technicianApi.updateJobStatus(bookingId, status, extra);
    expect(res.status, `job status ${status}: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
  enRoute(id: string) { return this.setStatus(id, 'EN_ROUTE'); }
  arrive(id: string) { return this.setStatus(id, 'ARRIVED'); }
  async startWithOtp(id: string) { return this.setStatus(id, 'IN_PROGRESS', { otp: await this.otp.startOtp(id) }); }

  /** Technician swipes "complete" and declares the final additional amount. */
  async finalize(id: string, finalAdditionalAmount: number, paymentMethod: 'ONLINE' | 'CASH' = 'ONLINE') {
    const res = await this.technicianApi.finalizeAmount(id, finalAdditionalAmount, paymentMethod);
    expect(res.status, `finalize: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
  async completeWithOtp(id: string, otp?: string) {
    const code = otp ?? (await this.otp.completionOtp(id));
    const res = await this.technicianApi.verifyCompletionOtp(id, code);
    expect(res.status, `verify completion otp: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
}
