/**
 * Yahoo Finance Market Data Provider
 *
 * Provides stock market data via Yahoo Finance API (through Vite proxy).
 * No API key required - uses public endpoints.
 *
 * Endpoints used:
 * - /v8/finance/chart/{symbol} - Historical OHLCV data
 * - /v7/finance/quote - Real-time quotes
 * - /v1/finance/search - Symbol search
 */

import { BaseProvider } from './BaseProvider'
import { YAHOO_CONFIG, ASSET_TYPES } from '../config'

const YAHOO_CHART_BASE = '/api/yahoo/v8/finance/chart'
const YAHOO_QUOTE_BASE = '/api/yahoo/v7/finance/quote'
const YAHOO_SEARCH_BASE = '/api/yahoo/v1/finance/search'

export class YahooProvider extends BaseProvider {
  constructor() {
    super('yahoo', { minRequestInterval: YAHOO_CONFIG.minRequestInterval })
    this.baseUrl = YAHOO_CONFIG.baseUrl
  }

  isAvailable() {
    return true // Always available
  }

  /**
   * Convert date string (YYYY-MM-DD) to Unix timestamp
   */
  _dateToUnix(dateStr) {
    return Math.floor(new Date(dateStr).getTime() / 1000)
  }

  /**
   * Format Unix timestamp to date string (YYYY-MM-DD)
   */
  _unixToDate(timestamp) {
    const date = new Date(timestamp * 1000)
    return date.toISOString().split('T')[0]
  }

  /**
   * Map interval strings to Yahoo Finance format
   */
  _mapInterval(interval) {
    const intervalMap = {
      '1min': '1m',
      '5min': '5m',
      '15min': '15m',
      '30min': '30m',
      '60min': '60m',
      '1hour': '60m',
      '1day': '1d',
      '1week': '1wk',
      '1month': '1mo'
    }
    return intervalMap[interval] || interval || '1d'
  }

  /**
   * Fetch historical stock data from Yahoo Finance
   * Returns OHLCV data adjusted for splits and dividends
   * @param {string} symbol - Stock symbol
   * @param {string} startDate - Start date YYYY-MM-DD
   * @param {string} endDate - End date YYYY-MM-DD
   * @param {Object} options - { signal, interval }
   * @param {string} options.interval - '1day', '5min', etc.
   */
  async getHistoricalData(symbol, startDate, endDate, options = {}) {
    const { signal, interval = '1day' } = options
    const upperSymbol = symbol.toUpperCase()

    const period1 = this._dateToUnix(startDate)
    const period2 = this._dateToUnix(endDate)
    const yahooInterval = this._mapInterval(interval)

    const url = `${YAHOO_CHART_BASE}/${upperSymbol}?period1=${period1}&period2=${period2}&interval=${yahooInterval}&includeAdjustedClose=true`

    const response = await this.fetchWithRateLimit(url, { signal })

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`Symbol not found: ${symbol}. It may be invalid or delisted.`)
      }
      this.handleApiError(response, symbol)
    }

    const json = await response.json()

    const result = json?.chart?.result?.[0]
    if (!result) {
      throw new Error(`NO_DATA: No historical data for ${symbol} in the date range ${startDate} to ${endDate}`)
    }

    const timestamps = result.timestamp || []
    const quote = result.indicators?.quote?.[0] || {}
    const adjClose = result.indicators?.adjclose?.[0]?.adjclose || quote.close || []

    // Build normalized OHLCV array
    const data = timestamps.map((ts, i) => ({
      date: this._unixToDate(ts),
      timestamp: ts * 1000,
      open: quote.open?.[i] ?? null,
      high: quote.high?.[i] ?? null,
      low: quote.low?.[i] ?? null,
      close: quote.close?.[i] ?? null,
      adjustedClose: adjClose[i] ?? quote.close?.[i] ?? null,
      volume: quote.volume?.[i] ?? 0
    })).filter(bar =>
      // Filter out null/undefined bars (market holidays, missing data)
      bar.open !== null &&
      bar.high !== null &&
      bar.low !== null &&
      bar.close !== null
    )

    if (data.length === 0) {
      throw new Error(`NO_DATA: No valid price data for ${symbol} in date range`)
    }

    return {
      symbol: upperSymbol,
      assetType: ASSET_TYPES.STOCK,
      dataSource: 'yahoo',
      startDate,
      endDate,
      granularity: interval,
      data
    }
  }

  /**
   * Get real-time quote from Yahoo Finance
   */
  async getQuote(symbol) {
    const upperSymbol = symbol.toUpperCase()
    const url = `${YAHOO_QUOTE_BASE}?symbols=${upperSymbol}`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    const quote = json?.quoteResponse?.result?.[0]

    if (!quote) {
      throw new Error(`No quote data for ${symbol}`)
    }

    return {
      symbol: quote.symbol,
      name: quote.shortName || quote.longName || symbol,
      price: quote.regularMarketPrice,
      open: quote.regularMarketOpen,
      high: quote.regularMarketDayHigh,
      low: quote.regularMarketDayLow,
      close: quote.regularMarketPrice,
      prevClose: quote.regularMarketPreviousClose,
      change: quote.regularMarketChange,
      changePercent: quote.regularMarketChangePercent,
      volume: quote.regularMarketVolume,
      marketCap: quote.marketCap,
      exchange: quote.exchange,
      currency: quote.currency,
      timestamp: new Date().toISOString(),
      dataSource: 'yahoo'
    }
  }

  /**
   * Get quotes for multiple symbols in a single request
   */
  async getQuotes(symbols) {
    const upperSymbols = symbols.map(s => s.toUpperCase())
    const url = `${YAHOO_QUOTE_BASE}?symbols=${upperSymbols.join(',')}`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      // Fall back to individual calls
      return super.getQuotes(symbols)
    }

    const json = await response.json()
    const results = json?.quoteResponse?.result || []
    const quotes = {}

    for (const quote of results) {
      quotes[quote.symbol] = {
        symbol: quote.symbol,
        name: quote.shortName || quote.longName || quote.symbol,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange,
        changePercent: quote.regularMarketChangePercent,
        volume: quote.regularMarketVolume,
        high: quote.regularMarketDayHigh,
        low: quote.regularMarketDayLow,
        prevClose: quote.regularMarketPreviousClose,
        timestamp: new Date().toISOString(),
        dataSource: 'yahoo'
      }
    }

    return quotes
  }

  /**
   * Search symbols via Yahoo Finance search endpoint
   */
  async searchSymbols(query) {
    const url = `${YAHOO_SEARCH_BASE}?q=${encodeURIComponent(query)}&quotesCount=15&newsCount=0`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      console.warn(`[Yahoo] Search failed for "${query}":`, response.status)
      return []
    }

    const json = await response.json()
    const quotes = json?.quotes || []

    return quotes
      .filter(q => q.quoteType === 'EQUITY' || q.quoteType === 'ETF')
      .map(q => ({
        symbol: q.symbol,
        name: q.shortname || q.longname || q.symbol,
        exchange: q.exchange,
        type: q.quoteType?.toLowerCase(),
        sector: q.sector,
        industry: q.industry,
        dataSource: 'yahoo'
      }))
  }
}

export default YahooProvider
