/**
 * CoinGecko Market Data Provider
 *
 * Provides cryptocurrency market data via CoinGecko API (through Vite proxy).
 * Free tier available with optional API key for higher rate limits.
 *
 * API Docs: https://www.coingecko.com/en/api/documentation
 *
 * Endpoints used:
 * - /api/v3/coins/{id}/market_chart - Historical price data
 * - /api/v3/simple/price - Real-time prices
 * - /api/v3/search - Symbol search
 */

import { BaseProvider } from './BaseProvider'
import { COINGECKO_CONFIG, ASSET_TYPES } from '../config'

const COINGECKO_BASE = '/api/coingecko/api/v3'

// Map common ticker symbols to CoinGecko IDs
const SYMBOL_TO_COINGECKO_ID = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  ADA: 'cardano',
  XRP: 'ripple',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  AVAX: 'avalanche-2',
  MATIC: 'matic-network',
  LINK: 'chainlink',
  UNI: 'uniswap',
  ATOM: 'cosmos',
  LTC: 'litecoin',
  BCH: 'bitcoin-cash',
  NEAR: 'near',
  APT: 'aptos',
  ARB: 'arbitrum',
  OP: 'optimism',
  FIL: 'filecoin',
  HBAR: 'hedera-hashgraph',
  VET: 'vechain',
  ICP: 'internet-computer',
  ALGO: 'algorand',
  XLM: 'stellar',
  ETC: 'ethereum-classic',
  AAVE: 'aave',
  MKR: 'maker',
  CRO: 'crypto-com-chain',
  SAND: 'the-sandbox',
  MANA: 'decentraland',
  AXS: 'axie-infinity',
  SHIB: 'shiba-inu',
  PEPE: 'pepe'
}

export class CoinGeckoProvider extends BaseProvider {
  constructor() {
    super('coingecko', { minRequestInterval: COINGECKO_CONFIG.minRequestInterval })
    this.apiKey = COINGECKO_CONFIG.apiKey
  }

  isAvailable() {
    return true // Always available
  }

