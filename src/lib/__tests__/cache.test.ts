import { describe, it, expect, vi, afterEach } from "vitest";
import { memo, allow } from "@/lib/cache";

function uniqueKey(prefix: string): string {
  return `${prefix}:${Date.now()}:${Math.random()}`;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("memo", () => {
  it("returns a defensive clone so callers cannot corrupt the cache", async () => {
    const key = uniqueKey("clone");
    const fetcher = vi.fn(async () => ({ nested: { value: 1 }, list: [1, 2, 3] }));

    const first = await memo(key, 60_000, fetcher);
    first.nested.value = 999;
    first.list.push(4);

    const second = await memo(key, 60_000, fetcher);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(second).not.toBe(first);
    expect(second).toEqual({ nested: { value: 1 }, list: [1, 2, 3] });
  });

  it("does not hand out the fetcher's own object reference", async () => {
    const key = uniqueKey("fresh-clone");
    const source = { value: 1 };
    const fetcher = vi.fn(async () => source);

    const first = await memo(key, 60_000, fetcher);
    expect(first).not.toBe(source);

    first.value = 42;
    const second = await memo(key, 60_000, fetcher);
    expect(second.value).toBe(1);
  });
});

describe("memo bounded eviction", () => {
  it("evicts the oldest entries once the cache cap is exceeded", async () => {
    const prefix = uniqueKey("evict");
    const fetchers = new Map<string, () => Promise<{ i: number }>>();

    for (let i = 0; i < 600; i++) {
      const fetcher = vi.fn(async () => ({ i }));
      fetchers.set(`${prefix}:${i}`, fetcher);
      await memo(`${prefix}:${i}`, 60_000, fetcher);
    }

    // The earliest key was evicted, so its fetcher runs a second time.
    await memo(`${prefix}:0`, 60_000, fetchers.get(`${prefix}:0`)!);
    expect(fetchers.get(`${prefix}:0`)!).toHaveBeenCalledTimes(2);

    // The most recent key is still cached, so its fetcher is not called again.
    await memo(`${prefix}:599`, 60_000, fetchers.get(`${prefix}:599`)!);
    expect(fetchers.get(`${prefix}:599`)!).toHaveBeenCalledTimes(1);
  });
});

describe("allow", () => {
  it("blocks calls once the limit is reached and resets after the window", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    const key = uniqueKey("throttle");
    expect(allow(key, 2, 1000)).toBe(true);
    expect(allow(key, 2, 1000)).toBe(true);
    expect(allow(key, 2, 1000)).toBe(false);

    vi.setSystemTime(1500);
    expect(allow(key, 2, 1000)).toBe(true);
  });
});
