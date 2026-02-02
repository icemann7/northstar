/**
 * Market Lookup Service
 * Provides symbol search and real-time quote functionality.
 *
 * Uses the provider system for data fetching:
 * - Stocks: Polygon (if configured) -> Yahoo Finance
 * - Crypto: CoinGecko
 */

import { marketCatalogCrypto, marketCatalogStocks } from '../data/dummyData'
import {
  searchSymbols as searchFromProviders,
  fetchQuote as fetchQuoteFromProvider,
  fetchQuotes as fetchQuotesFromProvider,
  getActiveProviders,
  ASSET_TYPES,
} from './marketData'

const MIN_QUERY_LENGTH = 2
const CACHE_TTL_MS = 2 * 60 * 1000

const cache = {
  stocks: new Map(),
  crypto: new Map(),
}

function normalizeCryptoResult(coin) {
  return {
    id: coin.id || coin.symbol?.toLowerCase(),
    symbol: coin.symbol?.toUpperCase() || '',
    name: coin.name,
    marketCapRank: coin.marketCapRank || coin.market_cap_rank || null,
    dataSource: coin.dataSource || 'unknown',
  }
}

function fallbackStocks(query = '') {
  const normalized = query.trim().toLowerCase()
  const filtered = marketCatalogStocks.filter(
    item =>
      item.symbol.toLowerCase().includes(normalized) || item.name.toLowerCase().includes(normalized)
  )
  return (normalized ? filtered : marketCatalogStocks).slice(0, 15)
}

function fallbackCrypto(query = '') {
  const normalized = query.trim().toLowerCase()
  const filtered = marketCatalogCrypto.filter(
    item =>
      item.symbol.toLowerCase().includes(normalized) || item.name.toLowerCase().includes(normalized)
  )
  return (normalized ? filtered : marketCatalogCrypto).slice(0, 15)
}

function getCachedResult(type, query) {
  const entry = cache[type].get(query)
  if (!entry) return null
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) return null
  return entry.results
}

function setCachedResult(type, query, results) {
  cache[type].set(query, { results, timestamp: Date.now() })
}

function buildStockResults(query) {
  const trimmed = query.trim().toUpperCase()
  const baseResults = fallbackStocks(query)

  if (!baseResults.length && trimmed) {
    return [{ symbol: trimmed, name: 'Symbol lookup', exchange: 'Market' }]
  }

  return baseResults
}

/**
 * Search for stocks using the provider system
 * Uses Polygon when configured, falls back to Yahoo Finance
 */
export async function searchStocks(query, { signal: _signal } = {}) {
  const trimmed = query.trim()
  if (!trimmed) return fallbackStocks()
  if (trimmed.length < MIN_QUERY_LENGTH) return fallbackStocks(trimmed)

  const cached = getCachedResult('stocks', trimmed)
  if (cached) return cached

  try {
    // Try the provider system first
    // Debug: Searching stocks
    // console.log(`[MarketLookup] Searching stocks for "${trimmed}"...`)
    const providerResults = await searchFromProviders(trimmed, ASSET_TYPES.STOCK)

    if (providerResults && providerResults.length > 0) {
      // Debug: console.log(`[MarketLookup] Found ${providerResults.length} results from provider`)
      // Enrich with quotes if possible
      const symbols = providerResults.map(r => r.symbol).slice(0, 10)

      let quotes = {}
      try {
        quotes = await fetchQuotesFromProvider(symbols, ASSET_TYPES.STOCK)
      } catch (quoteError) {
        console.warn('[MarketLookup] Quote enrichment failed:', quoteError.message)
      }

      const enriched = providerResults.map(item => ({
        ...item,
        ...(quotes[item.symbol] || {}),
      }))

      setCachedResult('stocks', trimmed, enriched)
      return enriched
    }
    // Debug: console.log('[MarketLookup] No provider results, falling back to local catalog')
  } catch (error) {
    console.warn('[MarketLookup] Provider search failed:', error.message)
  }

  // Fall back to local catalog
  const baseResults = buildStockResults(trimmed)
  return baseResults
}

/**
 * Search for cryptocurrencies using the provider system
 * Uses CoinGecko for crypto data
 */
export async function searchCrypto(query, { signal: _signal } = {}) {
  const trimmed = query.trim()
  if (!trimmed) return fallbackCrypto()
  if (trimmed.length < MIN_QUERY_LENGTH) return fallbackCrypto(trimmed)

  const cached = getCachedResult('crypto', trimmed)
  if (cached) return cached

  try {
    // Try the provider system first
    // Debug: console.log(`[MarketLookup] Searching crypto for "${trimmed}"...`)
    const providerResults = await searchFromProviders(trimmed, ASSET_TYPES.CRYPTO)

    if (providerResults && providerResults.length > 0) {
      // Debug: console.log(`[MarketLookup] Found ${providerResults.length} crypto results from provider`)
      const normalized = providerResults.slice(0, 12).map(normalizeCryptoResult)

      // Enrich with quotes if possible
      const symbols = normalized.map(r => r.symbol)
      let quotes = {}
      try {
        quotes = await fetchQuotesFromProvider(symbols, ASSET_TYPES.CRYPTO)
      } catch (quoteError) {
        console.warn('[MarketLookup] Crypto quote enrichment failed:', quoteError.message)
      }

      const enriched = normalized.map(item => ({
        ...item,
        price: quotes[item.symbol]?.price,
        changePercent: quotes[item.symbol]?.changePercent,
      }))

      // Sort by market cap rank to prioritize major tokens
      const sorted = enriched.sort((a, b) => {
        if (a.marketCapRank && b.marketCapRank) {
          return a.marketCapRank - b.marketCapRank
        }
        return a.marketCapRank ? -1 : 1
      })

      setCachedResult('crypto', trimmed, sorted)
      return sorted
    }
    // Debug: console.log('[MarketLookup] No crypto provider results, falling back to local catalog')
  } catch (error) {
    console.warn('[MarketLookup] Provider crypto search failed:', error.message)
  }

  // Fall back to local catalog
  return fallbackCrypto(trimmed)
}

