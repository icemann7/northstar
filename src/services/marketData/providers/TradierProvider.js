/**
 * Tradier Options Data Provider
 *
 * Provides options chain data via Tradier API.
 * API Docs: https://documentation.tradier.com/brokerage-api/markets/get-options-chains
 *
 * Endpoints used:
 * - /v1/markets/options/chains - Options chain with greeks
 * - /v1/markets/options/expirations - Available expirations
 * - /v1/markets/quotes - Underlying quote
 */

import { BaseProvider } from './BaseProvider'
import { TRADIER_CONFIG } from '../config'

const TRADIER_BASE = '/api/tradier/v1'

export class TradierProvider extends BaseProvider {
  constructor() {
    super('tradier', { minRequestInterval: TRADIER_CONFIG.minRequestInterval })
    this.apiKey = TRADIER_CONFIG.apiKey
  }

  isAvailable() {
    return TRADIER_CONFIG.isConfigured
  }

  /**
   * Get authorization headers for Tradier API
   */
  _getHeaders() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Accept': 'application/json'
    }
  }

  /**
   * Fetch options expirations for a symbol
   * @param {string} symbol - Stock symbol (e.g., 'AAPL')
   * @returns {Promise<string[]>} Array of expiration dates (YYYY-MM-DD)
   */
  async getExpirations(symbol) {
    const url = `${TRADIER_BASE}/markets/options/expirations?symbol=${symbol.toUpperCase()}`

    const response = await this.fetchWithRateLimit(url, {
      headers: this._getHeaders()
    })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    return json.expirations?.date || []
  }

  /**
   * Fetch options chain with Greeks
   * @param {string} symbol - Stock symbol
   * @param {string} expiration - Expiration date (YYYY-MM-DD)
   * @returns {Promise<{symbol, dataSource, data: Array}>}
   */
  async getOptionsChain(symbol, expiration) {
    const url = `${TRADIER_BASE}/markets/options/chains?symbol=${symbol.toUpperCase()}&expiration=${expiration}&greeks=true`

    const response = await this.fetchWithRateLimit(url, {
      headers: this._getHeaders()
    })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    return this._normalizeChainData(json, symbol)
  }

  /**
   * Normalize Tradier response to standard format
   * Groups calls and puts by strike price
   */
  _normalizeChainData(data, symbol) {
    const options = data.options?.option || []

    // Handle case where API returns single option instead of array
    const optionsList = Array.isArray(options) ? options : [options]

    // Separate calls and puts, group by strike
    const strikeMap = new Map()

    for (const opt of optionsList) {
      if (!opt || !opt.strike) continue

      const strike = opt.strike
      if (!strikeMap.has(strike)) {
        strikeMap.set(strike, { strike })
      }

      const row = strikeMap.get(strike)
      const normalized = this._normalizeOption(opt)

      if (opt.option_type === 'call') {
        row.callBid = normalized.bid
        row.callAsk = normalized.ask
        row.callLast = normalized.last
        row.callVolume = normalized.volume
        row.callOpenInt = normalized.openInterest
        row.callIV = normalized.impliedVolatility
        row.callGreeks = normalized.greeks
      } else {
        row.putBid = normalized.bid
        row.putAsk = normalized.ask
        row.putLast = normalized.last
        row.putVolume = normalized.volume
        row.putOpenInt = normalized.openInterest
        row.putIV = normalized.impliedVolatility
        row.putGreeks = normalized.greeks
      }
    }

    return {
      symbol: symbol.toUpperCase(),
      dataSource: 'tradier',
      data: Array.from(strikeMap.values()).sort((a, b) => a.strike - b.strike)
    }
  }

  /**
   * Normalize individual option contract
   */
  _normalizeOption(opt) {
    return {
      strike: opt.strike,
      expiration: opt.expiration_date,
      type: opt.option_type,
      bid: opt.bid || 0,
      ask: opt.ask || 0,
      last: opt.last || 0,
      volume: opt.volume || 0,
      openInterest: opt.open_interest || 0,
      impliedVolatility: opt.greeks?.mid_iv || 0,
      greeks: {
        delta: opt.greeks?.delta || 0,
        gamma: opt.greeks?.gamma || 0,
        theta: opt.greeks?.theta || 0,
        vega: opt.greeks?.vega || 0,
        rho: opt.greeks?.rho || 0
      }
    }
  }

  /**
   * Get underlying stock quote
   * @param {string} symbol - Stock symbol
   * @returns {Promise<Object>} Quote data
   */
  async getQuote(symbol) {
    const url = `${TRADIER_BASE}/markets/quotes?symbols=${symbol.toUpperCase()}`

    const response = await this.fetchWithRateLimit(url, {
      headers: this._getHeaders()
    })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    const quote = json.quotes?.quote

    // Handle both single and array responses
    const quoteData = Array.isArray(quote) ? quote[0] : quote

    if (!quoteData) {
      throw new Error(`No quote data for ${symbol}`)
    }

    return {
      symbol: quoteData.symbol,
      name: quoteData.description,
      price: quoteData.last,
      open: quoteData.open,
      high: quoteData.high,
      low: quoteData.low,
      close: quoteData.close,
      prevClose: quoteData.prevclose,
      volume: quoteData.volume,
      change: quoteData.change,
      changePercent: quoteData.change_percentage,
      timestamp: new Date().toISOString(),
      dataSource: 'tradier'
    }
  }

  /**
   * Get historical data - not primary use case for options provider
   * but implemented for completeness
   */
  async getHistoricalData(symbol, startDate, endDate, options = {}) {
    const { signal } = options
    const url = `${TRADIER_BASE}/markets/history?symbol=${symbol.toUpperCase()}&interval=daily&start=${startDate}&end=${endDate}`

    const response = await this.fetchWithRateLimit(url, {
      headers: this._getHeaders(),
      signal
    })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    const history = json.history?.day || []

    const data = (Array.isArray(history) ? history : [history]).map(day => ({
      date: day.date,
      timestamp: new Date(day.date).getTime(),
      open: day.open,
      high: day.high,
      low: day.low,
      close: day.close,
      adjustedClose: day.close,
      volume: day.volume
    }))

    return {
      symbol: symbol.toUpperCase(),
      assetType: 'stock',
      dataSource: 'tradier',
      startDate,
      endDate,
      granularity: '1d',
      data
    }
  }

  /**
   * Search symbols - basic implementation
   */
  async searchSymbols(query) {
    const url = `${TRADIER_BASE}/markets/search?q=${encodeURIComponent(query)}`

    const response = await this.fetchWithRateLimit(url, {
      headers: this._getHeaders()
    })

    if (!response.ok) {
      return []
    }

    const json = await response.json()
    const securities = json.securities?.security || []

    return (Array.isArray(securities) ? securities : [securities]).map(sec => ({
      symbol: sec.symbol,
      name: sec.description,
      exchange: sec.exchange,
      type: sec.type === 'stock' ? 'stock' : sec.type,
      dataSource: 'tradier'
    }))
  }
}

export default TradierProvider
