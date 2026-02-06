/**
 * API Helper Utilities
 *
 * Common utilities for handling API calls with timeouts, retries, and error handling.
 */

/**
 * Wraps a promise with a timeout
 * @param {Promise} promise - The promise to wrap
 * @param {number} ms - Timeout in milliseconds (default 5000)
 * @returns {Promise} - Resolves with promise result or rejects with timeout error
 */
export const withTimeout = (promise, ms = 5000) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), ms)),
  ])

/**
 * Wraps an async function with retry logic
 * @param {Function} fn - Async function to retry
 * @param {number} retries - Number of retries (default 2)
 * @param {number} delay - Delay between retries in ms (default 1000)
 * @returns {Promise} - Result of successful call or last error
 */
export const withRetry = async (fn, retries = 2, delay = 1000) => {
  let lastError
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      if (i < retries) {
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }
  throw lastError
}
