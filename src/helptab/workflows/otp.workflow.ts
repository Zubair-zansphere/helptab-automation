import type { HelpTabApiClient } from '../api/clients/helptab-api.client.js';

/** Reads the customer-visible start / completion OTPs from the booking (customer client). */
export class OTPWorkflow {
  constructor(private readonly customerApi: HelpTabApiClient) {}
  async startOtp(bookingId: string): Promise<string> {
    const b = (await this.customerApi.getBooking(bookingId)).data;
    if (!b.startOtp) throw new Error(`Booking ${bookingId} has no start OTP (status ${b.status})`);
    return b.startOtp;
  }
  async completionOtp(bookingId: string): Promise<string> {
    const b = (await this.customerApi.getBooking(bookingId)).data;
    if (!b.completionOtp) throw new Error(`Booking ${bookingId} has no completion OTP visible (status ${b.status})`);
    return b.completionOtp;
  }
}
