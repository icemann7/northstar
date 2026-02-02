/**
 * Rate Limiter Service
 *
 * Provides coordinated rate limiting across market data providers
 * to prevent API throttling and ensure fair resource usage.
 *
 * @module services/rateLimiter
 */

/**
 * Token bucket rate limiter implementation
 * Allows bursts while maintaining average rate limits
 */
export class RateLimiter {
  /**
   * Create a new rate limiter
   * @param {Object} options - Configuration options
   * @param {number} options.requestsPerSecond - Maximum requests per second
   * @param {number} [options.burstSize] - Maximum burst size (defaults to 2x rps)
   * @param {string} [options.name] - Name for debugging
   */
  constructor(options = {}) {
    const { requestsPerSecond = 5, burstSize, name = 'default' } = options

    this.name = name
    this.requestsPerSecond = requestsPerSecond
    this.burstSize = burstSize || requestsPerSecond * 2
    this.tokens = this.burstSize
    this.lastRefill = Date.now()
    this.queue = []
    this.processing = false
  }

  /**
   * Refill tokens based on elapsed time
   * @private
   */
  _refillTokens() {
    const now = Date.now()
    const elapsed = now - this.lastRefill
    const tokensToAdd = (elapsed / 1000) * this.requestsPerSecond

    this.tokens = Math.min(this.burstSize, this.tokens + tokensToAdd)
    this.lastRefill = now
  }

  /**
   * Process queued requests
   * @private
   */
  async _processQueue() {
    if (this.processing || this.queue.length === 0) {
      return
    }

    this.processing = true

    while (this.queue.length > 0) {
      this._refillTokens()

      if (this.tokens >= 1) {
        this.tokens -= 1
        const { resolve, fn } = this.queue.shift()

        try {
          const result = await fn()
          resolve(result)
        } catch (error) {
          // Re-queue on rate limit errors with backoff
          if (error.code === 'RATE_LIMITED' || error.status === 429) {
            const {
              fn: retryFn,
              resolve: retryResolve,
              reject: retryReject,
            } = this.queue.length > 0 ? this.queue[this.queue.length - 1] : {}
            if (retryFn) {
              // Already have a queued item, just wait
            }
            await this._sleep(1000) // Wait 1 second on rate limit
          } else {
            // For other errors, reject immediately
            const item = this.queue.shift()
            if (item) {
              item.reject(error)
            }
          }
        }
      } else {
        // Wait for tokens to refill
        const waitTime = Math.ceil(((1 - this.tokens) / this.requestsPerSecond) * 1000)
        await this._sleep(Math.max(50, waitTime))
      }
    }

    this.processing = false
  }

  /**
   * Sleep helper
   * @private
   * @param {number} ms - Milliseconds to sleep
   */
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Execute a function with rate limiting
   * @param {Function} fn - Async function to execute
   * @returns {Promise<*>} Result of the function
   */
  async execute(fn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject })
      this._processQueue()
    })
  }

  /**
   * Check if limiter has available capacity
   * @returns {boolean} True if requests can be made immediately
   */
  hasCapacity() {
    this._refillTokens()
    return this.tokens >= 1
  }

  /**
   * Get current queue size
   * @returns {number} Number of pending requests
   */
  getQueueSize() {
    return this.queue.length
  }

  /**
   * Clear pending requests
   * @param {Error} [error] - Optional error to reject pending requests with
   */
  clear(error) {
    const pending = this.queue.splice(0, this.queue.length)
    if (error) {
      pending.forEach(({ reject }) => reject(error))
    }
  }

  /**
   * Get limiter statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    this._refillTokens()
    return {
      name: this.name,
      tokens: this.tokens,
      burstSize: this.burstSize,
      requestsPerSecond: this.requestsPerSecond,
      queueSize: this.queue.length,
      processing: this.processing,
    }
  }
}

/**
 * Provider-specific rate limiters with their API limits
 */
export const PROVIDER_LIMITS = {
  alphaVantage: { requestsPerSecond: 0.08, burstSize: 5 }, // 5/min free tier
  yahoo: { requestsPerSecond: 1.67, burstSize: 10 }, // ~100/min
  polygon: { requestsPerSecond: 0.08, burstSize: 5 }, // 5/min free tier
  coingecko: { requestsPerSecond: 0.17, burstSize: 10 }, // 10/min free tier
  binance: { requestsPerSecond: 10, burstSize: 20 }, // 1200/min
  coinbase: { requestsPerSecond: 5, burstSize: 10 }, // Generous limits
}

