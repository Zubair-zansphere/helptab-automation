/** Condition-based polling. Never use fixed sleeps in tests; poll for the condition instead. */
export async function waitUntil<T>(
  condition: () => Promise<T | false | null | undefined> | T | false | null | undefined,
  { timeoutMs = 15_000, intervalMs = 500, message = 'condition' }: { timeoutMs?: number; intervalMs?: number; message?: string } = {},
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const result = await condition();
      if (result) return result as T;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  const suffix = lastError instanceof Error ? ` (last error: ${lastError.message})` : '';
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${message}${suffix}`);
}
