import pg from 'pg';
import { helptabEnv } from '../config/env.config.js';

/**
 * Read-mostly access to the LOCAL test database. Used for assertions the API does not expose
 * (e.g. "exactly one payment exists") and for resolving user ids of synthetic accounts.
 * Refuses to connect to anything that is not localhost.
 */
let pool: pg.Pool | undefined;
function db() {
  const url = new URL(helptabEnv.databaseUrl);
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('test-db helper only runs against a local database');
  pool ??= new pg.Pool({ connectionString: helptabEnv.databaseUrl, max: 2 });
  return pool;
}

export async function query<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db().query(sql, params)).rows as T[];
}

export async function userIdByEmail(email: string): Promise<string | undefined> {
  return (await query<{ id: string }>('select id from users where email = $1', [email]))[0]?.id;
}

export async function countPaymentsForBooking(bookingId: string) {
  return Number((await query<{ c: string }>('select count(*)::int as c from payments where booking_id = $1', [bookingId]))[0].c);
}

export async function countBookingsForCustomerEmail(email: string) {
  return Number((await query<{ c: string }>(
    'select count(*)::int as c from bookings b join customers c on c.id=b.customer_id join users u on u.id=c.user_id where u.email=$1', [email]))[0].c);
}

/** Test-data toggle equivalent to the Admin "active" switch on a sub-service (restored by the caller). */
export async function setServiceActive(name: string, active: boolean) {
  await query('update sub_services set is_active = $2 where name = $1', [name, active]);
}

export async function closeDb() { await pool?.end(); pool = undefined; }