/**
 * Get default market list for a type
 */
export function getDefaultMarketList(type) {
  return type === 'crypto' ? fallbackCrypto() : fallbackStocks()
}

/**
 * Get default market list with live prices
 * Used for trending/popular lists in the UI
 */
export async function getDefaultMarketListWithPrices(type) {
  const items = type === 'crypto' ? fallbackCrypto() : fallbackStocks()

  try {
    if (type === 'crypto') {
      const ids = items.map(i => i.id).filter(Boolean)
      if (ids.length === 0) return items

      const quotes = await fetchQuotesFromProvider(
        ids.map(id => id.toUpperCase()),
        ASSET_TYPES.CRYPTO
      )
      return items.map(item => ({
        ...item,
        price: quotes[item.symbol?.toUpperCase()]?.price ?? quotes[item.id?.toUpperCase()]?.price,
        changePercent:
          quotes[item.symbol?.toUpperCase()]?.changePercent ??
          quotes[item.id?.toUpperCase()]?.changePercent,
      }))
    } else {
      const symbols = items.map(i => i.symbol)
      if (symbols.length === 0) return items

      const quotes = await fetchQuotesFromProvider(symbols, ASSET_TYPES.STOCK)
      return items.map(item => ({
        ...item,
        ...quotes[item.symbol],
      }))
    }
  } catch (error) {
    console.warn('[MarketLookup] Failed to enrich default list:', error.message)
    return items
  }
}

/**
 * Refresh stock prices using the provider system
 */
export async function refreshStockPrices(symbols, { signal: _signal } = {}) {
  if (!symbols || symbols.length === 0) return null

  try {
    // Debug: console.log(`[MarketLookup] Refreshing prices for ${symbols.length} stocks:`, symbols.slice(0, 5).join(', '))
    const quotes = await fetchQuotesFromProvider(symbols, ASSET_TYPES.STOCK)

    if (Object.keys(quotes).length > 0) {
      // Debug: console.log(`[MarketLookup] Got ${Object.keys(quotes).length} stock quotes`)
      return quotes
    }
    // Debug: console.log('[MarketLookup] No stock quotes returned')
  } catch (error) {
    console.warn('[MarketLookup] Failed to refresh stock prices:', error.message)
  }

  return null
}

/**
 * Refresh crypto prices using the provider system
 */
export async function refreshCryptoPrices(ids, { signal: _signal } = {}) {
  if (!ids || ids.length === 0) return null

  try {
    // Debug: console.log(`[MarketLookup] Refreshing prices for ${ids.length} crypto:`, ids.slice(0, 5).join(', '))
    const quotes = await fetchQuotesFromProvider(ids, ASSET_TYPES.CRYPTO)

    if (Object.keys(quotes).length > 0) {
      // Debug: console.log(`[MarketLookup] Got ${Object.keys(quotes).length} crypto quotes`)
      // Convert to legacy format for compatibility
      const result = {}
      for (const [id, quote] of Object.entries(quotes)) {
        result[id.toLowerCase()] = {
          usd: quote.price,
          usd_24h_change: quote.changePercent,
        }
      }
      return result
    }
    // Debug: console.log('[MarketLookup] No crypto quotes returned')
  } catch (error) {
    console.warn('[MarketLookup] Failed to refresh crypto prices:', error.message)
  }

  return null
}

/**
 * Fetch a single stock or crypto quote
 * @param {string} symbol - Symbol to fetch
 * @param {string} type - 'stock' or 'crypto'
 * @param {Object} options - Fetch options
 * @returns {Object|null} Quote data or null
 */
export async function fetchQuote(symbol, type = 'stock', { signal: _signal } = {}) {
  try {
    const assetType = type === 'crypto' ? ASSET_TYPES.CRYPTO : ASSET_TYPES.STOCK
    const quote = await fetchQuoteFromProvider(symbol, assetType)

    if (quote) {
      return {
        symbol: quote.symbol,
        name: quote.name,
        price: quote.price,
        change: quote.change,
        changePercent: quote.changePercent,
        volume: quote.volume,
        high: quote.high,
        low: quote.low,
        prevClose: quote.prevClose,
        dataSource: quote.dataSource,
      }
    }
  } catch (error) {
    console.warn(`[MarketLookup] Failed to fetch quote for ${symbol}:`, error.message)
  }

  return null
}

/**
 * Get information about the current market data providers
 */
export function getMarketDataProviders() {
  return getActiveProviders()
}
