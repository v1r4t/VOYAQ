import { Redis } from "@upstash/redis";

const store = new Map<string, { data: unknown; expires: number }>();

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

export async function memo<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const cached = store.get(key);
  if (cached && Date.now() < cached.expires) {
    return cached.data as T;
  }

  if (redis) {
    try {
      const hit = await redis.get<T>(key);
      if (hit !== null && hit !== undefined) {
        store.set(key, { data: hit, expires: Date.now() + ttlMs });
        return hit;
      }
    } catch {
      // ponytail: any redis error falls through to in-memory + fetch
    }
  }

  const data = await fetcher();
  store.set(key, { data, expires: Date.now() + ttlMs });

  if (redis && data !== null && data !== undefined) {
    try {
      await redis.set(key, data, { ex: Math.max(1, Math.ceil(ttlMs / 1000)) });
    } catch {
      // cache write failure is non-fatal
    }
  }

  return data;
}