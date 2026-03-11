export function clampInt(value: number, min: number, max: number, fallback?: number): number {
  if (Number.isNaN(value)) return fallback ?? min;
  return Math.min(Math.max(value, min), max);
}