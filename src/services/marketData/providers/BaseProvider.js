/**
 * Base Market Data Provider
 *
 * Abstract class defining the interface all providers must implement.
 * Includes rate limiting and common utilities.
 */

export class BaseProvider {
  constructor(name, config = {}) {
    this.name = name
    this.lastRequestTime = 0
    this.minRequestInterval = config.minRequestInterval || 500
  }

  /**
   * Get historical OHLCV data
   * @param {string} symbol - Asset symbol (e.g., 'AAPL', 'BTC')
   * @param {string} startDate - Start date in YYYY-MM-DD format
   * @param {string} endDate - End date in YYYY-MM-DD format
   * @param {Object} options - Additional options
   * @param {string} options.assetType - 'stock' or 'crypto'
   * @param {AbortSignal} options.signal - Abort signal for cancellation
   * @returns {Promise<{symbol, assetType, dataSource, startDate, endDate, granularity, data: Array}>}
   */
  async getHistoricalData(symbol, startDate, endDate, options = {}) {
    throw new Error(`getHistoricalData must be implemented by ${this.name}`)
  }

  /**
   * Get real-time quote for a symbol
   * @param {string} symbol - Asset symbol
   * @returns {Promise<{symbol, price, change, changePercent, volume, ...}>}
   */
  async getQuote(symbol) {
    throw new Error(`getQuote must be implemented by ${this.name}`)
  }

  /**
   * Get quotes for multiple symbols
   * @param {string[]} symbols - Array of symbols
   * @returns {Promise<Object<string, Quote>>}
   */
  async getQuotes(symbols) {
    const quotes = {}
    for (const symbol of symbols) {
      try {
        quotes[symbol] = await this.getQuote(symbol)
      } catch (error) {
        console.warn(`[${this.name}] Failed to get quote for ${symbol}:`, error.message)
      }
    }
    return quotes
  }

  /**
   * Search for symbols matching a query
   * @param {string} query - Search query
   * @returns {Promise<Array<{symbol, name, exchange, type}>>}
   */
  async searchSymbols(query) {
    throw new Error(`searchSymbols must be implemented by ${this.name}`)
  }

  /**
   * Check if provider is available and properly configured
   * @returns {boolean}
   */
  isAvailable() {
    return false
  }

  /**
   * Wait for rate limit before making a request
   * Enforces minimum interval between requests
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
  }

  /**
   * Make a rate-limited fetch request
   * @param {string} url - URL to fetch
   * @param {Object} options - Fetch options
   * @returns {Promise<Response>}
   */
  async fetchWithRateLimit(url, options = {}) {
    await this.waitForRateLimit()
    return fetch(url, options)
  }

  /**
   * Normalize OHLCV data to standard format
   * @param {Array} rawData - Raw data from provider
   * @returns {Array<{date, timestamp, open, high, low, close, adjustedClose, volume}>}
   */
  normalizeOHLCV(rawData) {
    // Override in subclasses
    return rawData
  }

  /**
   * Handle common API errors
   * @param {Response} response - Fetch response
   * @param {string} symbol - Symbol being fetched
   * @throws {Error} Descriptive error for common cases
   */
  handleApiError(response, symbol) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(`[${this.name}] API key invalid or unauthorized for ${symbol}`)
    }
    if (response.status === 429) {
      throw new Error(`[${this.name}] Rate limit exceeded. Try again later.`)
    }
    if (response.status === 404) {
      throw new Error(`[${this.name}] Symbol not found: ${symbol}`)
    }
    throw new Error(`[${this.name}] API error ${response.status} for ${symbol}`)
  }
}

export default BaseProvider
