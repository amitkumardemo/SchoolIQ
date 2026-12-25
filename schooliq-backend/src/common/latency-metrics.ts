const MAX_SAMPLES = 1000;
const durations: number[] = [];
let totalRequests = 0;
let totalErrors = 0;

export function recordRequestLatency(durationMs: number, isError: boolean): void {
  totalRequests += 1;
  if (isError) totalErrors += 1;
  durations.push(durationMs);
  if (durations.length > MAX_SAMPLES) {
    durations.shift();
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx] * 100) / 100;
}

export function getLatencySnapshot() {
  const sorted = [...durations].sort((a, b) => a - b);
  return {
    sampleCount: sorted.length,
    totalRequests,
    totalErrors,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
  };
}
