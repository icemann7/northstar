/**
 * Watchlist Context
 *
 * Provides shared watchlist state across Dashboard and Watchlists page.
 * Handles localStorage persistence and real-time price updates.
 */

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { refreshStockPrices, refreshCryptoPrices } from '../services/marketLookup'

const STORAGE_KEY = 'northstar_watchlist'
const PRICE_REFRESH_INTERVAL = 120000 // 2 minutes

const WatchlistContext = createContext(null)

/**
 * Default watchlist data structure
 */
const defaultWatchlist = {
  stocks: [
    { symbol: 'AAPL', name: 'Apple Inc.' },
    { symbol: 'MSFT', name: 'Microsoft Corp.' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.' },
    { symbol: 'TSLA', name: 'Tesla Inc.' }
  ],
  crypto: [
    { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' },
    { id: 'ethereum', symbol: 'ETH', name: 'Ethereum' },
    { id: 'solana', symbol: 'SOL', name: 'Solana' }
  ]
}

/**
 * Load watchlist from localStorage
 */
function loadWatchlist() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      return {
        stocks: parsed.stocks || defaultWatchlist.stocks,
        crypto: parsed.crypto || defaultWatchlist.crypto
      }
    }
  } catch (err) {
    console.warn('[WatchlistContext] Failed to load watchlist:', err)
  }
  return defaultWatchlist
}

/**
 * Save watchlist to localStorage
 */
function saveWatchlist(watchlist) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist))
  } catch (err) {
    console.warn('[WatchlistContext] Failed to save watchlist:', err)
  }
}

export function WatchlistProvider({ children }) {
  const [watchlist, setWatchlist] = useState(loadWatchlist)
  const [prices, setPrices] = useState({})
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const refreshIntervalRef = useRef(null)

  // Persist to localStorage when watchlist changes
  useEffect(() => {
    saveWatchlist(watchlist)
  }, [watchlist])

  // Refresh prices for all watchlist items
  const refreshPrices = useCallback(async () => {
    setIsRefreshing(true)

    try {
      const stockSymbols = watchlist.stocks.map(item => item.symbol)
      const cryptoIds = watchlist.crypto.map(item => item.id).filter(Boolean)

      const [stockQuotes, cryptoQuotes] = await Promise.all([
        stockSymbols.length > 0 ? refreshStockPrices(stockSymbols) : null,
        cryptoIds.length > 0 ? refreshCryptoPrices(cryptoIds) : null
      ])

      const newPrices = {}

      // Process stock quotes
      if (stockQuotes) {
        for (const [symbol, quote] of Object.entries(stockQuotes)) {
          newPrices[symbol] = {
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            volume: quote.volume,
            marketCap: quote.marketCap,
            name: quote.name
          }
        }
      }

      // Process crypto quotes (convert from legacy format)
      if (cryptoQuotes) {
        for (const item of watchlist.crypto) {
          const quote = cryptoQuotes[item.id?.toLowerCase()]
          if (quote) {
            newPrices[item.symbol] = {
              price: quote.usd,
              changePercent: quote.usd_24h_change,
              id: item.id
            }
          }
        }
      }

      setPrices(prev => ({ ...prev, ...newPrices }))
      setLastUpdated(new Date())
    } catch (error) {
      console.error('[WatchlistContext] Failed to refresh prices:', error)
    } finally {
      setIsRefreshing(false)
    }
  }, [watchlist.stocks, watchlist.crypto])

  // Set up auto-refresh interval
  useEffect(() => {
    refreshPrices()

    refreshIntervalRef.current = setInterval(refreshPrices, PRICE_REFRESH_INTERVAL)

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }
    }
  }, [refreshPrices])

  // Add a stock to watchlist
  const addStock = useCallback((item) => {
    setWatchlist(prev => {
      if (prev.stocks.some(s => s.symbol === item.symbol)) {
        return prev
      }
      return {
        ...prev,
        stocks: [...prev.stocks, {
          symbol: item.symbol,
          name: item.name,
          exchange: item.exchange
        }]
      }
    })
  }, [])

  // Remove a stock from watchlist
  const removeStock = useCallback((symbol) => {
    setWatchlist(prev => ({
      ...prev,
      stocks: prev.stocks.filter(s => s.symbol !== symbol)
    }))
    setPrices(prev => {
      const newPrices = { ...prev }
      delete newPrices[symbol]
      return newPrices
    })
  }, [])

  // Add a crypto to watchlist
  const addCrypto = useCallback((item) => {
    setWatchlist(prev => {
      if (prev.crypto.some(c => c.symbol === item.symbol)) {
        return prev
      }
      return {
        ...prev,
        crypto: [...prev.crypto, {
          id: item.id,
          symbol: item.symbol,
          name: item.name
        }]
      }
    })
  }, [])

  // Remove a crypto from watchlist
  const removeCrypto = useCallback((symbol) => {
    setWatchlist(prev => ({
      ...prev,
      crypto: prev.crypto.filter(c => c.symbol !== symbol)
    }))
    setPrices(prev => {
      const newPrices = { ...prev }
      delete newPrices[symbol]
      return newPrices
    })
  }, [])

  // Get enriched watchlist with prices
  const getEnrichedStocks = useCallback(() => {
    return watchlist.stocks.map(item => ({
      ...item,
      ...(prices[item.symbol] || {})
    }))
  }, [watchlist.stocks, prices])

  const getEnrichedCrypto = useCallback(() => {
    return watchlist.crypto.map(item => ({
      ...item,
      ...(prices[item.symbol] || {})
    }))
  }, [watchlist.crypto, prices])

  const value = {
    // Raw data
    watchlist,
    prices,

    // State
    isRefreshing,
    lastUpdated,

    // Enriched getters
    getEnrichedStocks,
    getEnrichedCrypto,

    // Actions
    addStock,
    removeStock,
    addCrypto,
    removeCrypto,
    refreshPrices
  }

  return (
    <WatchlistContext.Provider value={value}>
      {children}
    </WatchlistContext.Provider>
  )
}

/**
 * Hook to access watchlist context
 * @returns {object} Watchlist context value
 * @throws {Error} If used outside WatchlistProvider
 */
export function useWatchlist() {
  const context = useContext(WatchlistContext)
  if (!context) {
    throw new Error('useWatchlist must be used within a WatchlistProvider')
  }
  return context
}