  /**
   * Convert symbol to CoinGecko ID
   * Accepts: 'BTC', 'bitcoin', 'BTCUSDT'
   */
  _toCoinGeckoId(symbol) {
    const upper = symbol.toUpperCase()

    // Check direct mapping first
    if (SYMBOL_TO_COINGECKO_ID[upper]) {
      return SYMBOL_TO_COINGECKO_ID[upper]
    }

    // Strip USDT suffix if present
    const withoutUsdt = upper.replace(/USDT$/, '')
    if (SYMBOL_TO_COINGECKO_ID[withoutUsdt]) {
      return SYMBOL_TO_COINGECKO_ID[withoutUsdt]
    }

    // Check if already a CoinGecko ID (lowercase with hyphens)
    if (symbol.includes('-') || symbol === symbol.toLowerCase()) {
      return symbol.toLowerCase()
    }

    // Default: lowercase the symbol
    return symbol.toLowerCase()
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
   * Build URL (without API key - key is sent via header instead)
   */
  _buildUrl(endpoint) {
    return `${COINGECKO_BASE}${endpoint}`
  }

  /**
   * Get headers for CoinGecko API requests
   * Demo tier uses x-cg-demo-api-key header
   */
  _getHeaders() {
    if (this.apiKey) {
      return { 'x-cg-demo-api-key': this.apiKey }
    }
    return {}
  }

  /**
   * Fetch historical crypto data from CoinGecko
   * Note: Free tier provides price data (not true OHLC), so we synthesize OHLCV
   */
  async getHistoricalData(symbol, startDate, endDate, options = {}) {
    const { signal } = options
    const coinId = this._toCoinGeckoId(symbol)

    // Convert dates to Unix timestamps
    const fromTimestamp = this._dateToUnix(startDate)
    const toTimestamp = this._dateToUnix(endDate)
    const now = Math.floor(Date.now() / 1000)

    // Calculate days from today to the START date
    const daysFromNowToStart = Math.ceil((now - fromTimestamp) / (60 * 60 * 24))

    // CoinGecko free tier limited to 365 days
    if (daysFromNowToStart > 365) {
      throw new Error(`Historical data for ${coinId} is limited to the past 365 days (CoinGecko free tier)`)
    }

    // Use /market_chart endpoint with days parameter
    const daysToRequest = Math.min(daysFromNowToStart + 1, 365)
    const url = this._buildUrl(`/coins/${coinId}/market_chart?vs_currency=usd&days=${daysToRequest}&interval=daily`)

    const response = await this.fetchWithRateLimit(url, { signal, headers: this._getHeaders() })

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`Cryptocurrency "${coinId}" not found. Check the spelling or use a different ID.`)
      }
      this.handleApiError(response, symbol)
    }

    const json = await response.json()

    const prices = json?.prices || []
    const volumes = json?.total_volumes || []

    if (prices.length === 0) {
      throw new Error(`NO_DATA: No data returned for ${coinId}`)
    }

    // Group by date to get daily data
    const dailyData = new Map()
    const startMs = fromTimestamp * 1000
    const endMs = toTimestamp * 1000

    prices.forEach((pricePoint, i) => {
      const [timestamp, price] = pricePoint

      // Skip data points outside requested date range
      if (timestamp < startMs || timestamp > endMs) {
        return
      }

      const dateStr = this._unixToDate(Math.floor(timestamp / 1000))
      const volume = volumes[i]?.[1] || 0

      // For each day, track open (first), high, low, close (last), volume
      if (!dailyData.has(dateStr)) {
        dailyData.set(dateStr, {
          date: dateStr,
          timestamp,
          open: price,
          high: price,
          low: price,
          close: price,
          adjustedClose: price,
          volume
        })
      } else {
        const existing = dailyData.get(dateStr)
        existing.high = Math.max(existing.high, price)
        existing.low = Math.min(existing.low, price)
        existing.close = price
        existing.adjustedClose = price
        existing.volume += volume
      }
    })

    const data = Array.from(dailyData.values()).sort((a, b) =>
      new Date(a.date) - new Date(b.date)
    )

    if (data.length === 0) {
      throw new Error(`No price data found for ${coinId} between ${startDate} and ${endDate}`)
    }

    return {
      symbol: coinId,
      assetType: ASSET_TYPES.CRYPTO,
      dataSource: 'coingecko',
      startDate,
      endDate,
      granularity: '1d',
      ohlcWarning: 'OHLC is approximated from intraday prices (CoinGecko free tier)',
      data
    }
  }

  /**
   * Get real-time quote from CoinGecko simple/price endpoint
   */
  async getQuote(symbol) {
    const coinId = this._toCoinGeckoId(symbol)
    const url = this._buildUrl(`/simple/price?ids=${coinId}&vs_currencies=usd&include_24hr_vol=true&include_24hr_change=true&include_market_cap=true`)

    const response = await this.fetchWithRateLimit(url, { headers: this._getHeaders() })

    if (!response.ok) {
      this.handleApiError(response, symbol)
    }

    const json = await response.json()
    const data = json[coinId]

    if (!data) {
      throw new Error(`No quote data for ${symbol}`)
    }

    return {
      symbol: coinId,
      name: coinId.charAt(0).toUpperCase() + coinId.slice(1).replace(/-/g, ' '),
      price: data.usd,
      change: null, // Would need previous day's price
      changePercent: data.usd_24h_change,
      volume: data.usd_24h_vol,
      marketCap: data.usd_market_cap,
      timestamp: new Date().toISOString(),
      dataSource: 'coingecko'
    }
  }

  /**
   * Get quotes for multiple symbols
   */
  async getQuotes(symbols) {
    const coinIds = symbols.map(s => this._toCoinGeckoId(s))
    const url = this._buildUrl(`/simple/price?ids=${coinIds.join(',')}&vs_currencies=usd&include_24hr_vol=true&include_24hr_change=true&include_market_cap=true`)

    const response = await this.fetchWithRateLimit(url, { headers: this._getHeaders() })

    if (!response.ok) {
      return super.getQuotes(symbols)
    }

    const json = await response.json()
    const quotes = {}

    for (let i = 0; i < symbols.length; i++) {
      const coinId = coinIds[i]
      const data = json[coinId]

      if (data) {
        quotes[symbols[i]] = {
          symbol: coinId,
          name: coinId.charAt(0).toUpperCase() + coinId.slice(1).replace(/-/g, ' '),
          price: data.usd,
          changePercent: data.usd_24h_change,
          volume: data.usd_24h_vol,
          marketCap: data.usd_market_cap,
          timestamp: new Date().toISOString(),
          dataSource: 'coingecko'
        }
      }
    }

    return quotes
  }

  /**
   * Search coins via CoinGecko search endpoint
   */
  async searchSymbols(query) {
    const url = this._buildUrl(`/search?query=${encodeURIComponent(query)}`)

    const response = await this.fetchWithRateLimit(url, { headers: this._getHeaders() })

    if (!response.ok) {
      console.warn(`[CoinGecko] Search failed for "${query}":`, response.status)
      return []
    }

    const json = await response.json()
    const coins = json?.coins || []

    return coins.slice(0, 15).map(coin => ({
      symbol: coin.symbol?.toUpperCase(),
      name: coin.name,
      id: coin.id, // CoinGecko ID needed for API calls
      marketCapRank: coin.market_cap_rank,
      thumb: coin.thumb,
      type: 'crypto',
      dataSource: 'coingecko'
    }))
  }
}

export default CoinGeckoProvider
