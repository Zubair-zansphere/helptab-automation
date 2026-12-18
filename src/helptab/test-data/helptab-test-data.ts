import { uniqueEmail } from '../../shared/utils/data-generator.js';
import { helptabEnv } from '../config/env.config.js';
import type { AddressInput } from '../api/clients/helptab-api.client.js';

/**
 * Pilot scope. NOTE: the workbook states a Fan Repair base price of Rs 249; the seeded backend
 * catalogue has Rs 299. Price assertions always read the configured price from the API
 * (the source of truth the Admin sets) — see DEFECTS / data-mismatch notes.
 */
export const PILOT_SCOPE = {
  pincode: '600099',
  unsupportedPincode: '600001',
  area: 'Kolathur, Chennai',
  category: 'Electrical',
  service: 'Fan Repair',
  documentedBasePrice: 249,
  latitude: helptabEnv.pilotLatitude,
  longitude: helptabEnv.pilotLongitude,
} as const;

export const pilotAddress = (overrides: Partial<AddressInput> = {}): AddressInput => ({
  label: 'Home',
  line1: '12 Kolathur Main Rd',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: PILOT_SCOPE.pincode,
  latitude: PILOT_SCOPE.latitude,
  longitude: PILOT_SCOPE.longitude,
  isDefault: true,
  ...overrides,
});

/** Local midnight `days` from today (the slot picker's date chips are local dates). */
export const dayFromToday = (days: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d; };

/** API slot "09:00-11:00" → the app's label "9:00 AM - 11:00 AM". */
export function slotLabel(apiSlot: string) {
  const fmt = (hm: string) => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const [a, b] = apiSlot.split('-');
  return `${fmt(a)} - ${fmt(b)}`;
}

export interface TestCustomer { email: string; name: string }
export const createTestCustomer = (): TestCustomer => ({
  email: uniqueEmail(helptabEnv.testEmailDomain),
  name: 'QA Customer',
});
