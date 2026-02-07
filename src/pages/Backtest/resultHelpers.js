/**
 * Result helper functions for BacktestResults components
 *
 * Shared utility functions extracted from BacktestResults.jsx
 * to support component decomposition.
 */

/**
 * Helper function to determine metric color class based on value thresholds
 * @param {string} metric - The metric name
 * @param {number} value - The metric value
 * @returns {string} - CSS class name (metric-good, metric-bad, metric-neutral, or '')
 */
export function getMetricColorClass(metric, value) {
  if (value === null || value === undefined || isNaN(value)) return ''

  const thresholds = {
    totalReturn: { good: 10, neutral: 0, bad: -5 },
    sharpeRatio: { good: 1.5, neutral: 0.5, bad: 0 },
    winRate: { good: 55, neutral: 45, bad: 35 },
    profitFactor: { good: 1.5, neutral: 1.0, bad: 0.8 },
    maxDrawdown: { good: -10, neutral: -20, bad: -30 }, // Note: negative values, "less negative" is better
    sortinoRatio: { good: 2.0, neutral: 1.0, bad: 0 },
    calmarRatio: { good: 1.0, neutral: 0.5, bad: 0 },
    omegaRatio: { good: 1.5, neutral: 1.0, bad: 0.8 },
    tailRatio: { good: 1.2, neutral: 0.8, bad: 0.5 },
  }

  const t = thresholds[metric]
  if (!t) return ''

  // Special handling for maxDrawdown (negative values - closer to 0 is better)
  if (metric === 'maxDrawdown') {
    const absValue = Math.abs(value)
    if (absValue <= Math.abs(t.good)) return 'metric-good'
    if (absValue <= Math.abs(t.neutral)) return 'metric-neutral'
    if (absValue >= Math.abs(t.bad)) return 'metric-bad'
    return 'metric-neutral'
  }

  // Standard metrics (higher is better)
  if (value >= t.good) return 'metric-good'
  if (value >= t.neutral) return 'metric-neutral'
  if (value <= t.bad) return 'metric-bad'
  return ''
}
