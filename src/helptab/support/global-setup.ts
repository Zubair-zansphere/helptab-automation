import { query, closeDb } from './test-db.js';
import { helptabEnv } from '../config/env.config.js';

/**
 * Runs once before the suite. Retires non-terminal bookings that belong to SYNTHETIC test customers
 * (email domain HELPTAB_TEST_EMAIL_DOMAIN) so leftover bookings never occupy the single pilot
 * technician's slots. Local test DB only (enforced in test-db). Real customer data is never touched.
 */
export default async function globalSetup() {
  const rows = await query<{ n: number }>(
    `with t as (
       update bookings b set status = 'CANCELLED', updated_at = now()
       from customers c join users u on u.id = c.user_id
       where b.customer_id = c.id and u.email like $1
         and b.status not in ('COMPLETED','CANCELLED','FAILED','PENDING_COLLECTION')
       returning b.id)
     select count(*)::int as n from t`,
    [`%@${helptabEnv.testEmailDomain}`],
  );
  console.log(`[global-setup] retired ${rows[0].n} leftover synthetic bookings`);
  await closeDb();
}
