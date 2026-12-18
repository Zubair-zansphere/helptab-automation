import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
// .env.test (if present) wins over .env; real environment variables win over both.
for (const file of ['.env.test', '.env']) {
  const p = resolve(root, file);
  if (existsSync(p)) dotenv.config({ path: p, override: false });
}

export function requireEnvValue(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}. See .env.example.`);
  return v;
}

const env = (name: string, fallback: string) => process.env[name] ?? fallback;

export const helptabEnv = {
  projectRoot: root,
  apiUrl: env('HELPTAB_API_URL', 'http://localhost:3000/api/v1'),
  deviceApiUrl: env('HELPTAB_DEVICE_API_URL', 'http://10.0.2.2:3000/api/v1'),
  adminUrl: env('HELPTAB_ADMIN_URL', 'http://localhost:3001'),
  technicianEmail: env('HELPTAB_TECHNICIAN_EMAIL', 'technician@fixhub.in'),
  /** Seeded admin — used only to set Admin-side preconditions (e.g. a service inactive) with a minted token. */
  adminEmail: env('HELPTAB_ADMIN_EMAIL', 'admin@fixhub.in'),
  testEmailDomain: env('HELPTAB_TEST_EMAIL_DOMAIN', 'example.test'),
  razorpayMockUrl: env('RAZORPAY_MOCK_URL', 'http://localhost:4010'),
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
  razorpaySandbox: env('HELPTAB_RAZORPAY_SANDBOX', 'false') === 'true',
  appiumUrl: env('APPIUM_URL', 'http://127.0.0.1:4723'),
  androidUdid: env('ANDROID_UDID', 'emulator-5554'),
  customerApkPath: resolve(root, env('CUSTOMER_APK_PATH', './apps/helptab-customer.apk')),
  customerAppPackage: env('CUSTOMER_APP_PACKAGE', 'com.fixhub.fixhub_customer'),
  customerAppActivity: env('CUSTOMER_APP_ACTIVITY', '.MainActivity'),
  pilotLatitude: Number(env('PILOT_LATITUDE', '13.1236')),
  pilotLongitude: Number(env('PILOT_LONGITUDE', '80.2117')),
  databaseUrl: env('HELPTAB_DATABASE_URL', 'postgresql://fixhub@localhost:5432/fixhub_dev'),
  redisUrl: env('HELPTAB_REDIS_URL', 'redis://localhost:6379'),
  // Pilot defaults
  pilotPincode: '600099',
  pilotArea: 'Kolathur, Chennai',
  pilotService: 'Fan Repair',
} as const;
