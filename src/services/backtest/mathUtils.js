/**
 * Consolidated math utility functions for backtest calculations.
 *
 * These are the canonical implementations of mean, standard deviation,
 * correlation, and covariance used across all backtest service modules.
 * Do NOT duplicate these functions elsewhere -- import from this file.
 *
 * NOTE: indicators.js has its own standardDeviation(prices, period) for
 * rolling calculations over price arrays. That is a different function
 * with a different signature and purpose -- do not consolidate it here.
 */

/**
 * Calculate the arithmetic mean of an array of numbers.
 *
 * @param {number[]} values - Array of numeric values
 * @returns {number} Arithmetic mean, or 0 for empty/null input
 */
export function mean(values) {
  if (!values || values.length === 0) return 0
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

/**
 * Calculate the population standard deviation of an array of numbers.
 *
 * Uses population variance (divides by N, not N-1) to match the existing
 * behavior across the codebase and passing test expectations.
 *
 * @param {number[]} values - Array of numeric values
 * @returns {number} Population standard deviation, or 0 for < 2 values
 */
export function standardDeviation(values) {
  if (!values || values.length < 2) return 0
  const avg = mean(values)
  const squaredDiffs = values.map(v => (v - avg) ** 2)
  const avgSquaredDiff = squaredDiffs.reduce((sum, v) => sum + v, 0) / values.length
  return Math.sqrt(avgSquaredDiff)
}

/**
 * Calculate the Pearson correlation coefficient between two arrays.
 *
 * Returns a raw (unrounded) value in the range [-1, 1].
 * Callers that need rounding should apply Number(result.toFixed(N)) themselves.
 *
 * @param {number[]} arr1 - First numeric array
 * @param {number[]} arr2 - Second numeric array
 * @returns {number} Correlation coefficient, or 0 for invalid/insufficient input
 */
export function correlation(arr1, arr2) {
  if (!arr1 || !arr2 || arr1.length !== arr2.length || arr1.length < 2) return 0

  const n = arr1.length
  const mean1 = mean(arr1)
  const mean2 = mean(arr2)

  let cov = 0
  let var1 = 0
  let var2 = 0

  for (let i = 0; i < n; i++) {
    const d1 = arr1[i] - mean1
    const d2 = arr2[i] - mean2
    cov += d1 * d2
    var1 += d1 * d1
    var2 += d2 * d2
  }

  const den = Math.sqrt(var1 * var2)
  return den === 0 ? 0 : cov / den
}

/**
 * Calculate the sample covariance between two arrays.
 *
 * Uses sample covariance (divides by N-1) to match the existing
 * implementation in portfolio.js.
 *
 * When arrays differ in length, only the overlapping prefix is used.
 *
 * @param {number[]} x - First numeric array
 * @param {number[]} y - Second numeric array
 * @returns {number} Sample covariance, or 0 for invalid/insufficient input
 */
export function covariance(x, y) {
  if (!x || !y || x.length < 2 || y.length < 2) return 0

  const n = Math.min(x.length, y.length)
  const xSlice = x.slice(0, n)
  const ySlice = y.slice(0, n)

  const xMean = mean(xSlice)
  const yMean = mean(ySlice)

  let sum = 0
  for (let i = 0; i < n; i++) {
    sum += (xSlice[i] - xMean) * (ySlice[i] - yMean)
  }

  return sum / (n - 1)
}
