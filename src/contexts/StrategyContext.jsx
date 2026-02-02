/**
 * Strategy Context
 *
 * Provides shared strategy state across Backtest, Social, and Profile pages.
 * Uses hybridStorage for localStorage + Supabase sync.
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useAuth } from './AuthContext'
import {
  loadStrategies,
  saveVisualStrategy,
  deleteStrategyHybrid as deleteStoredStrategy
} from '../services/storage/hybridStorage'

const StrategyContext = createContext(null)

export function StrategyProvider({ children }) {
  const { user, isAuthenticated } = useAuth()
  const [strategies, setStrategies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Load strategies on mount and when auth changes
  useEffect(() => {
    async function fetchStrategies() {
      setLoading(true)
      setError(null)

      try {
        const userId = user?.id || null
        const result = await loadStrategies(userId)
        // loadStrategies returns { visual: [], code: [] }, extract visual strategies
        const loadedStrategies = result?.visual || []
        setStrategies(loadedStrategies)
      } catch (err) {
        console.error('[StrategyContext] Failed to load strategies:', err)
        setError(err.message)
        setStrategies([])
      } finally {
        setLoading(false)
      }
    }

    fetchStrategies()
  }, [user?.id])

  // Listen for strategy updates from other components
  useEffect(() => {
    const handleStrategyUpdate = (event) => {
      const { action, strategy, strategyId } = event.detail || {}

      if (action === 'save' && strategy) {
        setStrategies(prev => {
          const index = prev.findIndex(s => s.id === strategy.id)
          if (index >= 0) {
            const updated = [...prev]
            updated[index] = strategy
            return updated
          }
          return [...prev, strategy]
        })
      } else if (action === 'delete' && strategyId) {
        setStrategies(prev => prev.filter(s => s.id !== strategyId))
      }
    }

    window.addEventListener('strategyUpdated', handleStrategyUpdate)
    return () => window.removeEventListener('strategyUpdated', handleStrategyUpdate)
  }, [])

  // Save a strategy
  const saveStrategy = useCallback(async (strategy) => {
    try {
      const userId = user?.id || null
      const saved = await saveVisualStrategy(userId, strategy)

      // Dispatch event for cross-component updates
      window.dispatchEvent(new CustomEvent('strategyUpdated', {
        detail: { action: 'save', strategy: saved }
      }))

      return saved
    } catch (err) {
      console.error('[StrategyContext] Failed to save strategy:', err)
      throw err
    }
  }, [user?.id])

  // Delete a strategy
  const deleteStrategy = useCallback(async (strategyId) => {
    try {
      const strategy = strategies.find(s => s.id === strategyId)
      if (!strategy) {
        console.warn('[StrategyContext] Strategy not found:', strategyId)
        return
      }

      const userId = user?.id || null
      await deleteStoredStrategy(userId, strategy)

      // Dispatch event for cross-component updates
      window.dispatchEvent(new CustomEvent('strategyUpdated', {
        detail: { action: 'delete', strategyId }
      }))
    } catch (err) {
      console.error('[StrategyContext] Failed to delete strategy:', err)
      throw err
    }
  }, [user?.id, strategies])

  // Toggle strategy public/private status
  const togglePublic = useCallback(async (strategyId) => {
    const strategy = strategies.find(s => s.id === strategyId)
    if (!strategy) return

    try {
      const updated = {
        ...strategy,
        isPublic: !strategy.isPublic,
        updatedAt: new Date().toISOString()
      }

      await saveStrategy(updated)
    } catch (err) {
      console.error('[StrategyContext] Failed to toggle public:', err)
      throw err
    }
  }, [strategies, saveStrategy])

  // Get user's strategies (owned by current user)
  const getUserStrategies = useCallback(() => {
    // Defensive check: ensure strategies is an array
    if (!Array.isArray(strategies)) return []
    if (!user?.id) {
      return strategies.filter(s => !s.userId) // Local-only strategies
    }
    return strategies.filter(s => s.userId === user.id || !s.userId)
  }, [strategies, user?.id])

  // Get public strategies (for discovery)
  const getPublicStrategies = useCallback(() => {
    // Defensive check: ensure strategies is an array
    if (!Array.isArray(strategies)) return []
    return strategies.filter(s => s.isPublic)
  }, [strategies])

  const value = {
    // State
    strategies,
    loading,
    error,

    // Computed
    isAuthenticated,
    userStrategies: getUserStrategies(),
    publicStrategies: getPublicStrategies(),

    // Actions
    saveStrategy,
    deleteStrategy,
    togglePublic,
    getUserStrategies,
    getPublicStrategies
  }

  return (
    <StrategyContext.Provider value={value}>
      {children}
    </StrategyContext.Provider>
  )
}

/**
 * Hook to access strategy context
 * @returns {object} Strategy context value
 * @throws {Error} If used outside StrategyProvider
 */
export function useStrategies() {
  const context = useContext(StrategyContext)
  if (!context) {
    throw new Error('useStrategies must be used within a StrategyProvider')
  }
  return context
}
