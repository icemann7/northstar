/**
 * Polygon.io Market Data Provider
 *
 * Provides stock market data via Polygon.io REST API.
 * Requires VITE_POLYGON_API_KEY environment variable.
 *
 * API Docs: https://polygon.io/docs/stocks
 *
 * Endpoints used:
 * - /v2/aggs/ticker/{ticker}/range/{multiplier}/{timespan}/{from}/{to} - Historical bars
 * - /v2/snapshot/locale/us/markets/stocks/tickers/{ticker} - Real-time snapshot
 * - /v3/reference/tickers - Symbol search
 */

import { BaseProvider } from './BaseProvider'
import { POLYGON_CONFIG, ASSET_TYPES } from '../config'

export class PolygonProvider extends BaseProvider {
  constructor() {
    super('polygon', { minRequestInterval: POLYGON_CONFIG.minRequestInterval })
    this.apiKey = POLYGON_CONFIG.apiKey
    this.baseUrl = POLYGON_CONFIG.baseUrl
  }

  isAvailable() {
    return POLYGON_CONFIG.isConfigured
  }

  /**
   * Fetch historical OHLCV data from Polygon Aggregates endpoint
   * GET /v2/aggs/ticker/{stocksTicker}/range/{multiplier}/{timespan}/{from}/{to}
   */
  async getHistoricalData(symbol, startDate, endDate, options = {}) {
    const { signal } = options
    const upperSymbol = symbol.toUpperCase()

    const url = `${this.baseUrl}/v2/aggs/ticker/${upperSymbol}/range/1/day/${startDate}/${endDate}?adjusted=true&sort=asc&apiKey=${this.apiKey}`

    const response = await this.fetchWithRateLimit(url, { signal })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()

    if (!json.results || json.results.length === 0) {
      throw new Error(`NO_DATA: No data from Polygon for ${symbol}`)
    }

    const data = json.results.map(bar => ({
      date: new Date(bar.t).toISOString().split('T')[0],
      timestamp: bar.t,
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      adjustedClose: bar.c, // Polygon returns adjusted by default when adjusted=true
      volume: bar.v,
      vwap: bar.vw,
      transactions: bar.n
    }))

    return {
      symbol: upperSymbol,
      assetType: ASSET_TYPES.STOCK,
      dataSource: 'polygon',
      startDate,
      endDate,
      granularity: '1d',
      resultsCount: json.resultsCount,
      data
    }
  }

  /**
   * Get real-time quote from Polygon Snapshot endpoint
   * GET /v2/snapshot/locale/us/markets/stocks/tickers/{stocksTicker}
   */
  async getQuote(symbol) {
    const upperSymbol = symbol.toUpperCase()
    const url = `${this.baseUrl}/v2/snapshot/locale/us/markets/stocks/tickers/${upperSymbol}?apiKey=${this.apiKey}`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    const ticker = json.ticker

    if (!ticker) {
      throw new Error(`No quote data for ${symbol}`)
    }

    // Extract the most relevant price data
    const day = ticker.day || {}
    const prevDay = ticker.prevDay || {}
    const min = ticker.min || {}

    return {
      symbol: ticker.ticker,
      name: ticker.name || upperSymbol,
      price: day.c || prevDay.c || min.c,
      open: day.o,
      high: day.h,
      low: day.l,
      close: day.c,
      volume: day.v,
      vwap: day.vw,
      prevClose: prevDay.c,
      change: ticker.todaysChange,
      changePercent: ticker.todaysChangePerc,
      updated: ticker.updated,
      timestamp: new Date().toISOString(),
      dataSource: 'polygon'
    }
  }

  /**
   * Search symbols via Polygon Tickers endpoint
   * GET /v3/reference/tickers?search={query}
   */
  async searchSymbols(query) {
    const url = `${this.baseUrl}/v3/reference/tickers?search=${encodeURIComponent(query)}&active=true&limit=15&apiKey=${this.apiKey}`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      console.warn(`[Polygon] Search failed for "${query}":`, response.status)
      return []
    }

    const json = await response.json()

    if (!json.results) {
      return []
    }

    return json.results.map(ticker => ({
      symbol: ticker.ticker,
      name: ticker.name,
      exchange: ticker.primary_exchange,
      type: ticker.type,
      market: ticker.market,
      locale: ticker.locale,
      currency: ticker.currency_name,
      dataSource: 'polygon'
    }))
  }

  /**
   * Get previous day's OHLCV for a symbol
   * GET /v2/aggs/ticker/{ticker}/prev
   */
  async getPreviousClose(symbol) {
    const upperSymbol = symbol.toUpperCase()
    const url = `${this.baseUrl}/v2/aggs/ticker/${upperSymbol}/prev?adjusted=true&apiKey=${this.apiKey}`

    const response = await this.fetchWithRateLimit(url)

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()

    if (!json.results || json.results.length === 0) {
      throw new Error(`No previous close data for ${symbol}`)
    }

    const bar = json.results[0]
    return {
      symbol: upperSymbol,
      date: new Date(bar.t).toISOString().split('T')[0],
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v,
      vwap: bar.vw
    }
  }
}

export default PolygonProvider
