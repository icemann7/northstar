/**
 * Base News Provider
 * Abstract class defining the interface all news providers must implement.
 * Includes rate limiting and common utilities.
 */

export class BaseNewsProvider {
  constructor(name, config = {}) {
    this.name = name
    this.lastRequestTime = 0
    this.minRequestInterval = config.minRequestInterval || 1000
    this.requestCount = 0
    this.dailyLimit = config.dailyLimit || Infinity
  }

  /**
   * Fetch general market news
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of normalized news items
   */
  async fetchNews(options = {}) {
    throw new Error(`fetchNews must be implemented by ${this.name}`)
  }

  /**
   * Fetch news for a specific symbol
   * @param {string} symbol - Stock or crypto symbol
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of normalized news items
   */
  async fetchSymbolNews(symbol, options = {}) {
    throw new Error(`fetchSymbolNews must be implemented by ${this.name}`)
  }

  /**
   * Check if provider is available and properly configured
   * @returns {boolean}
   */
  isAvailable() {
    return false
  }

  /**
   * Check if daily request limit has been reached
   * @returns {boolean}
   */
  hasReachedDailyLimit() {
    return this.requestCount >= this.dailyLimit
  }

  /**
   * Wait for rate limit before making a request
   */
  async waitForRateLimit() {
    const now = Date.now()
    const elapsed = now - this.lastRequestTime
    if (elapsed < this.minRequestInterval) {
      await new Promise(resolve =>
        setTimeout(resolve, this.minRequestInterval - elapsed)
      )
    }
    this.lastRequestTime = Date.now()
    this.requestCount++
  }

  /**
   * Make a rate-limited fetch request
   * @param {string} url - URL to fetch
   * @param {Object} options - Fetch options
   * @returns {Promise<Response>}
   */
  async fetchWithRateLimit(url, options = {}) {
    if (this.hasReachedDailyLimit()) {
      throw new Error(`[${this.name}] Daily request limit reached`)
    }
    await this.waitForRateLimit()
    return fetch(url, options)
  }

  /**
   * Handle common API errors
   * @param {Response} response - Fetch response
   * @throws {Error} Descriptive error for common cases
   */
  handleApiError(response) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(`[${this.name}] API key invalid or unauthorized`)
    }
    if (response.status === 426) {
      throw new Error(`[${this.name}] API upgrade required (free tier limit)`)
    }
    if (response.status === 429) {
      throw new Error(`[${this.name}] Rate limit exceeded. Try again later.`)
    }
    throw new Error(`[${this.name}] API error: ${response.status}`)
  }

  /**
   * Reset daily request counter
   */
  resetDailyCounter() {
    this.requestCount = 0
  }
}

export default BaseNewsProvider
