import type { APIRequestContext } from '@playwright/test';
import type { HelpTabApiClient } from '../api/clients/helptab-api.client.js';
import { PaymentWorkflow } from './payment.workflow.js';

/** Pending-collection settlement: customer pays the unpaid extra charge online (mocked gateway). */
export class CollectionWorkflow {
  private readonly payments: PaymentWorkflow;
  constructor(customerApi: HelpTabApiClient, request: APIRequestContext) {
    this.payments = new PaymentWorkflow(customerApi, request);
  }
  payPendingOnline(bookingId: string) { return this.payments.payExtraCharge(bookingId); }
}
