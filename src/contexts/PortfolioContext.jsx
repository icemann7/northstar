/**
 * Portfolio Context
 *
 * Provides shared portfolio state from PaperTradingEngine to Dashboard.
 * Aggregates data from all paper trading sessions for real-time updates.
 */

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { getPaperTradingEngine } from '../services/paperTrading/PaperTradingEngine'

const PortfolioContext = createContext(null)

// Refresh interval for portfolio data
const REFRESH_INTERVAL = 30000 // 30 seconds

export function PortfolioProvider({ children }) {
  const [sessions, setSessions] = useState([])
  const [totalValue, setTotalValue] = useState(0)
  const [totalCash, setTotalCash] = useState(0)
  const [totalGain, setTotalGain] = useState(0)
  const [totalGainPercent, setTotalGainPercent] = useState(0)
  const [dayChange, setDayChange] = useState(0)
  const [dayChangePercent, setDayChangePercent] = useState(0)
  const [positions, setPositions] = useState([])
  const [loading, setLoading] = useState(true)
  const engineRef = useRef(null)
  const refreshIntervalRef = useRef(null)

  // Initialize engine
  useEffect(() => {
    engineRef.current = getPaperTradingEngine()
  }, [])

  // Calculate aggregated portfolio data
  const calculateAggregates = useCallback((sessionList) => {
    let aggregateValue = 0
    let aggregateCash = 0
    let aggregateInitial = 0
    let aggregateDayChange = 0
    const allPositions = []

    for (const session of sessionList) {
      const metrics = session.metrics || {}
      const portfolio = session.portfolio || {}

      aggregateValue += metrics.currentValue || portfolio.totalValue || session.initialCapital || 0
      aggregateCash += portfolio.cash || 0
      aggregateInitial += session.initialCapital || 10000

      // Calculate day change from today's trades
      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)
      const todayTrades = (session.trades || []).filter(t =>
        new Date(t.timestamp) >= todayStart
      )
      const todayPnL = todayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0)
      aggregateDayChange += todayPnL

      // Collect all positions
      const sessionPositions = Object.entries(portfolio.positions || {}).map(([symbol, pos]) => ({
        ...pos,
        symbol,
        sessionId: session.id,
        sessionName: session.name
      }))
      allPositions.push(...sessionPositions)
    }

    const aggregateGain = aggregateValue - aggregateInitial
    const aggregateGainPercent = aggregateInitial > 0
      ? ((aggregateValue - aggregateInitial) / aggregateInitial) * 100
      : 0
    const aggregateDayPercent = aggregateValue > 0
      ? (aggregateDayChange / (aggregateValue - aggregateDayChange)) * 100
      : 0

    setTotalValue(aggregateValue)
    setTotalCash(aggregateCash)
    setTotalGain(aggregateGain)
    setTotalGainPercent(aggregateGainPercent)
    setDayChange(aggregateDayChange)
    setDayChangePercent(aggregateDayPercent)
    setPositions(allPositions)
  }, [])

  // Load and refresh portfolio data
  const refreshPortfolio = useCallback(() => {
    if (!engineRef.current) return

    const allSessions = engineRef.current.getAllSessions()
    setSessions(allSessions)
    calculateAggregates(allSessions)
    setLoading(false)
  }, [calculateAggregates])

  // Initial load and set up refresh interval
  useEffect(() => {
    refreshPortfolio()

    refreshIntervalRef.current = setInterval(refreshPortfolio, REFRESH_INTERVAL)

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }
    }
  }, [refreshPortfolio])

  // Listen for engine events
  useEffect(() => {
    const handleEngineUpdate = () => {
      refreshPortfolio()
    }

    window.addEventListener('paperTradingUpdate', handleEngineUpdate)
    window.addEventListener('tradeExecuted', handleEngineUpdate)
    window.addEventListener('sessionCreated', handleEngineUpdate)
    window.addEventListener('sessionDeleted', handleEngineUpdate)

    return () => {
      window.removeEventListener('paperTradingUpdate', handleEngineUpdate)
      window.removeEventListener('tradeExecuted', handleEngineUpdate)
      window.removeEventListener('sessionCreated', handleEngineUpdate)
      window.removeEventListener('sessionDeleted', handleEngineUpdate)
    }
  }, [refreshPortfolio])

  // Get active sessions count
  const getActiveSessionsCount = useCallback(() => {
    return sessions.filter(s => s.status === 'running' || s.status === 'paused').length
  }, [sessions])

  // Get total positions count
  const getPositionsCount = useCallback(() => {
    return positions.length
  }, [positions])

  // Get top performing positions
  const getTopPositions = useCallback((limit = 5) => {
    return [...positions]
      .sort((a, b) => (b.unrealizedPnL || 0) - (a.unrealizedPnL || 0))
      .slice(0, limit)
  }, [positions])

  const value = {
    // State
    sessions,
    loading,

    // Aggregated metrics
    totalValue,
    totalCash,
    totalGain,
    totalGainPercent,
    dayChange,
    dayChangePercent,
    positions,

    // Computed
    activeSessionsCount: getActiveSessionsCount(),
    positionsCount: getPositionsCount(),

    // Actions
    refreshPortfolio,
    getTopPositions,
    getActiveSessionsCount,
    getPositionsCount
  }

  return (
    <PortfolioContext.Provider value={value}>
      {children}
    </PortfolioContext.Provider>
  )
}

/**
 * Hook to access portfolio context
 * @returns {object} Portfolio context value
 * @throws {Error} If used outside PortfolioProvider
 */
export function usePortfolio() {
  const context = useContext(PortfolioContext)
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider')
  }
  return context
}
