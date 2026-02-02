/**
 * Options Data Service
 *
 * Centralized service for fetching options data from configured provider.
 * Supports Tradier, Polygon, and mock data fallback.
 *
 * Provider is selected via VITE_OPTIONS_PROVIDER env var:
 * - 'tradier' - Uses Tradier API (requires VITE_TRADIER_API_KEY)
 * - 'polygon' - Uses Polygon API (requires VITE_POLYGON_API_KEY)
 * - 'mock' (default) - Uses simulated Black-Scholes data
 */

import { TradierProvider } from '../marketData/providers/TradierProvider'
import { getOptionsProvider, TRADIER_CONFIG } from '../marketData/config'
import {
  blackScholes,
  calculateGreeks,
  daysToYears,
  daysToExpiration
} from './optionsPricing'

class OptionsDataService {
  constructor() {
    this.provider = null
    this.providerName = getOptionsProvider()
    this.lastDataSource = 'mock' // Track actual data source used in last request
    console.log('[OptionsData] Initializing with provider:', this.providerName)
    console.log('[OptionsData] TRADIER_CONFIG.isConfigured:', TRADIER_CONFIG.isConfigured)
    console.log('[OptionsData] TRADIER_CONFIG.apiKey exists:', !!TRADIER_CONFIG.apiKey)
    this._initProvider()
  }

  _initProvider() {
    switch (this.providerName) {
      case 'tradier':
        if (TRADIER_CONFIG.isConfigured) {
          this.provider = new TradierProvider()
          console.log('[OptionsData] ✅ Using Tradier provider')
        } else {
          console.warn('[OptionsData] ❌ Tradier selected but not configured, using mock')
          console.warn('[OptionsData] Check that VITE_TRADIER_API_KEY is set in .env')
          this.provider = null
        }
        break
      case 'polygon':
        // Future: PolygonOptionsProvider
        console.warn('[OptionsData] Polygon options not yet implemented, using mock')
        this.provider = null
        break
      case 'mock':
      default:
        console.log('[OptionsData] Using mock/simulated data')
        this.provider = null
    }
  }

  /**
   * Check if using live data from an API
   * @returns {boolean}
   */
  isLiveData() {
    return this.provider?.isAvailable() || false
  }

  /**
   * Get the current provider name
   * @returns {string}
   */
  getProviderName() {
    if (this.provider?.isAvailable()) {
      return this.providerName
    }
    return 'mock'
  }

  /**
   * Get the actual data source used in the last request
   * This reflects whether live data was successfully fetched or mock was used
   * @returns {string} 'live' or 'mock'
   */
  getLastDataSource() {
    return this.lastDataSource
  }

  /**
   * Get available expiration dates for a symbol
   * @param {string} symbol - Stock symbol
   * @returns {Promise<string[]>} Array of expiration dates (YYYY-MM-DD)
   */
  async getExpirations(symbol) {
    if (this.provider?.isAvailable()) {
      try {
        const expirations = await this.provider.getExpirations(symbol)
        if (expirations && expirations.length > 0) {
          this.lastDataSource = 'live'
          return expirations
        }
      } catch (error) {
        console.warn('[OptionsData] ❌ Failed to get expirations:', error.message)
        console.warn('[OptionsData] Full error:', error)
      }
    }
    this.lastDataSource = 'mock'
    return this._getMockExpirations()
  }

  /**
   * Get options chain data for a symbol and expiration
   * @param {string} symbol - Stock symbol
   * @param {string} expiration - Expiration date (YYYY-MM-DD)
   * @param {number} underlyingPrice - Current underlying price (for mock fallback)
   * @returns {Promise<{data: Array, dataSource: string}>} Options chain data with source indicator
   */
  async getOptionsChain(symbol, expiration, underlyingPrice) {
    if (this.provider?.isAvailable()) {
      try {
        const result = await this.provider.getOptionsChain(symbol, expiration)
        if (result && result.data && result.data.length > 0) {
          this.lastDataSource = 'live'
          return { data: result.data, dataSource: 'live' }
        }
      } catch (error) {
        console.warn('[OptionsData] ❌ Chain fetch failed, using mock:', error.message)
        console.warn('[OptionsData] Full error:', error)
      }
    }
    this.lastDataSource = 'mock'
    return { data: this._getMockChain(underlyingPrice, expiration), dataSource: 'mock' }
  }

