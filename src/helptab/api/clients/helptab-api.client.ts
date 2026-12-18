import type { APIRequestContext } from '@playwright/test';
import { BaseApiClient } from '../../../shared/api/base-api-client.js';
import { HelpTabEndpoints as E } from '../endpoints/helptab-endpoints.js';
import type { Booking, SubService } from '../schemas/helptab-schemas.js';
import { helptabEnv } from '../../config/env.config.js';
import { acquireOtpSlot, acquireVerifySlot } from '../../support/test-auth.js';

export type Role = 'CUSTOMER' | 'TECHNICIAN';
export type JobStatus = 'EN_ROUTE' | 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

export interface AddressInput {
  label?: string; line1: string; line2?: string; landmark?: string; city: string; state: string;
  pincode: string; latitude: number; longitude: number; isDefault?: boolean;
}

const items = <T>(d: any): T[] => (Array.isArray(d) ? d : d?.items ?? d?.data ?? []);

/** Typed client for the HelpTab backend, grouped by domain. */
export class HelpTabApiClient extends BaseApiClient {
  constructor(request: APIRequestContext, baseUrl = helptabEnv.apiUrl, scope = 'helptab-api') {
    super(request, baseUrl, scope);
  }

  // ── auth ──
  async sendOtp(email: string) {
    await acquireOtpSlot();
    return this.post<{ devOtp?: string; cooldownSeconds: number; expiresInSeconds: number }>(E.auth.sendOtp, { email });
  }
  async verifyOtp(email: string, otp: string, role: Role = 'CUSTOMER') { await acquireVerifySlot(); return this.post<any>(E.auth.verifyOtp, { email, otp, role }); }
  me() { return this.get<any>(E.auth.me); }
  logout(refreshToken?: string) { return this.post<any>(E.auth.logout, refreshToken ? { refreshToken } : {}); }

  // ── customer ──
  getProfile() { return this.get<any>(E.customers.profile); }
  updateProfile(data: { name?: string; email?: string }) { return this.put<any>(E.customers.profile, data); }
  listAddresses() { return this.get<any>(E.customers.addresses); }
  addAddress(a: AddressInput) { return this.post<any>(E.customers.addresses, a); }
  updateAddress(id: string, a: Partial<AddressInput>) { return this.put<any>(E.customers.address(id), a); }

  // ── service areas & catalog ──
  validatePincode(pincode: string) { return this.post<any>(E.serviceAreas.validate, { pincode }); }
  listCategories() { return this.get<any>(E.categories.list); }
  async listServices(): Promise<SubService[]> { return items<SubService>((await this.get<any>(E.services.list)).data); }
  async findService(name: string): Promise<SubService> {
    const s = (await this.listServices()).find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!s) throw new Error(`Service "${name}" not found in catalog`);
    return s;
  }

  // ── bookings ──
  checkTechnicians(subServiceId: string, pincode: string) { return this.get<{ available: boolean; count: number }>(E.bookings.checkTechnicians, { subServiceId, pincode }); }
  availableSlots(subServiceId: string, pincode: string, date: string) { return this.get<string[]>(E.bookings.availableSlots, { subServiceId, pincode, date }); }
  createDraft(b: { subServiceId: string; addressId: string; scheduledDate: string; scheduledSlot: string; description?: string }) { return this.post<{ booking: Booking }>(E.bookings.draft, b); }
  confirmBooking(id: string) { return this.post<{ booking: Booking }>(E.bookings.confirm(id), {}); }
  getBooking(id: string) { return this.get<Booking>(E.bookings.byId(id)); }
  async listBookings(): Promise<Booking[]> { return items<Booking>((await this.get<any>(E.bookings.list)).data); }
  updateIssue(id: string, description: string) { return this.patch<any>(E.bookings.issue(id), { description }); }
  cancelBooking(id: string, reason = 'Automation cancellation') { return this.patch<any>(E.bookings.status(id), { status: 'CANCELLED', reason, cancellationReason: reason }); }
  approveRevision(id: string) { return this.patch<any>(E.bookings.approveRevision(id)); }
  rejectRevision(id: string) { return this.patch<any>(E.bookings.rejectRevision(id)); }
  submitReview(id: string, rating: number, comment?: string) { return this.post<any>(E.bookings.review(id), { rating, comment }); }

  // ── payments ──
  createPaymentOrder(bookingId: string) { return this.post<{ keyId: string; orderId: string; amount: number; payment: any }>(E.payments.createOrder(bookingId), {}); }
  verifyPayment(p: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) { return this.post<any>(E.payments.verify, p); }
  createExtraChargeOrder(bookingId: string) { return this.post<any>(E.payments.extraChargeOrder(bookingId), {}); }
  verifyExtraCharge(p: Record<string, unknown>) { return this.post<any>(E.payments.verifyExtraCharge, p); }
  paymentHistory() { return this.get<any>(E.payments.history); }

  // ── technician ──
  setAvailability(isAvailable: boolean) { return this.patch<any>(E.technicians.availability, { isAvailable }); }
  technicianJobs() { return this.get<any>(E.technicians.jobs); }
  technicianJob(id: string) { return this.get<any>(E.technicians.job(id)); }
  acceptJob(id: string) { return this.patch<any>(E.technicians.acceptJob(id)); }
  rejectJob(id: string, reason: string) { return this.patch<any>(E.technicians.rejectJob(id), { reason }); }
  updateJobStatus(id: string, status: JobStatus, extra: { otp?: string; note?: string } = {}) { return this.patch<any>(E.technicians.jobStatus(id), { status, ...extra }); }
  proposeAdditionalCharge(id: string, amount: number, reason: string, description?: string) { return this.patch<any>(E.technicians.additionalCharge(id), { amount, reason, description }); }
  finalizeAmount(id: string, finalAdditionalAmount: number, paymentMethod: 'ONLINE' | 'CASH' = 'ONLINE') { return this.post<any>(E.technicians.finalizeAmount(id), { finalAdditionalAmount, paymentMethod }); }
  verifyCompletionOtp(id: string, otp: string) { return this.post<any>(E.bookings.verifyCompletionOtp(id), { otp }); }

  // ── admin (precondition setup only: the Admin panel's own endpoints, so the catalog cache is invalidated) ──
  adminUpdateService(id: string, data: { isActive?: boolean }) { return this.patch<any>(E.adminCatalog.service(id), data); }
  async adminListCategories(): Promise<any[]> { return items<any>((await this.get<any>(E.adminCatalog.categories)).data); }
  adminUpdateCategory(id: string, data: { isActive?: boolean }) { return this.patch<any>(E.adminCatalog.category(id), data); }

  // ── notifications ──
  async listNotifications(): Promise<any[]> { return items<any>((await this.get<any>(E.notifications.list)).data); }
}
