/**
 * Historical Data Service
 * Fetches OHLCV data from multiple providers with automatic fallback:
 * 1. Local CSV files (fastest, no rate limits)
 * 2. Provider system (Polygon with Yahoo fallback for stocks, CoinGecko for crypto)
 * Uses IndexedDB for persistent caching to minimize API calls
 *
 * Provider selection based on environment variables:
 * - Stocks: VITE_STOCK_MARKET_PROVIDER (polygon, yahoo) -> fallback to Yahoo
 * - Crypto: CoinGecko
 */

import { loadFromCSVWithRange } from './csvDataLoader'
import { fetchHistoricalData as fetchFromProvider, getActiveProviders } from './marketData'

const DB_NAME = 'northstar-historical'
const DB_VERSION = 1
const STORE_NAME = 'ohlcv'

// Cache data for 24 hours before refreshing
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

let dbInstance = null

/**
 * Initialize IndexedDB for caching
 */
async function initDB() {
  if (dbInstance) return dbInstance

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      dbInstance = request.result
      resolve(dbInstance)
    }

    request.onupgradeneeded = event => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'cacheKey' })
        store.createIndex('symbol', 'symbol', { unique: false })
        store.createIndex('lastUpdated', 'lastUpdated', { unique: false })
      }
    }
  })
}

/**
 * Generate cache key for a symbol and date range
 */
function getCacheKey(symbol, startDate, endDate, assetType, interval = '1day') {
  return `${assetType}:${symbol}:${startDate}:${endDate}:${interval}`
}

/**
 * Get cached data from IndexedDB
 */
async function getCachedData(cacheKey) {
  try {
    const db = await initDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.get(cacheKey)

      request.onsuccess = () => {
        const result = request.result
        if (!result) {
          resolve(null)
          return
        }

        // Check if cache is still valid
        if (Date.now() - result.lastUpdated > CACHE_TTL_MS) {
          resolve(null) // Cache expired
          return
        }

        resolve(result)
      }
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('IndexedDB read failed, falling back to API:', error)
    return null
  }
}

/**
 * Store data in IndexedDB cache
 */
async function setCachedData(cacheKey, data) {
  try {
    const db = await initDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put({
        cacheKey,
        ...data,
        lastUpdated: Date.now(),
      })

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  } catch (error) {
    console.warn('IndexedDB write failed:', error)
  }
}

/**
 * Main export: Fetch historical OHLCV data for any symbol
 * Handles caching, rate limiting, and source selection automatically
 *
 * Data source priority:
 * 1. IndexedDB cache (if not expired)
 * 2. Local CSV files (if available)
 * 3. Provider system:
 *    - Stocks: Polygon (if configured) -> Yahoo Finance
 *    - Crypto: CoinGecko
 *
 * @param {string} symbol - Stock symbol (e.g., 'AAPL') or crypto ID (e.g., 'bitcoin', 'BTC')
 * @param {string} startDate - Start date in YYYY-MM-DD format
 * @param {string} endDate - End date in YYYY-MM-DD format
 * @param {Object} options
 * @param {string} options.assetType - 'stock' or 'crypto'
 * @param {boolean} options.forceRefresh - Skip cache and fetch fresh data
 * @param {AbortSignal} options.signal - AbortController signal for cancellation
 * @returns {Promise<Object>} Historical data object with OHLCV array
 */
export async function fetchHistoricalData(symbol, startDate, endDate, options = {}) {
  const { assetType = 'stock', forceRefresh = false, signal, interval = '1day' } = options

  // Validate inputs
  if (!symbol || typeof symbol !== 'string') {
    throw new Error('INVALID_INPUT: Symbol is required')
  }
  if (!startDate || !endDate) {
    throw new Error('INVALID_INPUT: Start and end dates are required')
  }
  if (new Date(startDate) >= new Date(endDate)) {
    throw new Error('INVALID_INPUT: Start date must be before end date')
  }

  const cacheKey = getCacheKey(symbol, startDate, endDate, assetType, interval)

  // Check cache first (unless force refresh)
  if (!forceRefresh) {
    const cached = await getCachedData(cacheKey)
    if (cached) {
      console.warn(`[HistoricalData] Loaded ${symbol} from cache`)
      return cached
    }
  }

  // PRIORITY 1: Try to load from local CSV files (fastest, no rate limits)
  try {
    const csvData = await loadFromCSVWithRange(symbol, startDate, endDate, assetType)
    if (csvData && csvData.data && csvData.data.length > 0) {
      console.warn(`[HistoricalData] Loaded ${symbol} from local CSV (${csvData.data.length} rows)`)
      // Cache the result
      await setCachedData(cacheKey, csvData)
      return csvData
    }
  } catch (_csvError) {
    // CSV not available, continue to provider system
    // Debug: CSV not available, continuing to provider system
    // console.debug(`[HistoricalData] CSV not available for ${symbol}:`, _csvError.message)
  }

  // PRIORITY 2: Use provider system with automatic fallback
  const providers = getActiveProviders()
  console.warn(
    `[HistoricalData] Fetching ${symbol} (${assetType}) using provider:`,
    assetType === 'crypto' ? providers.crypto : providers.stock
  )

  const result = await fetchFromProvider(symbol, startDate, endDate, {
    assetType,
    signal,
    interval,
  })

  // Cache the result
  await setCachedData(cacheKey, result)

  return result
}

/**
 * Fetch historical data for multiple symbols in parallel
 * Respects rate limits by staggering requests
 *
 * @param {Array<{symbol: string, assetType: string}>} symbols
 * @param {string} startDate
 * @param {string} endDate
 * @param {Object} options
 * @returns {Promise<{results: Map, errors: Map}>} Map of symbol -> historical data
 */
export async function fetchMultipleHistoricalData(symbols, startDate, endDate, options = {}) {
  const results = new Map()
  const errors = new Map()

  // Process sequentially to respect rate limits
  for (const { symbol, assetType } of symbols) {
    try {
      const data = await fetchHistoricalData(symbol, startDate, endDate, {
        ...options,
        assetType,
      })
      results.set(symbol, data)
    } catch (error) {
      errors.set(symbol, error.message)
    }
  }

  return { results, errors }
}

/**
 * Clear cached data for a specific symbol or all data
 */
export async function clearCache(symbol = null) {
  try {
    const db = await initDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)

      if (symbol) {
        // Clear specific symbol
        const index = store.index('symbol')
        const request = index.openCursor(IDBKeyRange.only(symbol))
        request.onsuccess = event => {
          const cursor = event.target.result
          if (cursor) {
            cursor.delete()
            cursor.continue()
          }
        }
      } else {
        // Clear all
        store.clear()
      }

      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch (error) {
    console.warn('Failed to clear cache:', error)
  }
}

/**
 * Get cache statistics for debugging
 */
export async function getCacheStats() {
  try {
    const db = await initDB()
    const providers = getActiveProviders()

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const countRequest = store.count()

      countRequest.onsuccess = () => {
        resolve({
          entriesCount: countRequest.result,
          dbName: DB_NAME,
          storeName: STORE_NAME,
          activeProviders: providers,
        })
      }
      countRequest.onerror = () => reject(countRequest.error)
    })
  } catch (error) {
    return { error: error.message }
  }
}

// Re-export for convenience
export { getActiveProviders }
