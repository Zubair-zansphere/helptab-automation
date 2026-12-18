import { randomBytes } from 'node:crypto';

export const uniqueId = (prefix = 'ht') => `${prefix}${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;

/** Synthetic Indian mobile in the 9xxxxxxxxx range — never sent to a real SMS gateway. */
export const uniqueSyntheticPhone = () => `9${String(Date.now()).slice(-5)}${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}`;

export const uniqueEmail = (domain = 'example.test', prefix = 'qa.customer') => `${prefix}.${uniqueId('')}@${domain}`;

/** YYYY-MM-DD, `days` from today (local date). */
export function futureIsoDate(days = 1): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
