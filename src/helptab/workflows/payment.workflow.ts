import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import type { HelpTabApiClient } from '../api/clients/helptab-api.client.js';
import { helptabEnv } from '../config/env.config.js';

export type MockPaymentOutcome = 'captured' | 'failed';

/**
 * Payment via the LOCAL RAZORPAY MOCK (tools/razorpay-mock). This exercises the backend's
 * create-order → checkout-signature → verify → capture path. It is a MOCKED integration:
 * the native Razorpay checkout inside the app is not exercised and no money moves.
 */
export class PaymentWorkflow {
  constructor(private readonly api: HelpTabApiClient, private readonly request: APIRequestContext) {}

  private sign(orderId: string, paymentId: string) {
    if (!helptabEnv.razorpayKeySecret) throw new Error('RAZORPAY_KEY_SECRET (mock backend secret) is not set');
    return createHmac('sha256', helptabEnv.razorpayKeySecret).update(`${orderId}|${paymentId}`).digest('hex');
  }

  async simulateGatewayPayment(orderId: string, status: MockPaymentOutcome = 'captured', amount?: number) {
    const res = await this.request.post(`${helptabEnv.razorpayMockUrl}/__simulate/pay`, { data: { orderId, status, amount } });
    expect(res.ok(), 'razorpay mock /__simulate/pay').toBeTruthy();
    return (await res.json()).paymentId as string;
  }

  /** Booking must be CONFIRMED (slot reserved). Returns the verify response. */
  async payForBooking(bookingId: string) {
    const order = await this.api.createPaymentOrder(bookingId);
    expect(order.status, `create-order: ${JSON.stringify(order.body)}`).toBe(201);
    const paymentId = await this.simulateGatewayPayment(order.data.orderId);
    const verify = await this.api.verifyPayment({
      razorpayOrderId: order.data.orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: this.sign(order.data.orderId, paymentId),
    });
    expect(verify.status, `verify: ${JSON.stringify(verify.body)}`).toBe(201);
    return { orderId: order.data.orderId, paymentId, verify: verify.data };
  }

  /** Creates the order then reports a declined payment (no verify call succeeds). */
  async declinePaymentForBooking(bookingId: string) {
    const order = await this.api.createPaymentOrder(bookingId);
    expect(order.status).toBe(201);
    const paymentId = await this.simulateGatewayPayment(order.data.orderId, 'failed');
    return { orderId: order.data.orderId, paymentId };
  }

  /** Online payment of a pending extra charge (Pending Collection). */
  async payExtraCharge(bookingId: string) {
    const order = await this.api.createExtraChargeOrder(bookingId);
    expect(order.status, `extra-charge-order: ${JSON.stringify(order.body)}`).toBe(201);
    const orderId = order.data.orderId ?? order.data.razorpayOrderId;
    const paymentId = await this.simulateGatewayPayment(orderId, 'captured', order.data.amount);
    const verify = await this.api.verifyExtraCharge({
      bookingId,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: this.sign(orderId, paymentId),
    });
    expect(verify.status, `verify-extra-charge: ${JSON.stringify(verify.body)}`).toBeLessThan(300);
    return verify.data;
  }
}
