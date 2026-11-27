import "server-only";

/**
 * Tiny in-process cache for public, read-only data that is expensive to fetch
 * from Supabase (one network round trip per query). Values expire after a
 * short TTL, so content never stays stale for long. Private/user-specific
 * data must NOT be stored here.
 */
type Entry<T> = { value: T; expires: number };
const values = new Map<string, Entry<unknown>>();
const pending = new Map<string, Promise<unknown>>();

export async function ttlMemo<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = values.get(key) as Entry<T> | undefined;
  if (hit && hit.expires > Date.now()) return hit.value;

  const inFlight = pending.get(key) as Promise<T> | undefined;
  if (inFlight) return inFlight;

  const load = loader()
    .then((value) => {
      values.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    })
    .finally(() => pending.delete(key));
  pending.set(key, load);
  return load;
}

export function invalidateMemo(prefix: string): void {
  for (const key of values.keys()) {
    if (key.startsWith(prefix)) values.delete(key);
  }
}