  /**
   * Get underlying stock quote
   * @param {string} symbol - Stock symbol
   * @returns {Promise<Object|null>} Quote data or null
   */
  async getQuote(symbol) {
    if (this.provider?.isAvailable()) {
      try {
        return await this.provider.getQuote(symbol)
      } catch (error) {
        console.warn('[OptionsData] Quote failed:', error.message)
      }
    }
    return null
  }

  /**
   * Generate mock expiration dates (weekly expirations for next 12 weeks)
   * @returns {string[]}
   */
  _getMockExpirations() {
    const today = new Date()
    const expirations = []

    // Find next Friday
    const nextFriday = new Date(today)
    const daysUntilFriday = (5 - today.getDay() + 7) % 7
    nextFriday.setDate(today.getDate() + (daysUntilFriday || 7))

    // Generate 12 weekly expirations
    for (let i = 0; i < 12; i++) {
      const expDate = new Date(nextFriday)
      expDate.setDate(nextFriday.getDate() + i * 7)
      expirations.push(expDate.toISOString().split('T')[0])
    }

    return expirations
  }

  /**
   * Generate mock options chain using Black-Scholes
   * @param {number} underlyingPrice - Current price
   * @param {string} expiration - Expiration date
   * @param {number} volatility - Implied volatility (default 0.3 = 30%)
   * @param {number} riskFreeRate - Risk-free rate (default 0.05 = 5%)
   * @returns {Array}
   */
  _getMockChain(underlyingPrice, expiration, volatility = 0.3, riskFreeRate = 0.05) {
    if (!underlyingPrice || underlyingPrice <= 0) return []

    const days = daysToExpiration(expiration)
    const T = daysToYears(days)
    const strikes = this._generateStrikes(underlyingPrice, 21) // 10 above, 10 below, 1 ATM

    return strikes.map(strike => {
      const callPrice = blackScholes('call', underlyingPrice, strike, T, riskFreeRate, volatility)
      const putPrice = blackScholes('put', underlyingPrice, strike, T, riskFreeRate, volatility)
      const callGreeks = calculateGreeks('call', underlyingPrice, strike, T, riskFreeRate, volatility)
      const putGreeks = calculateGreeks('put', underlyingPrice, strike, T, riskFreeRate, volatility)

      // Add small bid/ask spread
      const callSpread = Math.max(0.01, callPrice * 0.02)
      const putSpread = Math.max(0.01, putPrice * 0.02)

      return {
        strike,
        // Call side
        callBid: Math.max(0, callPrice - callSpread / 2),
        callAsk: callPrice + callSpread / 2,
        callLast: callPrice,
        callVolume: Math.floor(Math.random() * 1000) + 10,
        callOpenInt: Math.floor(Math.random() * 5000) + 100,
        callIV: volatility,
        callGreeks,
        // Put side
        putBid: Math.max(0, putPrice - putSpread / 2),
        putAsk: putPrice + putSpread / 2,
        putLast: putPrice,
        putVolume: Math.floor(Math.random() * 1000) + 10,
        putOpenInt: Math.floor(Math.random() * 5000) + 100,
        putIV: volatility,
        putGreeks
      }
    })
  }

  /**
   * Generate strike prices centered around current price
   * @param {number} price - Current underlying price
   * @param {number} count - Number of strikes to generate
   * @returns {number[]}
   */
  _generateStrikes(price, count = 21) {
    const increment = this._getStrikeIncrement(price)
    const base = Math.round(price / increment) * increment
    const strikes = []
    const half = Math.floor(count / 2)

    for (let i = -half; i <= half; i++) {
      const strike = base + i * increment
      if (strike > 0) strikes.push(strike)
    }

    return strikes
  }

  /**
   * Get appropriate strike increment based on price level
   * @param {number} price - Underlying price
   * @returns {number}
   */
  _getStrikeIncrement(price) {
    if (price < 25) return 1
    if (price < 50) return 2.5
    if (price < 200) return 5
    if (price < 500) return 10
    if (price < 1000) return 25
    return 50
  }

  /**
   * Refresh provider configuration (call if env vars changed)
   */
  refresh() {
    this.providerName = getOptionsProvider()
    this._initProvider()
  }
}

// Singleton instance
export const optionsDataService = new OptionsDataService()
export default OptionsDataService
