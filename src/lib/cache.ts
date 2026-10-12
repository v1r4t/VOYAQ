import { Redis } from "@upstash/redis";

interface CacheEntry {
  data: unknown;
  expires: number;
}

interface ThrottleWindow {
  count: number;
  resetAt: number;
}

// Bounds keep both maps from growing without limit (memory-exhaustion guard).
const MAX_CACHE_ENTRIES = 500;
const MAX_THROTTLE_ENTRIES = 500;

const store = new Map<string, CacheEntry>();
const throttleStore = new Map<string, ThrottleWindow>();

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

/** Returns a defensive copy so callers mutating the result cannot corrupt the cache. */
function cloneValue<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // fall through to the JSON fallback below
    }
  }
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

function setEntry(key: string, data: unknown, ttlMs: number): void {
  const now = Date.now();
  if (!store.has(key) && store.size >= MAX_CACHE_ENTRIES) {
    for (const [existingKey, entry] of store) {
      if (now >= entry.expires) store.delete(existingKey);
    }
  }
  store.set(key, { data, expires: now + ttlMs });
  // Map preserves insertion order, so dropping the first keys gives FIFO eviction.
  while (store.size > MAX_CACHE_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/**
 * Lightweight fixed-window in-memory throttle.
 * Returns true while the caller is under `limit` calls for `key` within `windowMs`.
 */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const window = throttleStore.get(key);

  if (!window || now >= window.resetAt) {
    if (!throttleStore.has(key) && throttleStore.size >= MAX_THROTTLE_ENTRIES) {
      const oldest = throttleStore.keys().next().value;
      if (oldest !== undefined) throttleStore.delete(oldest);
    }
    throttleStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (window.count >= limit) return false;
  window.count += 1;
  return true;
}

export async function memo<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const cached = store.get(key);
  if (cached && Date.now() < cached.expires) {
    return cloneValue(cached.data as T);
  }

  if (redis) {
    try {
      const hit = await redis.get<T>(key);
      if (hit !== null && hit !== undefined) {
        setEntry(key, hit, ttlMs);
        return cloneValue(hit);
      }
    } catch {
      // any redis error falls through to in-memory + fetch
    }
  }

  const data = await fetcher();
  setEntry(key, data, ttlMs);

  if (redis && data !== null && data !== undefined) {
    try {
      await redis.set(key, data, { ex: Math.max(1, Math.ceil(ttlMs / 1000)) });
    } catch {
      // cache write failure is non-fatal
    }
  }

  return cloneValue(data);
}
