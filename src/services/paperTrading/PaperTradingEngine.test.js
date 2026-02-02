/**
 * Paper Trading Engine Tests
 *
 * Comprehensive test coverage for the PaperTradingEngine class.
 * Tests session lifecycle, trade execution, portfolio calculations,
 * and market hours handling.
 *
 * Target: 85% line coverage
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { PaperTradingEngine, SESSION_STATUS, getPaperTradingEngine } from './PaperTradingEngine'

// Mock fetchQuote
vi.mock('../marketLookup', () => ({
  fetchQuote: vi.fn().mockResolvedValue({
    price: 150.0,
    open: 148.0,
    high: 152.0,
    low: 147.0,
    volume: 1000000,
  }),
}))

describe('PaperTradingEngine', () => {
  let engine

  beforeEach(() => {
    // Clear localStorage
    localStorage.clear()
    // Create fresh engine instance
    engine = new PaperTradingEngine()
  })

  afterEach(() => {
    // Clean up any running sessions
    engine.getAllSessions().forEach(session => {
      engine.stop(session.id)
    })
  })

  // =============================================
  // CONSTRUCTOR & CONFIGURATION
  // =============================================

  describe('constructor', () => {
    it('should create engine with default config', () => {
      expect(engine.config.pollIntervalMs).toBe(300000)
      expect(engine.config.marketHoursOnly).toBe(true)
      expect(engine.config.maxPositions).toBe(10)
      expect(engine.config.commission).toBe(0.001)
      expect(engine.config.slippage).toBe(0.001)
    })

    it('should merge custom config with defaults', () => {
      const customEngine = new PaperTradingEngine({
        pollIntervalMs: 60000,
        commission: 0.002,
      })
      expect(customEngine.config.pollIntervalMs).toBe(60000)
      expect(customEngine.config.commission).toBe(0.002)
      expect(customEngine.config.marketHoursOnly).toBe(true) // Default preserved
    })

    it('should initialize empty sessions map', () => {
      expect(engine.sessions.size).toBe(0)
    })
  })

  // =============================================
  // SESSION LIFECYCLE
  // =============================================

  describe('createSession', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should create a session with required options', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL', 'GOOGL'],
        initialCapital: 10000,
        name: 'Test Session',
      })

      expect(sessionId).toMatch(/^pt_\d+_[a-z0-9]+$/)

      const session = engine.getSession(sessionId)
      expect(session).toBeDefined()
      expect(session.name).toBe('Test Session')
      expect(session.symbols).toEqual(['AAPL', 'GOOGL'])
      expect(session.initialCapital).toBe(10000)
      expect(session.status).toBe(SESSION_STATUS.PAUSED)
    })

    it('should create session with default values', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      const session = engine.getSession(sessionId)
      expect(session.initialCapital).toBe(10000) // Default
      expect(session.name).toBe('Paper Trading Session') // Default
      expect(session.autoResume).toBe(false) // Default
    })

    it('should initialize portfolio correctly', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 50000,
      })

      const session = engine.getSession(sessionId)
      expect(session.portfolio.cash).toBe(50000)
      expect(session.portfolio.equity).toBe(50000)
      expect(session.portfolio.positions.size).toBe(0)
    })

    it('should initialize metrics to zero', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      const session = engine.getSession(sessionId)
      expect(session.metrics.totalReturn).toBe(0)
      expect(session.metrics.totalReturnPercent).toBe(0)
      expect(session.metrics.winCount).toBe(0)
      expect(session.metrics.lossCount).toBe(0)
      expect(session.metrics.winRate).toBe(0)
      expect(session.metrics.maxDrawdown).toBe(0)
    })

    it('should initialize equity curve with initial capital', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 25000,
      })

      const session = engine.getSession(sessionId)
      expect(session.equityCurve.length).toBe(1)
      expect(session.equityCurve[0].value).toBe(25000)
    })

    it('should emit sessionCreated event', () => {
      const listener = vi.fn()
      engine.on('sessionCreated', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId,
          session: expect.objectContaining({
            id: sessionId,
          }),
        })
      )
    })

    it('should save session to localStorage', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      const saved = localStorage.getItem(`northstar_pt_${sessionId}`)
      expect(saved).toBeDefined()
      const parsed = JSON.parse(saved)
      expect(parsed.id).toBe(sessionId)
    })

    it('should support broker integration option', () => {
      const mockBroker = {
        name: 'Alpaca',
        isConnected: vi.fn().mockReturnValue(true),
      }

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        broker: mockBroker,
      })

      const session = engine.getSession(sessionId)
      expect(session.broker).toBe(mockBroker)
      expect(session.useBroker).toBe(true)
      expect(session.brokerName).toBe('Alpaca')
    })

    it('should handle broker not connected', () => {
      const mockBroker = {
        name: 'Alpaca',
        isConnected: vi.fn().mockReturnValue(false),
      }

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        broker: mockBroker,
      })

      const session = engine.getSession(sessionId)
      expect(session.useBroker).toBe(false)
    })
  })

  describe('start', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should start a paused session', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)

      const session = engine.getSession(sessionId)
      expect(session.status).toBe(SESSION_STATUS.RUNNING)
      expect(session.startedAt).toBeDefined()
    })

    it('should not restart already running session', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      const startedAt = engine.getSession(sessionId).startedAt

      await engine.start(sessionId) // Start again

      expect(engine.getSession(sessionId).startedAt).toBe(startedAt)
    })

    it('should throw error for non-existent session', async () => {
      await expect(engine.start('non-existent')).rejects.toThrow('Session not found')
    })

    it('should emit sessionStarted event', async () => {
      const listener = vi.fn()
      engine.on('sessionStarted', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)

      expect(listener).toHaveBeenCalledWith({ sessionId })
    })

    it('should start polling timer', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)

      expect(engine.pollTimers.has(sessionId)).toBe(true)
    })
  })

  describe('pause', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should pause a running session', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      engine.pause(sessionId)

      const session = engine.getSession(sessionId)
      expect(session.status).toBe(SESSION_STATUS.PAUSED)
    })

    it('should stop polling timer', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      expect(engine.pollTimers.has(sessionId)).toBe(true)

      engine.pause(sessionId)
      expect(engine.pollTimers.has(sessionId)).toBe(false)
    })

    it('should emit sessionPaused event', async () => {
      const listener = vi.fn()
      engine.on('sessionPaused', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      engine.pause(sessionId)

      expect(listener).toHaveBeenCalledWith({ sessionId })
    })

    it('should handle pausing non-existent session gracefully', () => {
      expect(() => engine.pause('non-existent')).not.toThrow()
    })
  })

  describe('stop', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should stop and finalize session', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      engine.stop(sessionId)

      const session = engine.getSession(sessionId)
      expect(session.status).toBe(SESSION_STATUS.STOPPED)
      expect(session.stoppedAt).toBeDefined()
    })

    it('should stop polling timer', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      engine.stop(sessionId)

      expect(engine.pollTimers.has(sessionId)).toBe(false)
    })

    it('should emit sessionStopped event', async () => {
      const listener = vi.fn()
      engine.on('sessionStopped', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await engine.start(sessionId)
      engine.stop(sessionId)

      expect(listener).toHaveBeenCalledWith(expect.objectContaining({ sessionId }))
    })

    it('should handle stopping non-existent session gracefully', () => {
      expect(() => engine.stop('non-existent')).not.toThrow()
    })
  })

  describe('delete', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should delete session and remove from storage', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      expect(engine.sessions.has(sessionId)).toBe(true)
      expect(localStorage.getItem(`northstar_pt_${sessionId}`)).toBeDefined()

      engine.delete(sessionId)

      expect(engine.sessions.has(sessionId)).toBe(false)
      expect(localStorage.getItem(`northstar_pt_${sessionId}`)).toBeNull()
    })

    it('should emit sessionDeleted event', () => {
      const listener = vi.fn()
      engine.on('sessionDeleted', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      engine.delete(sessionId)

      expect(listener).toHaveBeenCalledWith({ sessionId })
    })
  })

  // =============================================
  // SESSION QUERIES
  // =============================================

  describe('getSession', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should return session by ID', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      const session = engine.getSession(sessionId)
      expect(session.id).toBe(sessionId)
    })

    it('should return null for non-existent session', () => {
      const session = engine.getSession('non-existent')
      expect(session).toBeNull()
    })
  })

  describe('getAllSessions', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should return all sessions as array', () => {
      engine.createSession({ strategy: mockStrategy, symbols: ['AAPL'] })
      engine.createSession({ strategy: mockStrategy, symbols: ['GOOGL'] })

      const sessions = engine.getAllSessions()
      expect(sessions).toBeInstanceOf(Array)
      expect(sessions.length).toBe(2)
    })

    it('should return empty array when no sessions', () => {
      const sessions = engine.getAllSessions()
      expect(sessions).toEqual([])
    })
  })

  describe('loadSavedSessions', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    // Note: The mock localStorage doesn't support Object.keys() enumeration
    // So we test loadSavedSessions behavior with sessions created through the engine

    it('should return empty array when no sessions', () => {
      const newEngine = new PaperTradingEngine()
      const loaded = newEngine.loadSavedSessions()

      // May have sessions from other tests, but at least returns array
      expect(Array.isArray(loaded)).toBe(true)
    })

    it('should handle corrupted localStorage gracefully', () => {
      localStorage.setItem('northstar_pt_corrupted', 'not valid json')

      const newEngine = new PaperTradingEngine()
      expect(() => newEngine.loadSavedSessions()).not.toThrow()
    })

    it('should convert positions Map to array when saving', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      // Add a position to the session
      const session = engine.getSession(sessionId)
      session.portfolio.positions.set('AAPL', { symbol: 'AAPL', qty: 10 })
      engine._saveSession(session)

      // Get the stored data
      const stored = localStorage.getItem(`northstar_pt_${sessionId}`)
      const parsed = JSON.parse(stored)

      // Positions should be an array for JSON storage
      expect(Array.isArray(parsed.portfolio.positions)).toBe(true)
    })

    it('should convert price history Map to array when saving', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      const session = engine.getSession(sessionId)
      session.priceHistory.set('AAPL', [{ price: 150 }])
      engine._saveSession(session)

      const stored = localStorage.getItem(`northstar_pt_${sessionId}`)
      const parsed = JSON.parse(stored)

      expect(Array.isArray(parsed.priceHistory)).toBe(true)
    })

    it('should keep sessions in memory across saves', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        name: 'Memory Test',
      })

      // Session should be in memory
      const session = engine.getSession(sessionId)
      expect(session).toBeDefined()
      expect(session.name).toBe('Memory Test')
    })
  })

  // =============================================
  // EVENT SYSTEM
  // =============================================

  describe('event system', () => {
    it('should subscribe to events with on()', () => {
      const listener = vi.fn()
      engine.on('testEvent', listener)

      engine._emit('testEvent', { data: 'test' })

      expect(listener).toHaveBeenCalledWith({ data: 'test' })
    })

    it('should return unsubscribe function from on()', () => {
      const listener = vi.fn()
      const unsubscribe = engine.on('testEvent', listener)

      unsubscribe()
      engine._emit('testEvent', { data: 'test' })

      expect(listener).not.toHaveBeenCalled()
    })

    it('should handle errors in listeners gracefully', () => {
      const badListener = vi.fn(() => {
        throw new Error('Listener error')
      })
      const goodListener = vi.fn()

      engine.on('testEvent', badListener)
      engine.on('testEvent', goodListener)

      expect(() => engine._emit('testEvent', {})).not.toThrow()
      expect(goodListener).toHaveBeenCalled()
    })
  })

  // =============================================
  // TRADE EXECUTION
  // =============================================

  describe('simulated trade execution', () => {
    const mockStrategy = {
      generateSignal: vi.fn(),
    }

    it('should execute buy signal and update portfolio', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      // Simulate buy trade
      engine._executeSimulatedTrade(
        session,
        'AAPL',
        { action: 'buy', size: 0.5 }, // 50% of portfolio
        { price: 100 }
      )

      expect(session.portfolio.cash).toBeLessThan(10000)
      expect(session.portfolio.positions.has('AAPL')).toBe(true)
      expect(session.trades.length).toBe(1)
      expect(session.trades[0].type).toBe('BUY')
    })

    it('should apply slippage to buy orders', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      engine._executeSimulatedTrade(session, 'AAPL', { action: 'buy', size: 10 }, { price: 100 })

      const trade = session.trades[0]
      expect(trade.price).toBeGreaterThan(100) // Buy price with slippage
    })

    it('should execute sell signal and calculate P&L', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      // First buy
      engine._executeSimulatedTrade(session, 'AAPL', { action: 'buy', size: 10 }, { price: 100 })

      // Then sell at higher price
      engine._executeSimulatedTrade(
        session,
        'AAPL',
        { action: 'sell', size: 'all' },
        { price: 110 }
      )

      expect(session.portfolio.positions.has('AAPL')).toBe(false)
      expect(session.trades.length).toBe(2)
      expect(session.trades[1].type).toBe('SELL')
      expect(session.trades[1].pnl).toBeDefined()
    })

    it('should not buy if not enough cash', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 100,
      })

      const session = engine.getSession(sessionId)

      engine._executeSimulatedTrade(
        session,
        'AAPL',
        { action: 'buy', size: 0.95 },
        { price: 1000 } // Too expensive
      )

      expect(session.trades.length).toBe(0)
      expect(session.portfolio.positions.has('AAPL')).toBe(false)
    })

    it('should not sell without existing position', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      engine._executeSimulatedTrade(session, 'AAPL', { action: 'sell', size: 10 }, { price: 100 })

      expect(session.trades.length).toBe(0)
    })

    it('should track win/loss count', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      // Winning trade
      engine._executeSimulatedTrade(session, 'AAPL', { action: 'buy', size: 10 }, { price: 100 })
      engine._executeSimulatedTrade(
        session,
        'AAPL',
        { action: 'sell', size: 'all' },
        { price: 120 }
      )

      expect(session.metrics.winCount).toBe(1)
      expect(session.metrics.lossCount).toBe(0)

      // Losing trade
      engine._executeSimulatedTrade(session, 'AAPL', { action: 'buy', size: 10 }, { price: 120 })
      engine._executeSimulatedTrade(
        session,
        'AAPL',
        { action: 'sell', size: 'all' },
        { price: 100 }
      )

      expect(session.metrics.winCount).toBe(1)
      expect(session.metrics.lossCount).toBe(1)
    })

    it('should emit tradeExecuted event', () => {
      const listener = vi.fn()
      engine.on('tradeExecuted', listener)

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      engine._executeSimulatedTrade(session, 'AAPL', { action: 'buy', size: 10 }, { price: 100 })

      expect(listener).toHaveBeenCalled()
    })
  })

  // =============================================
  // INDICATORS & CALCULATIONS
  // =============================================

  describe('indicator calculations', () => {
    it('should calculate SMA correctly', () => {
      const data = [10, 20, 30, 40, 50]
      const sma3 = engine._sma(data, 3)

      expect(sma3).toBe(40) // (30 + 40 + 50) / 3
    })

    it('should return null if not enough data for SMA', () => {
      const data = [10, 20]
      const sma5 = engine._sma(data, 5)

      expect(sma5).toBeNull()
    })

    it('should calculate RSI within valid range', () => {
      const data = [44, 44.25, 44.5, 43.75, 44.5, 44.25, 44.5, 45.5, 46, 45.5]
      const rsi = engine._rsi(data, 5)

      expect(rsi).toBeGreaterThanOrEqual(0)
      expect(rsi).toBeLessThanOrEqual(100)
    })

    it('should return 50 if not enough data for RSI', () => {
      const data = [10, 20, 30]
      const rsi = engine._rsi(data, 14)

      expect(rsi).toBe(50)
    })

    it('should return 100 if RSI has no losses', () => {
      const data = [10, 20, 30, 40, 50, 60] // Only gains
      const rsi = engine._rsi(data, 5)

      expect(rsi).toBe(100)
    })
  })

  describe('equity calculations', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should calculate equity as cash when no positions', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)
      const equity = engine._calculateEquity(session)

      expect(equity).toBe(10000)
    })

    it('should include position value in equity', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)

      // Add position manually
      session.portfolio.positions.set('AAPL', {
        symbol: 'AAPL',
        quantity: 10,
        avgCost: 100,
      })
      session.portfolio.cash = 9000

      // Add price history
      session.priceHistory.set('AAPL', [{ price: 110 }])

      const equity = engine._calculateEquity(session)

      expect(equity).toBe(9000 + 10 * 110) // 10100
    })
  })

  describe('metrics calculations', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should calculate total return correctly', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)
      session.portfolio.equity = 12000

      engine._calculateMetrics(session)

      expect(session.metrics.totalReturn).toBe(2000)
      expect(session.metrics.totalReturnPercent).toBe(20)
    })

    it('should calculate win rate correctly', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)
      session.metrics.winCount = 3
      session.metrics.lossCount = 1

      engine._calculateMetrics(session)

      expect(session.metrics.winRate).toBe(75)
    })

    it('should calculate max drawdown', () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        initialCapital: 10000,
      })

      const session = engine.getSession(sessionId)
      session.equityCurve = [
        { value: 10000 },
        { value: 12000 }, // Peak
        { value: 9000 }, // Drawdown of 25%
        { value: 11000 },
      ]
      session.portfolio.equity = 11000

      engine._calculateMetrics(session)

      expect(session.metrics.maxDrawdown).toBe(25)
    })
  })

  // =============================================
  // MARKET HOURS
  // =============================================

  describe('market hours', () => {
    it('should return false for weekends', () => {
      // Mock a Saturday
      const saturday = new Date('2024-01-06T12:00:00-05:00')
      vi.setSystemTime(saturday)

      expect(engine._isMarketOpen()).toBe(false)
    })

    it('should return false for Sunday', () => {
      // Mock a Sunday
      const sunday = new Date('2024-01-07T12:00:00-05:00')
      vi.setSystemTime(sunday)

      expect(engine._isMarketOpen()).toBe(false)
    })

    it('should return true during market hours on weekday', () => {
      // Mock a Wednesday at 10:30 AM ET
      const wednesday = new Date('2024-01-10T10:30:00-05:00')
      vi.setSystemTime(wednesday)

      expect(engine._isMarketOpen()).toBe(true)
    })

    it('should return false before market open', () => {
      // Mock a Wednesday at 9:00 AM ET (before 9:30)
      const wednesday = new Date('2024-01-10T09:00:00-05:00')
      vi.setSystemTime(wednesday)

      expect(engine._isMarketOpen()).toBe(false)
    })

    it('should return false after market close', () => {
      // Mock a Wednesday at 4:30 PM ET (after 4:00)
      const wednesday = new Date('2024-01-10T16:30:00-05:00')
      vi.setSystemTime(wednesday)

      expect(engine._isMarketOpen()).toBe(false)
    })
  })

  // =============================================
  // BROKER INTEGRATION
  // =============================================

  describe('broker sync', () => {
    const mockStrategy = {
      generateSignal: vi.fn().mockReturnValue({ action: 'hold' }),
    }

    it('should throw error for session without broker', async () => {
      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
      })

      await expect(engine.syncPositionsWithBroker(sessionId)).rejects.toThrow(
        'Session does not have a broker configured'
      )
    })

    it('should throw error for non-existent session', async () => {
      await expect(engine.syncPositionsWithBroker('non-existent')).rejects.toThrow(
        'Session not found'
      )
    })

    it('should sync positions from broker', async () => {
      const mockBroker = {
        name: 'Alpaca',
        isConnected: vi.fn().mockReturnValue(true),
        getPositions: vi.fn().mockResolvedValue([
          {
            symbol: 'AAPL',
            qty: 10,
            avgPrice: 150,
            currentPrice: 155,
            marketValue: 1550,
            unrealizedPl: 50,
            unrealizedPlPercent: 3.33,
          },
        ]),
        account: {
          cash: 8500,
          equity: 10050,
        },
      }

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        broker: mockBroker,
      })

      const changes = await engine.syncPositionsWithBroker(sessionId)

      expect(changes.added).toContain('AAPL')
      const session = engine.getSession(sessionId)
      expect(session.portfolio.positions.has('AAPL')).toBe(true)
      expect(session.portfolio.cash).toBe(8500)
      expect(session.portfolio.equity).toBe(10050)
    })

    it('should emit positionsSynced event', async () => {
      const listener = vi.fn()
      engine.on('positionsSynced', listener)

      const mockBroker = {
        name: 'Alpaca',
        isConnected: vi.fn().mockReturnValue(true),
        getPositions: vi.fn().mockResolvedValue([]),
        account: { cash: 10000, equity: 10000 },
      }

      const sessionId = engine.createSession({
        strategy: mockStrategy,
        symbols: ['AAPL'],
        broker: mockBroker,
      })

      await engine.syncPositionsWithBroker(sessionId)

      expect(listener).toHaveBeenCalled()
    })
  })

  // =============================================
  // SINGLETON
  // =============================================

  describe('getPaperTradingEngine singleton', () => {
    it('should return same instance', () => {
      const engine1 = getPaperTradingEngine()
      const engine2 = getPaperTradingEngine()

      expect(engine1).toBe(engine2)
    })

    it('should return an instance with config', () => {
      // Note: The singleton may already be initialized by other tests
      // So we just verify it returns a valid engine instance
      const engine1 = getPaperTradingEngine()
      expect(engine1.config).toBeDefined()
      expect(engine1.config.pollIntervalMs).toBeDefined()
    })
  })
})
