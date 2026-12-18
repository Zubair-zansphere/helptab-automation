import { expect } from '@playwright/test';
import type { HelpTabApiClient } from '../api/clients/helptab-api.client.js';

/** Technician accepts/rejects the auto-assigned job (technician-authenticated client). */
export class AssignmentWorkflow {
  constructor(private readonly technicianApi: HelpTabApiClient) {}
  async accept(bookingId: string) {
    const res = await this.technicianApi.acceptJob(bookingId);
    expect(res.status, `accept job: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
  async reject(bookingId: string, reason = 'Automation: unavailable') {
    const res = await this.technicianApi.rejectJob(bookingId, reason);
    expect(res.status, `reject job: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.data;
  }
}
