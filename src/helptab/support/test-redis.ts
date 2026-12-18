import { createConnection } from 'node:net';
import { helptabEnv } from '../config/env.config.js';

/**
 * Minimal RESP client for the LOCAL test Redis. Used only to simulate time passing for OTPs
 * (making `otp:{email}` lapse now instead of waiting its 300 s TTL). Refuses non-local hosts.
 */
export function redisCommand(...args: string[]): Promise<string> {
  const url = new URL(helptabEnv.redisUrl);
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('test-redis helper only runs against a local Redis');
  const payload = `*${args.length}\r\n` + args.map((a) => `$${Buffer.byteLength(a)}\r\n${a}\r\n`).join('');
  return new Promise((resolve, reject) => {
    const sock = createConnection({ host: url.hostname, port: Number(url.port || 6379) }, () => sock.write(payload));
    let buf = '';
    sock.on('data', (d) => { buf += d.toString(); if (buf.endsWith('\r\n')) { sock.end(); resolve(buf.trim()); } });
    sock.on('error', reject);
    sock.setTimeout(5_000, () => { sock.destroy(); reject(new Error('redis timeout')); });
  });
}

/** Lets the active login OTP for `email` lapse now, exactly as its TTL running out would. */
export async function lapseLoginOtp(email: string) { return redisCommand('PEXPIRE', `otp:${email.toLowerCase()}`, '1'); }
export async function loginOtpTtl(email: string) { return Number((await redisCommand('TTL', `otp:${email.toLowerCase()}`)).replace(/^:/, '')); }

/**
 * In development mode the backend also keeps the plaintext OTP (`dev_otp:{email}`) and returns it to
 * the app, which auto-fills and auto-submits it. Letting that copy lapse (the real, hashed OTP is
 * untouched) makes the app behave like production: the user must type the code.
 */
export async function suppressDevOtpAutofill(email: string) { return redisCommand('PEXPIRE', `dev_otp:${email.toLowerCase()}`, '1'); }
