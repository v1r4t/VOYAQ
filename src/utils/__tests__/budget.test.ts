import { describe, it, expect } from "vitest";
import { budgetTarget, median, roundToNearest } from "@/utils/budget";

describe("median", () => {
  it("returns the middle value for an odd count", () => {
    expect(median([3000, 5000, 8000])).toBe(5000);
  });

  it("averages the middle pair for an even count", () => {
    expect(median([4000, 6000])).toBe(5000);
  });

  it("returns 0 for an empty list", () => {
    expect(median([])).toBe(0);
  });
});

describe("roundToNearest", () => {
  it("rounds to the nearest step", () => {
    expect(roundToNearest(5183, 100)).toBe(5200);
    expect(roundToNearest(5149, 100)).toBe(5100);
  });
});

describe("budgetTarget", () => {
  it("uses the median, not the mean", () => {
    expect(budgetTarget([3000, 3000, 15000])).toBe(3000);
  });

  it("rounds the target to a readable number", () => {
    expect(budgetTarget([5183, 5183, 10000])).toBe(5200);
  });

  it("returns 0 when nobody has set a budget", () => {
    expect(budgetTarget([])).toBe(0);
  });
});
