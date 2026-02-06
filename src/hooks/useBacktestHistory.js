/**
 * Backtest History Hook
 *
 * Provides localStorage persistence for backtest run history.
 * Stores the last N backtest configurations and summary results
 * for quick comparison and re-running.
 */

import { useState, useCallback, useEffect } from 'react'

const STORAGE_KEY = 'northstar-backtest-history'
const MAX_HISTORY = 10

/**
 * Hook for managing backtest run history
 *
 * @returns {object} History state and management functions
 */
export function useBacktestHistory() {
  const [history, setHistory] = useState([])

  // Load history from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        // Validate it's an array
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch (error) {
      console.warn('Failed to load backtest history:', error)
      // Reset corrupted data
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [])

  /**
   * Add a new backtest run to history
   * @param {object} config - Backtest configuration
   * @param {object} results - Backtest results summary
   */
  const addRun = useCallback((config, results) => {
    if (!config || !results) return

    const run = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      // Configuration
      strategy: config.strategy || config.strategyId,
      strategyName: config.strategyName,
      symbols: config.selectedSymbols || config.symbols || [],
      startDate: config.startDate,
      endDate: config.endDate,
      initialCapital: config.capital || config.initialCapital,
      // Key results
      totalReturn: results.totalReturn,
      sharpeRatio: results.sharpeRatio,
      maxDrawdown: results.maxDrawdown,
      totalTrades: results.totalTrades,
      winRate: results.winRate,
      profitFactor: results.profitFactor === Infinity ? null : results.profitFactor,
      // Advanced features used
      enabledFeatures: {
        monteCarlo: config.enableMonteCarlo,
        walkForward: config.enableWalkForward,
        optimization: config.enableOptimization,
        benchmark: config.enableBenchmark,
        stopLoss: config.enableStopLoss,
        takeProfit: config.enableTakeProfit,
      },
    }

    setHistory(prevHistory => {
      // Prepend new run and keep only MAX_HISTORY items
      const updated = [run, ...prevHistory].slice(0, MAX_HISTORY)

      // Persist to localStorage
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.warn('Failed to save backtest history:', error)
      }

      return updated
    })

    return run.id
  }, [])

  /**
   * Remove a specific run from history
   * @param {number} runId - The run ID to remove
   */
  const removeRun = useCallback(runId => {
    setHistory(prevHistory => {
      const updated = prevHistory.filter(run => run.id !== runId)

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.warn('Failed to update backtest history:', error)
      }

      return updated
    })
  }, [])

  /**
   * Clear all history
   */
  const clearHistory = useCallback(() => {
    setHistory([])
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.warn('Failed to clear backtest history:', error)
    }
  }, [])

  /**
   * Get a specific run by ID
   * @param {number} runId - The run ID to find
   * @returns {object|undefined} The run if found
   */
  const getRun = useCallback(
    runId => {
      return history.find(run => run.id === runId)
    },
    [history]
  )

  /**
   * Get the most recent run
   * @returns {object|undefined} The most recent run if exists
   */
  const getLatestRun = useCallback(() => {
    return history[0]
  }, [history])

  /**
   * Compare two runs by their IDs
   * @param {number} runId1 - First run ID
   * @param {number} runId2 - Second run ID
   * @returns {object|null} Comparison data or null if runs not found
   */
  const compareRuns = useCallback(
    (runId1, runId2) => {
      const run1 = history.find(run => run.id === runId1)
      const run2 = history.find(run => run.id === runId2)

      if (!run1 || !run2) return null

      return {
        run1,
        run2,
        differences: {
          totalReturn: run1.totalReturn - run2.totalReturn,
          sharpeRatio: run1.sharpeRatio - run2.sharpeRatio,
          maxDrawdown: run1.maxDrawdown - run2.maxDrawdown,
          winRate: run1.winRate - run2.winRate,
        },
        better: {
          totalReturn: run1.totalReturn > run2.totalReturn ? run1.id : run2.id,
          sharpeRatio: run1.sharpeRatio > run2.sharpeRatio ? run1.id : run2.id,
          maxDrawdown: run1.maxDrawdown < run2.maxDrawdown ? run1.id : run2.id,
          winRate: run1.winRate > run2.winRate ? run1.id : run2.id,
        },
      }
    },
    [history]
  )

  /**
   * Filter history by strategy
   * @param {string} strategyId - Strategy to filter by
   * @returns {array} Filtered history
   */
  const filterByStrategy = useCallback(
    strategyId => {
      return history.filter(run => run.strategy === strategyId)
    },
    [history]
  )

  /**
   * Get best performing run by a specific metric
   * @param {string} metric - Metric to sort by (totalReturn, sharpeRatio, etc.)
   * @returns {object|undefined} Best performing run
   */
  const getBestRun = useCallback(
    (metric = 'sharpeRatio') => {
      if (history.length === 0) return undefined

      // For maxDrawdown, lower is better
      if (metric === 'maxDrawdown') {
        return history.reduce((best, run) =>
          (run[metric] || 0) < (best[metric] || 0) ? run : best
        )
      }

      // For other metrics, higher is better
      return history.reduce((best, run) => ((run[metric] || 0) > (best[metric] || 0) ? run : best))
    },
    [history]
  )

  return {
    // State
    history,
    count: history.length,
    isEmpty: history.length === 0,
    maxHistory: MAX_HISTORY,

    // Actions
    addRun,
    removeRun,
    clearHistory,

    // Queries
    getRun,
    getLatestRun,
    getBestRun,
    compareRuns,
    filterByStrategy,
  }
}

export default useBacktestHistory
