/**
 * Copy Trading Context
 *
 * Tracks copy trading relationships and performance.
 * Syncs with Supabase when authenticated, falls back to localStorage offline.
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useAuth } from './AuthContext'

const STORAGE_KEY = 'northstar_copy_trading'

const CopyTradingContext = createContext(null)

/**
 * Load copy trading data from localStorage
 */
function loadFromStorage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      return JSON.parse(saved)
    }
  } catch (err) {
    console.warn('[CopyTradingContext] Failed to load from storage:', err)
  }
  return { copies: [], performance: {} }
}

/**
 * Save copy trading data to localStorage
 */
function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (err) {
    console.warn('[CopyTradingContext] Failed to save to storage:', err)
  }
}

export function CopyTradingProvider({ children }) {
  const { user, isAuthenticated, isOnline } = useAuth()
  const [copies, setCopies] = useState([])
  const [performance, setPerformance] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Load data on mount
  useEffect(() => {
    const stored = loadFromStorage()
    setCopies(stored.copies || [])
    setPerformance(stored.performance || {})
    setLoading(false)

    // TODO: If authenticated and online, sync with Supabase
    if (isAuthenticated && isOnline) {
      // syncWithSupabase()
    }
  }, [isAuthenticated, isOnline])

  // Save to localStorage when data changes
  useEffect(() => {
    if (!loading) {
      saveToStorage({ copies, performance })
    }
  }, [copies, performance, loading])

  // Start copying a trader
  const startCopy = useCallback(async (traderId, traderName, allocation) => {
    try {
      const newCopy = {
        id: `copy_${Date.now()}`,
        traderId,
        traderName,
        allocation,
        startDate: new Date().toISOString(),
        status: 'active',
        totalPnL: 0,
        tradesExecuted: 0
      }

      setCopies(prev => [...prev, newCopy])

      // Initialize performance tracking
      setPerformance(prev => ({
        ...prev,
        [newCopy.id]: {
          dailyReturns: [],
          totalReturn: 0,
          winRate: 0,
          trades: []
        }
      }))

      // TODO: If authenticated, sync to Supabase
      return newCopy
    } catch (err) {
      console.error('[CopyTradingContext] Failed to start copy:', err)
      setError(err.message)
      throw err
    }
  }, [])

  // Stop copying a trader
  const stopCopy = useCallback(async (copyId) => {
    try {
      setCopies(prev => prev.map(c =>
        c.id === copyId
          ? { ...c, status: 'stopped', endDate: new Date().toISOString() }
          : c
      ))

      // TODO: If authenticated, sync to Supabase
    } catch (err) {
      console.error('[CopyTradingContext] Failed to stop copy:', err)
      setError(err.message)
      throw err
    }
  }, [])

  // Update allocation for a copy
  const updateAllocation = useCallback(async (copyId, newAllocation) => {
    try {
      setCopies(prev => prev.map(c =>
        c.id === copyId
          ? { ...c, allocation: newAllocation }
          : c
      ))
    } catch (err) {
      console.error('[CopyTradingContext] Failed to update allocation:', err)
      throw err
    }
  }, [])

  // Record a copied trade (called by paper trading engine)
  const recordCopiedTrade = useCallback((copyId, trade) => {
    setCopies(prev => prev.map(c => {
      if (c.id !== copyId) return c
      return {
        ...c,
        totalPnL: c.totalPnL + (trade.pnl || 0),
        tradesExecuted: c.tradesExecuted + 1
      }
    }))

    setPerformance(prev => {
      const current = prev[copyId] || { dailyReturns: [], totalReturn: 0, winRate: 0, trades: [] }
      const trades = [...current.trades, trade]
      const wins = trades.filter(t => (t.pnl || 0) > 0).length
      const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0
      const totalReturn = trades.reduce((sum, t) => sum + (t.pnl || 0), 0)

      return {
        ...prev,
        [copyId]: {
          ...current,
          trades,
          winRate,
          totalReturn
        }
      }
    })
  }, [])

  // Get active copies
  const getActiveCopies = useCallback(() => {
    return copies.filter(c => c.status === 'active')
  }, [copies])

  // Get copy performance
  const getCopyPerformance = useCallback((copyId) => {
    return performance[copyId] || null
  }, [performance])

  // Get total allocated amount
  const getTotalAllocation = useCallback(() => {
    return copies
      .filter(c => c.status === 'active')
      .reduce((sum, c) => sum + (c.allocation || 0), 0)
  }, [copies])

  const value = {
    // State
    copies,
    performance,
    loading,
    error,

    // Computed
    activeCopies: getActiveCopies(),
    totalAllocation: getTotalAllocation(),

    // Actions
    startCopy,
    stopCopy,
    updateAllocation,
    recordCopiedTrade,
    getActiveCopies,
    getCopyPerformance,
    getTotalAllocation
  }

  return (
    <CopyTradingContext.Provider value={value}>
      {children}
    </CopyTradingContext.Provider>
  )
}

/**
 * Hook to access copy trading context
 * @returns {object} Copy trading context value
 * @throws {Error} If used outside CopyTradingProvider
 */
export function useCopyTrading() {
  const context = useContext(CopyTradingContext)
  if (!context) {
    throw new Error('useCopyTrading must be used within a CopyTradingProvider')
  }
  return context
}
