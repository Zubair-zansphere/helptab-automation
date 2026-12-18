import { createHmac } from 'node:crypto';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { helptabEnv } from '../config/env.config.js';

/**
 * Mints short-lived access tokens for EXISTING users of the LOCAL test backend, signed with that
 * backend's JWT_ACCESS_SECRET (HELPTAB_JWT_ACCESS_SECRET). Used only for API-side preconditions so
 * tests do not exhaust the backend's 3/min send-otp throttle. Real OTP login is still covered by
 * the authentication tests. Never point this at a shared or production backend.
 */
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

export function mintAccessToken(userId: string, ttlSeconds = 900): string {
  const secret = process.env.HELPTAB_JWT_ACCESS_SECRET;
  if (!secret) throw new Error('HELPTAB_JWT_ACCESS_SECRET is not set (local test backend secret)');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ sub: userId, iat: now, exp: now + ttlSeconds });
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}

/**
 * Cross-worker gates for the backend's per-IP auth throttles (send-otp: 3 / 60 s, verify-otp: 5 / 60 s).
 * The emulator reaches the backend from the same host IP, so app-initiated requests are gated too.
 * Waits (condition-based) until a slot is free, then records the request.
 */
async function acquireSlot(name: string, limit: number, windowMs = 61_000): Promise<void> {
  const file = resolve(helptabEnv.projectRoot, `test-results/.${name}-gate.json`);
  mkdirSync(resolve(helptabEnv.projectRoot, 'test-results'), { recursive: true });
  for (;;) {
    const now = Date.now();
    const stamps: number[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).filter((t: number) => now - t < windowMs) : [];
    if (stamps.length < limit) {
      stamps.push(now);
      writeFileSync(file, JSON.stringify(stamps));
      return;
    }
    const waitMs = windowMs - (now - Math.min(...stamps)) + 50;
    await new Promise((r) => setTimeout(r, Math.max(250, waitMs)));
  }
}
export const acquireOtpSlot = () => acquireSlot('otp', 3);
export const acquireVerifySlot = () => acquireSlot('verify', 5);