/**
 * Singleton rate limiters for each provider
 */
const limiters = new Map()

/**
 * Get or create a rate limiter for a provider
 * @param {string} provider - Provider name
 * @returns {RateLimiter} Rate limiter instance
 */
export function getLimiter(provider) {
  if (!limiters.has(provider)) {
    const config = PROVIDER_LIMITS[provider] || { requestsPerSecond: 5, burstSize: 10 }
    limiters.set(provider, new RateLimiter({ ...config, name: provider }))
  }
  return limiters.get(provider)
}

/**
 * Execute a request with provider-specific rate limiting
 * @param {string} provider - Provider name
 * @param {Function} fn - Async function to execute
 * @returns {Promise<*>} Result of the function
 */
export async function rateLimitedRequest(provider, fn) {
  const limiter = getLimiter(provider)
  return limiter.execute(fn)
}

/**
 * Get statistics for all active limiters
 * @returns {Object} Map of provider to stats
 */
export function getAllLimiterStats() {
  const stats = {}
  for (const [provider, limiter] of limiters) {
    stats[provider] = limiter.getStats()
  }
  return stats
}

/**
 * Clear all limiter queues
 * @param {Error} [error] - Optional error to reject pending requests with
 */
export function clearAllLimiters(error) {
  for (const limiter of limiters.values()) {
    limiter.clear(error)
  }
}

/**
 * Coordinated rate limiter for multiple providers
 * Distributes requests across providers based on availability
 */
export class CoordinatedLimiter {
  /**
   * Create a coordinated limiter
   * @param {string[]} providers - Array of provider names in priority order
   */
  constructor(providers) {
    this.providers = providers
    this.lastUsed = new Map()
  }

  /**
   * Execute with automatic provider selection
   * @param {Object} fetchers - Map of provider name to fetch function
   * @returns {Promise<*>} Result from first successful provider
   */
  async executeWithFallback(fetchers) {
    const errors = []

    for (const provider of this.providers) {
      if (!fetchers[provider]) continue

      const limiter = getLimiter(provider)

      // Prefer provider with available capacity
      if (!limiter.hasCapacity()) {
        continue
      }

      try {
        const result = await limiter.execute(fetchers[provider])
        this.lastUsed.set(provider, Date.now())
        return result
      } catch (error) {
        errors.push({ provider, error })
        // Continue to next provider
      }
    }

    // All providers failed or at capacity, try first one anyway
    const fallbackProvider = this.providers[0]
    if (fetchers[fallbackProvider]) {
      const limiter = getLimiter(fallbackProvider)
      return limiter.execute(fetchers[fallbackProvider])
    }

    throw new AggregateError(
      errors.map(e => e.error),
      `All providers failed: ${errors.map(e => `${e.provider}: ${e.error.message}`).join(', ')}`
    )
  }

  /**
   * Get the best available provider
   * @returns {string|null} Provider name or null if all at capacity
   */
  getBestProvider() {
    for (const provider of this.providers) {
      const limiter = getLimiter(provider)
      if (limiter.hasCapacity()) {
        return provider
      }
    }
    return null
  }
}

/**
 * Debounce utility for UI-triggered requests
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
export function debounce(fn, delay) {
  let timeoutId = null

  const debounced = (...args) => {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
    timeoutId = setTimeout(() => {
      fn(...args)
      timeoutId = null
    }, delay)
  }

  debounced.cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
  }

  debounced.flush = (...args) => {
    debounced.cancel()
    fn(...args)
  }

  return debounced
}

/**
 * Throttle utility for continuous streams
 * @param {Function} fn - Function to throttle
 * @param {number} limit - Minimum time between calls in milliseconds
 * @returns {Function} Throttled function
 */
export function throttle(fn, limit) {
  let lastCall = 0
  let timeoutId = null

  const throttled = (...args) => {
    const now = Date.now()

    if (now - lastCall >= limit) {
      lastCall = now
      fn(...args)
    } else if (!timeoutId) {
      timeoutId = setTimeout(
        () => {
          lastCall = Date.now()
          fn(...args)
          timeoutId = null
        },
        limit - (now - lastCall)
      )
    }
  }

  throttled.cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
  }

  return throttled
}

export default RateLimiter
