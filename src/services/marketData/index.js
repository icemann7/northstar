/**
 * Market Data Service
 *
 * Factory for creating and managing market data providers.
 * Handles provider selection, fallback, and unified interface.
 *
 * Usage:
 *   import { fetchHistoricalData, fetchQuote, searchSymbols } from './marketData'
 *
 *   // Fetch stock data (uses Polygon if configured, falls back to Yahoo)
 *   const stockData = await fetchHistoricalData('AAPL', '2024-01-01', '2024-12-31', { assetType: 'stock' })
 *
 *   // Fetch crypto data (uses CoinGecko)
 *   const cryptoData = await fetchHistoricalData('BTC', '2024-01-01', '2024-12-31', { assetType: 'crypto' })
 */

import { PolygonProvider } from './providers/PolygonProvider'
import { YahooProvider } from './providers/YahooProvider'
import { CoinGeckoProvider } from './providers/CoinGeckoProvider'
import {
  PROVIDER_TYPES,
  ASSET_TYPES,
  getProviderForAsset,
  getFallbackProvider,
  logProviderConfig
} from './config'

// Provider singletons (lazy initialized)
const providers = {
  [PROVIDER_TYPES.POLYGON]: null,
  [PROVIDER_TYPES.YAHOO]: null,
  [PROVIDER_TYPES.COINGECKO]: null
}

/**
 * Get or create a provider instance (singleton pattern)
 * @param {string} providerName - Provider type from PROVIDER_TYPES
 * @returns {BaseProvider|null} Provider instance or null
 */
function getProvider(providerName) {
  if (!providers[providerName]) {
    switch (providerName) {
      case PROVIDER_TYPES.POLYGON:
        providers[providerName] = new PolygonProvider()
        break
      case PROVIDER_TYPES.YAHOO:
        providers[providerName] = new YahooProvider()
        break
      case PROVIDER_TYPES.COINGECKO:
        providers[providerName] = new CoinGeckoProvider()
        break
      default:
        console.warn(`Unknown provider: ${providerName}`)
        return null
    }
  }
  return providers[providerName]
}

/**
 * Fetch historical data with automatic provider selection and fallback
 *
 * @param {string} symbol - Asset symbol (e.g., 'AAPL', 'BTC')
 * @param {string} startDate - Start date in YYYY-MM-DD format
 * @param {string} endDate - End date in YYYY-MM-DD format
 * @param {Object} options - Additional options
 * @param {string} options.assetType - 'stock' or 'crypto' (default: 'stock')
 * @param {string} options.interval - Data interval: '1day', '5min', etc. (default: '1day')
 * @param {AbortSignal} options.signal - Abort signal for cancellation
 * @returns {Promise<Object>} Historical data with OHLCV array
 */
export async function fetchHistoricalData(symbol, startDate, endDate, options = {}) {
  const { assetType = ASSET_TYPES.STOCK, signal, interval = '1day' } = options

  // Determine primary and fallback providers
  const primaryProviderName = getProviderForAsset(assetType)
  const fallbackProviderName = getFallbackProvider(assetType)

  const primaryProvider = getProvider(primaryProviderName)

  // Try primary provider first
  if (primaryProvider && primaryProvider.isAvailable()) {
    try {
      console.log(`[MarketData] Fetching ${symbol} from ${primaryProviderName} (interval: ${interval})`)
      const result = await primaryProvider.getHistoricalData(symbol, startDate, endDate, { signal, interval })
      return result
    } catch (error) {
      console.warn(`[MarketData] ${primaryProviderName} failed for ${symbol}:`, error.message)

      // Don't fallback for user cancellation
      if (error.name === 'AbortError') {
        throw error
      }
    }
  }

  // Try fallback provider
  const fallbackProvider = getProvider(fallbackProviderName)
  if (fallbackProvider && fallbackProvider.isAvailable()) {
    console.log(`[MarketData] Falling back to ${fallbackProviderName} for ${symbol}`)
    return await fallbackProvider.getHistoricalData(symbol, startDate, endDate, { signal, interval })
  }

  throw new Error(`No available provider for ${symbol} (${assetType})`)
}

/**
 * Fetch real-time quote with automatic provider selection
 *
 * @param {string} symbol - Asset symbol
 * @param {string} assetType - 'stock' or 'crypto' (default: 'stock')
 * @returns {Promise<Object>} Quote data
 */
export async function fetchQuote(symbol, assetType = ASSET_TYPES.STOCK) {
  const primaryProviderName = getProviderForAsset(assetType)
  const fallbackProviderName = getFallbackProvider(assetType)

  const primaryProvider = getProvider(primaryProviderName)

  // Try primary provider
  if (primaryProvider && primaryProvider.isAvailable()) {
    try {
      return await primaryProvider.getQuote(symbol)
    } catch (error) {
      console.warn(`[MarketData] ${primaryProviderName} quote failed for ${symbol}:`, error.message)
    }
  }

  // Try fallback
  const fallbackProvider = getProvider(fallbackProviderName)
  if (fallbackProvider) {
    return await fallbackProvider.getQuote(symbol)
  }

  return null
}

/**
 * Fetch quotes for multiple symbols
 *
 * @param {string[]} symbols - Array of symbols
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Promise<Object>} Map of symbol -> quote
 */
export async function fetchQuotes(symbols, assetType = ASSET_TYPES.STOCK) {
  const providerName = getProviderForAsset(assetType)
  const provider = getProvider(providerName)

  if (provider && provider.isAvailable()) {
    try {
      return await provider.getQuotes(symbols)
    } catch (error) {
      console.warn(`[MarketData] Batch quotes failed, trying individually:`, error.message)
    }
  }

  // Fallback to individual calls
  const fallbackName = getFallbackProvider(assetType)
  const fallback = getProvider(fallbackName)
  if (fallback) {
    return await fallback.getQuotes(symbols)
  }

  return {}
}

/**
 * Search for symbols matching a query
 *
 * @param {string} query - Search query
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Promise<Array>} Array of matching symbols
 */
export async function searchSymbols(query, assetType = ASSET_TYPES.STOCK) {
  const providerName = getProviderForAsset(assetType)
  const provider = getProvider(providerName)

  if (provider && provider.isAvailable()) {
    try {
      return await provider.searchSymbols(query)
    } catch (error) {
      console.warn(`[MarketData] Search failed on ${providerName}:`, error.message)
    }
  }

  // Fallback
  const fallbackName = getFallbackProvider(assetType)
  const fallback = getProvider(fallbackName)
  if (fallback) {
    return await fallback.searchSymbols(query)
  }

  return []
}

/**
 * Get information about active providers
 *
 * @returns {Object} Active provider names for each asset type
 */
export function getActiveProviders() {
  return {
    stock: getProviderForAsset(ASSET_TYPES.STOCK),
    crypto: getProviderForAsset(ASSET_TYPES.CRYPTO),
    stockFallback: getFallbackProvider(ASSET_TYPES.STOCK),
    cryptoFallback: getFallbackProvider(ASSET_TYPES.CRYPTO)
  }
}

/**
 * Get a specific provider instance (for advanced usage)
 *
 * @param {string} providerName - Provider name from PROVIDER_TYPES
 * @returns {BaseProvider|null} Provider instance
 */
export function getProviderInstance(providerName) {
  return getProvider(providerName)
}

// Re-export types and config for convenience
export { PROVIDER_TYPES, ASSET_TYPES, logProviderConfig }
