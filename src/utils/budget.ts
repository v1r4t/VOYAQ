export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

export function roundToNearest(value: number, step = 100): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/**
 * The product promise is a median per-person target, not an average. Rounding
 * keeps the number readable (₹5,200 rather than ₹5,183.33).
 */
export function budgetTarget(values: number[]): number {
  if (values.length === 0) return 0;
  return roundToNearest(median(values), 100);
}
