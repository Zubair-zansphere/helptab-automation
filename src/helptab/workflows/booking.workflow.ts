import { expect } from '@playwright/test';
import type { AddressInput, HelpTabApiClient } from '../api/clients/helptab-api.client.js';
import { BookingSchema, ServiceabilitySchema, type Booking } from '../api/schemas/helptab-schemas.js';
import { futureIsoDate } from '../../shared/utils/data-generator.js';
import { waitUntil } from '../../shared/utils/wait.js';
import { PILOT_SCOPE, pilotAddress } from '../test-data/helptab-test-data.js';

/** Customer-side booking set-up through the API (used as preconditions for UI tests). */
export class BookingWorkflow {
  constructor(private readonly api: HelpTabApiClient) {}

  async checkServiceability(pincode: string) {
    const res = await this.api.validatePincode(pincode);
    expect(res.status).toBe(201);
    return ServiceabilitySchema.parse(res.data);
  }

  async addAddress(input: Partial<AddressInput> = {}) {
    const res = await this.api.addAddress({ ...pilotAddress(), ...input });
    expect(res.status, `add address: ${JSON.stringify(res.body)}`).toBe(201);
    return res.data as { id: string } & AddressInput;
  }

  /** First free slot for the service on the given day offset. */
  async firstFreeSlot(subServiceId: string, dayOffset = 1): Promise<{ date: string; slot: string }> {
    for (let d = dayOffset; d < dayOffset + 7; d++) {
      const date = futureIsoDate(d);
      const res = await this.api.availableSlots(subServiceId, PILOT_SCOPE.pincode, date);
      if (res.ok && res.data.length) return { date, slot: res.data[0] };
    }
    throw new Error('No free slot in the next 7 days');
  }

  /**
   * Local date of the first day (from tomorrow) with a free slot for the service. Tests share one seeded technician,
   * so earlier tests can fill tomorrow; UI tests that need a bookable slot use this instead of a fixed day.
   */
  async firstFreeDay(serviceName: string = PILOT_SCOPE.service): Promise<Date> {
    const service = await this.api.findService(serviceName);
    const { date } = await this.firstFreeSlot(service.id);
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  async createConfirmedBooking(opts: { addressId?: string; serviceName?: string; date?: string; slot?: string } = {}): Promise<Booking> {
    const service = await this.api.findService(opts.serviceName ?? PILOT_SCOPE.service);
    const addressId = opts.addressId ?? (await this.addAddress()).id;
    const free = opts.date && opts.slot ? { date: opts.date, slot: opts.slot } : await this.firstFreeSlot(service.id);
    const draft = await this.api.createDraft({ subServiceId: service.id, addressId, scheduledDate: free.date, scheduledSlot: free.slot });
    expect(draft.status, `draft: ${JSON.stringify(draft.body)}`).toBe(201);
    const confirmed = await this.api.confirmBooking(draft.data.booking.id);
    expect(confirmed.status, `confirm: ${JSON.stringify(confirmed.body)}`).toBe(201);
    return BookingSchema.passthrough().parse(confirmed.data.booking) as Booking;
  }

  async getBooking(id: string): Promise<Booking> {
    const res = await this.api.getBooking(id);
    expect(res.status).toBe(200);
    return res.data;
  }

  /** 45 s default: backend caches customer booking reads for 30 s and does not invalidate on auto-assignment (DEF-003). */
  waitForStatus(id: string, statuses: string[], timeoutMs = 45_000) {
    return waitUntil(async () => {
      const b = await this.getBooking(id);
      return statuses.includes(b.status) ? b : false;
    }, { timeoutMs, message: `booking ${id} status in [${statuses}]` });
  }
}
