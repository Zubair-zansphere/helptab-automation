const SENSITIVE_KEYS = new Set([
  'password', 'otp', 'devotp', 'token', 'accesstoken', 'refreshtoken', 'authorization',
  'secret', 'apikey', 'pin', 'razorpaysignature',
]);

/** Recursively replaces values of sensitive keys with "***". */
export function redactSensitive<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => redactSensitive(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? '***' : redactSensitive(v);
    }
    return out as T;
  }
  return value;
}

type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = ORDER[(process.env.LOG_LEVEL as Level) ?? 'info'] ?? 20;

export class Logger {
  constructor(private readonly scope: string) {}
  private log(level: Level, message: string, meta?: unknown) {
    if (ORDER[level] < threshold) return;
    const line = `${new Date().toISOString()} [${level.toUpperCase()}] [${this.scope}] ${message}`;
    const payload = meta === undefined ? '' : ` ${JSON.stringify(redactSensitive(meta))}`;
    (level === 'error' ? console.error : console.log)(line + payload);
  }
  debug(m: string, meta?: unknown) { this.log('debug', m, meta); }
  info(m: string, meta?: unknown) { this.log('info', m, meta); }
  warn(m: string, meta?: unknown) { this.log('warn', m, meta); }
  error(m: string, meta?: unknown) { this.log('error', m, meta); }
}
