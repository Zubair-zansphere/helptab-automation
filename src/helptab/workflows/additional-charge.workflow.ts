import { expect } from '@playwright/test';
import type { HelpTabApiClient } from '../api/clients/helptab-api.client.js';

export class AdditionalChargeWorkflow {
  constructor(private readonly technicianApi: HelpTabApiClient, private readonly customerApi: HelpTabApiClient) {}
  async request(bookingId: string, amount: number, reason: string) {
    const res = await this.technicianApi.proposeAdditionalCharge(bookingId, amount, reason, reason);
    expect(res.status, `propose charge: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
  async approve(bookingId: string) {
    const res = await this.customerApi.approveRevision(bookingId);
    expect(res.status, `approve: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
  async reject(bookingId: string) {
    const res = await this.customerApi.rejectRevision(bookingId);
    expect(res.status, `reject: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
}
