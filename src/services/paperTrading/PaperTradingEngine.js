/**
 * Paper Trading Engine
 * Simulates live trading by executing strategy signals against real-time market data
 * without risking actual capital.
 */

import { fetchQuote } from '../marketLookup'

// Paper trading session statuses
export const SESSION_STATUS = {
  RUNNING: 'running',
  PAUSED: 'paused',
  STOPPED: 'stopped',
  ERROR: 'error',
}

// Default configuration
const DEFAULT_CONFIG = {
  pollIntervalMs: 300000, // 5 minutes
  marketHoursOnly: true,
  maxPositions: 10,
  commission: 0.001, // 0.1%
  slippage: 0.001, // 0.1%
}

/**
 * Paper Trading Engine Class
 * Manages paper trading sessions with live price feeds
 */
export class PaperTradingEngine {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.sessions = new Map() // Active sessions
    this.pollTimers = new Map() // Polling timers
    this.listeners = new Map() // Event listeners
  }

  /**
   * Create a new paper trading session
   * @param {Object} options - Session options
   * @param {Object} options.strategy - Trading strategy
   * @param {Array} options.symbols - Symbols to trade
   * @param {number} options.initialCapital - Starting capital
   * @param {string} options.name - Session name
   * @param {Object} options.broker - Optional broker adapter (e.g., AlpacaAdapter)
   * @param {boolean} options.autoResume - Whether to auto-resume on page reload (default: false)
   * @returns {string} Session ID
   */
  createSession(options) {
    const {
      strategy,
      symbols,
      initialCapital = 10000,
      name = 'Paper Trading Session',
      broker = null,
      autoResume = false,
    } = options

    const sessionId = `pt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Determine if using broker or simulation
    const useBroker = broker && broker.isConnected && broker.isConnected()
    const effectiveCapital = initialCapital

    const session = {
      id: sessionId,
      name,
      strategy,
      symbols,
      initialCapital: effectiveCapital,
      status: SESSION_STATUS.PAUSED,
      autoResume, // Whether to auto-resume on page reload
      createdAt: new Date().toISOString(),
      startedAt: null,
      lastUpdatedAt: null,

      // Broker integration
      broker,
      useBroker,
      brokerName: broker?.name || null,

      // Portfolio state
      portfolio: {
        cash: effectiveCapital,
        positions: new Map(),
        equity: effectiveCapital,
      },

      // Historical data
      trades: [],
      equityCurve: [{ timestamp: Date.now(), value: initialCapital }],
      priceHistory: new Map(), // symbol -> price history

      // Strategy state
      strategyContext: {
        state: {},
        indicators: new Map(),
      },

      // Performance metrics
      metrics: {
        totalReturn: 0,
        totalReturnPercent: 0,
        winCount: 0,
        lossCount: 0,
        winRate: 0,
        maxDrawdown: 0,
        sharpeRatio: 0,
      },

      // Errors and warnings
      errors: [],
      warnings: [],
    }

    this.sessions.set(sessionId, session)
    this._saveSession(session)
    this._emit('sessionCreated', { sessionId, session })

    return sessionId
  }

  /**
   * Start a paper trading session
   * @param {string} sessionId - Session ID
   */
  async start(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`)
    }

    if (session.status === SESSION_STATUS.RUNNING) {
      return // Already running
    }

    session.status = SESSION_STATUS.RUNNING
    session.startedAt = session.startedAt || new Date().toISOString()
    session.lastUpdatedAt = new Date().toISOString()

    // Initial price fetch
    await this._updatePrices(session)

    // Start polling
    const timer = setInterval(() => this._pollCycle(sessionId), this.config.pollIntervalMs)
    this.pollTimers.set(sessionId, timer)

    this._saveSession(session)
    this._emit('sessionStarted', { sessionId })
  }

  /**
   * Pause a paper trading session
   * @param {string} sessionId - Session ID
   */
  pause(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) return

    session.status = SESSION_STATUS.PAUSED
    session.lastUpdatedAt = new Date().toISOString()

    // Stop polling
    const timer = this.pollTimers.get(sessionId)
    if (timer) {
      clearInterval(timer)
      this.pollTimers.delete(sessionId)
    }

    this._saveSession(session)
    this._emit('sessionPaused', { sessionId })
  }

  /**
   * Stop and finalize a paper trading session
   * @param {string} sessionId - Session ID
   */
  stop(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) return

    // Close all positions at current prices
    this._closeAllPositions(session)

    session.status = SESSION_STATUS.STOPPED
    session.stoppedAt = new Date().toISOString()
    session.lastUpdatedAt = new Date().toISOString()

    // Stop polling
    const timer = this.pollTimers.get(sessionId)
    if (timer) {
      clearInterval(timer)
      this.pollTimers.delete(sessionId)
    }

    // Calculate final metrics
    this._calculateMetrics(session)

    this._saveSession(session)
    this._emit('sessionStopped', { sessionId, session })
  }

  /**
   * Delete a paper trading session
   * @param {string} sessionId - Session ID
   */
  delete(sessionId) {
    this.stop(sessionId)
    this.sessions.delete(sessionId)
    localStorage.removeItem(`northstar_pt_${sessionId}`)
    this._emit('sessionDeleted', { sessionId })
  }

  /**
   * Get session by ID
   * @param {string} sessionId - Session ID
   * @returns {Object|null} Session or null
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId) || null
  }

  /**
   * Get all sessions
   * @returns {Array} Array of sessions
   */
  getAllSessions() {
    return Array.from(this.sessions.values())
  }

  /**
   * Load sessions from localStorage
   * Sessions with autoResume=true will be started automatically
   */
  loadSavedSessions() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('northstar_pt_'))
    const sessionsToResume = []

    for (const key of keys) {
      try {
        const session = JSON.parse(localStorage.getItem(key))
        if (session && session.id) {
          // Convert positions Map from stored array
          if (Array.isArray(session.portfolio?.positions)) {
            session.portfolio.positions = new Map(session.portfolio.positions)
          }
          if (Array.isArray(session.priceHistory)) {
            session.priceHistory = new Map(session.priceHistory)
          }
          if (Array.isArray(session.strategyContext?.indicators)) {
            session.strategyContext.indicators = new Map(session.strategyContext.indicators)
          }

          // Check if session was running and has autoResume enabled
          const wasRunning = session.status === SESSION_STATUS.RUNNING
          const shouldResume = session.autoResume && wasRunning

          // Set to paused initially
          session.status = SESSION_STATUS.PAUSED

          this.sessions.set(session.id, session)

          // Queue for auto-resume if applicable
          if (shouldResume) {
            sessionsToResume.push(session.id)
          }
        }
      } catch (error) {
        console.error('Failed to load session:', key, error)
      }
    }

    // Auto-resume sessions in the background
    if (sessionsToResume.length > 0) {
      setTimeout(() => {
        sessionsToResume.forEach(sessionId => {
          this.start(sessionId).catch(err => {
            console.error(`Failed to auto-resume session ${sessionId}:`, err)
          })
        })
      }, 1000) // Small delay to allow UI to initialize
    }

    return this.getAllSessions()
  }

  /**
   * Sync positions with broker
   * Reconciles local portfolio state with actual broker positions
   * @param {string} sessionId - Session ID
   */
  async syncPositionsWithBroker(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`)
    }

    if (!session.useBroker || !session.broker) {
      throw new Error('Session does not have a broker configured')
    }

    try {
      // Get positions from broker
      const brokerPositions = await session.broker.getPositions()

      // Create a map of broker positions
      const brokerPositionMap = new Map()
      for (const pos of brokerPositions) {
        brokerPositionMap.set(pos.symbol, {
          symbol: pos.symbol,
          qty: pos.qty,
          avgPrice: pos.avgPrice,
          currentPrice: pos.currentPrice,
          marketValue: pos.marketValue,
          unrealizedPl: pos.unrealizedPl,
          unrealizedPlPercent: pos.unrealizedPlPercent,
        })
      }

      // Track sync changes
      const changes = {
        added: [],
        updated: [],
        removed: [],
      }

      // Update local positions to match broker
      for (const [symbol, brokerPos] of brokerPositionMap) {
        const localPos = session.portfolio.positions.get(symbol)

        if (!localPos) {
          // Position exists on broker but not locally - add it
          session.portfolio.positions.set(symbol, {
            symbol,
            qty: brokerPos.qty,
            entryPrice: brokerPos.avgPrice,
            currentPrice: brokerPos.currentPrice,
            marketValue: brokerPos.marketValue,
            unrealizedPl: brokerPos.unrealizedPl,
            syncedFromBroker: true,
          })
          changes.added.push(symbol)
        } else if (localPos.qty !== brokerPos.qty) {
          // Position qty mismatch - update to broker value
          localPos.qty = brokerPos.qty
          localPos.entryPrice = brokerPos.avgPrice
          localPos.currentPrice = brokerPos.currentPrice
          localPos.marketValue = brokerPos.marketValue
          localPos.unrealizedPl = brokerPos.unrealizedPl
          changes.updated.push(symbol)
        }
      }

      // Remove local positions that don't exist on broker
      for (const [symbol] of session.portfolio.positions) {
        if (!brokerPositionMap.has(symbol)) {
          session.portfolio.positions.delete(symbol)
          changes.removed.push(symbol)
        }
      }

      // Get account balance from broker
      const account = session.broker.account
      if (account) {
        session.portfolio.cash = account.cash
        session.portfolio.equity = account.equity
      }

      // Recalculate metrics
      this._calculateMetrics(session)
      this._saveSession(session)

      this._emit('positionsSynced', {
        sessionId,
        changes,
        portfolio: {
          cash: session.portfolio.cash,
          equity: session.portfolio.equity,
          positionCount: session.portfolio.positions.size,
        },
      })

      return changes
    } catch (error) {
      session.errors.push({
        timestamp: new Date().toISOString(),
        type: 'POSITION_SYNC_ERROR',
        message: error.message,
      })
      this._saveSession(session)
      throw error
    }
  }

  /**
   * Subscribe to events
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, [])
    }
    this.listeners.get(event).push(callback)

    return () => {
      const callbacks = this.listeners.get(event)
      const index = callbacks.indexOf(callback)
      if (index > -1) {
        callbacks.splice(index, 1)
      }
    }
  }

  // =====================================
  // PRIVATE METHODS
  // =====================================

  /**
   * Emit an event to listeners
   */
  _emit(event, data) {
    const callbacks = this.listeners.get(event) || []
    callbacks.forEach(cb => {
      try {
        cb(data)
      } catch (error) {
        console.error(`Error in ${event} listener:`, error)
      }
    })
  }

  /**
   * Save session to localStorage
   */
  _saveSession(session) {
    try {
      // Convert Maps to arrays for JSON serialization
      const serializable = {
        ...session,
        portfolio: {
          ...session.portfolio,
          positions: Array.from(session.portfolio.positions.entries()),
        },
        priceHistory: Array.from(session.priceHistory.entries()),
        strategyContext: {
          ...session.strategyContext,
          indicators: Array.from(session.strategyContext.indicators.entries()),
        },
      }
      localStorage.setItem(`northstar_pt_${session.id}`, JSON.stringify(serializable))
    } catch (error) {
      console.error('Failed to save session:', error)
    }
  }

  /**
   * Poll cycle - fetch prices and execute strategy
   */
  async _pollCycle(sessionId) {
    const session = this.sessions.get(sessionId)
    if (!session || session.status !== SESSION_STATUS.RUNNING) {
      return
    }

    // Check market hours if configured
    if (this.config.marketHoursOnly && !this._isMarketOpen()) {
      return
    }

    try {
      // Update prices
      await this._updatePrices(session)

      // Execute strategy for each symbol
      for (const symbol of session.symbols) {
        await this._executeStrategyForSymbol(session, symbol)
      }

      // Update equity curve
      const equity = this._calculateEquity(session)
      session.portfolio.equity = equity
      session.equityCurve.push({ timestamp: Date.now(), value: equity })

      // Calculate metrics
      this._calculateMetrics(session)

      session.lastUpdatedAt = new Date().toISOString()
      this._saveSession(session)
      this._emit('sessionUpdated', { sessionId, session })
    } catch (error) {
      session.errors.push({
        timestamp: new Date().toISOString(),
        message: error.message,
      })
      session.status = SESSION_STATUS.ERROR
      this._saveSession(session)
      this._emit('sessionError', { sessionId, error: error.message })
    }
  }

  /**
   * Update prices for all symbols in session
   */
  async _updatePrices(session) {
    for (const symbol of session.symbols) {
      try {
        const quote = await fetchQuote(symbol, 'stock')
        if (quote && quote.price) {
          if (!session.priceHistory.has(symbol)) {
            session.priceHistory.set(symbol, [])
          }

          session.priceHistory.get(symbol).push({
            timestamp: Date.now(),
            price: quote.price,
            open: quote.open,
            high: quote.high,
            low: quote.low,
            close: quote.price,
            volume: quote.volume,
          })

          // Keep only last 100 price points per symbol
          const history = session.priceHistory.get(symbol)
          if (history.length > 100) {
            history.shift()
          }
        }
      } catch (error) {
        console.warn(`Failed to fetch price for ${symbol}:`, error.message)
      }
    }
  }

  /**
   * Execute strategy for a single symbol
   */
  async _executeStrategyForSymbol(session, symbol) {
    const { strategy, portfolio, strategyContext } = session

    // Get current price data
    const history = session.priceHistory.get(symbol)
    if (!history || history.length === 0) return

    const currentBar = history[history.length - 1]
    const position = portfolio.positions.get(symbol) || null

    // Build indicators (simplified for paper trading)
    const indicators = this._calculateSimpleIndicators(history)
    strategyContext.indicators.set(symbol, indicators)

    // Portfolio state for strategy
    const portfolioState = {
      cash: portfolio.cash,
      equity: portfolio.equity,
      initialCapital: session.initialCapital,
      positions: portfolio.positions,
    }

    // Execute strategy
    let signal = null
    try {
      if (typeof strategy.generateSignal === 'function') {
        signal = strategy.generateSignal(currentBar, indicators, position, portfolioState)
      } else if (typeof strategy === 'function') {
        signal = strategy(currentBar, indicators, position, portfolioState)
      }
    } catch (error) {
      session.warnings.push({
        timestamp: new Date().toISOString(),
        message: `Strategy error for ${symbol}: ${error.message}`,
      })
      return
    }

    if (!signal || signal.action === 'hold') return

    // Execute trade based on signal
    this._executeTrade(session, symbol, signal, currentBar)
  }

  /**
   * Execute a trade - supports both simulation and broker execution
   */
  async _executeTrade(session, symbol, signal, bar) {
    // If broker is connected, use broker execution
    if (session.useBroker && session.broker) {
      try {
        await this._executeBrokerTrade(session, symbol, signal, bar)
        return
      } catch (error) {
        console.error(`[PaperTrading] Broker trade failed for ${symbol}:`, error)
        session.warnings.push({
          timestamp: new Date().toISOString(),
          message: `Broker trade failed: ${error.message}. Falling back to simulation.`,
        })
        // Fall back to simulation
      }
    }

    // Simulation-based trade execution
    this._executeSimulatedTrade(session, symbol, signal, bar)
  }

  /**
   * Execute a trade through the connected broker
   */
  async _executeBrokerTrade(session, symbol, signal, bar) {
    const { broker, portfolio } = session
    const price = bar.price || bar.close
    const position = portfolio.positions.get(symbol)

    // Calculate quantity
    let quantity = 0
    if (signal.action === 'buy' && !position) {
      if (typeof signal.size === 'number') {
        if (signal.size <= 1) {
          quantity = Math.floor((portfolio.cash * signal.size) / price)
        } else {
          quantity = Math.floor(signal.size)
        }
      } else {
        quantity = Math.floor((portfolio.cash * 0.95) / price)
      }
    } else if (signal.action === 'sell' && position) {
      quantity = position.quantity
    }

    if (quantity <= 0) return

    // Submit order to broker
    const order = await broker.placeOrder({
      symbol,
      qty: quantity,
      side: signal.action,
      type: 'market',
      time_in_force: 'day',
    })

    // Record the trade after order is placed
    const tradeRecord = {
      id: order.id || `trade_${Date.now()}`,
      symbol,
      type: signal.action.toUpperCase(),
      quantity,
      price,
      commission: 0, // Broker handles commission
      value: quantity * price,
      timestamp: new Date().toISOString(),
      brokerOrderId: order.id,
      source: 'broker',
    }

    session.trades.push(tradeRecord)

    // Update local portfolio to match (will be synced with broker)
    if (signal.action === 'buy') {
      portfolio.cash -= quantity * price
      portfolio.positions.set(symbol, {
        symbol,
        quantity,
        avgCost: price,
        entryDate: new Date().toISOString(),
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
      })
    } else if (signal.action === 'sell' && position) {
      const pnl = (price - position.avgCost) * quantity
      portfolio.cash += quantity * price
      portfolio.positions.delete(symbol)
      tradeRecord.pnl = pnl
    }

    this._emit('tradeExecuted', {
      sessionId: session.id,
      trade: tradeRecord,
      source: 'broker',
    })

    // Dispatch global event for PortfolioContext
    window.dispatchEvent(new CustomEvent('tradeExecuted'))
  }

  /**
   * Execute a simulated trade (no broker)
   */
  _executeSimulatedTrade(session, symbol, signal, bar) {
    const { portfolio } = session
    const price = bar.price || bar.close

    // Apply slippage
    const slippageMultiplier =
      signal.action === 'buy' ? 1 + this.config.slippage : 1 - this.config.slippage
    const executionPrice = price * slippageMultiplier

    const position = portfolio.positions.get(symbol)

    if (signal.action === 'buy' && !position) {
      // Calculate quantity
      let quantity = 0
      if (typeof signal.size === 'number') {
        if (signal.size <= 1) {
          // Percentage of portfolio
          quantity = Math.floor((portfolio.cash * signal.size) / executionPrice)
        } else {
          // Specific quantity
          quantity = Math.floor(signal.size)
        }
      } else {
        quantity = Math.floor((portfolio.cash * 0.95) / executionPrice)
      }

      if (quantity <= 0) return

      const cost = quantity * executionPrice
      const commission = cost * this.config.commission

      if (cost + commission > portfolio.cash) {
        return // Not enough cash
      }

      // Execute buy
      portfolio.cash -= cost + commission
      portfolio.positions.set(symbol, {
        symbol,
        quantity,
        avgCost: executionPrice,
        entryDate: new Date().toISOString(),
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
      })

      session.trades.push({
        id: `trade_${Date.now()}`,
        symbol,
        type: 'BUY',
        quantity,
        price: executionPrice,
        commission,
        value: cost,
        timestamp: new Date().toISOString(),
        source: 'simulation',
      })

      this._emit('tradeExecuted', {
        sessionId: session.id,
        trade: session.trades[session.trades.length - 1],
      })
    } else if (signal.action === 'sell' && position) {
      const quantity =
        signal.size === 'all'
          ? position.quantity
          : Math.min(signal.size || position.quantity, position.quantity)

      const proceeds = quantity * executionPrice
      const commission = proceeds * this.config.commission
      const pnl = (executionPrice - position.avgCost) * quantity - commission

      // Execute sell
      portfolio.cash += proceeds - commission

      if (quantity >= position.quantity) {
        portfolio.positions.delete(symbol)
      } else {
        position.quantity -= quantity
      }

      const trade = {
        id: `trade_${Date.now()}`,
        symbol,
        type: 'SELL',
        quantity,
        price: executionPrice,
        commission,
        value: proceeds,
        pnl,
        pnlPercent: ((executionPrice - position.avgCost) / position.avgCost) * 100,
        timestamp: new Date().toISOString(),
      }

      session.trades.push(trade)

      // Update win/loss count
      if (pnl >= 0) {
        session.metrics.winCount++
      } else {
        session.metrics.lossCount++
      }

      this._emit('tradeExecuted', { sessionId: session.id, trade })
    }
  }

  /**
   * Close all positions
   */
  _closeAllPositions(session) {
    for (const [symbol, _position] of session.portfolio.positions) {
      const history = session.priceHistory.get(symbol)
      if (history && history.length > 0) {
        const currentPrice = history[history.length - 1].price
        this._executeTrade(
          session,
          symbol,
          { action: 'sell', size: 'all' },
          { price: currentPrice }
        )
      }
    }
  }

  /**
   * Calculate simple indicators from price history
   */
  _calculateSimpleIndicators(history) {
    const closes = history.map(h => h.close || h.price)

    return {
      sma20: this._sma(closes, 20),
      sma50: this._sma(closes, 50),
      rsi14: this._rsi(closes, 14),
      close: closes[closes.length - 1],
    }
  }

  _sma(data, period) {
    if (data.length < period) return null
    const slice = data.slice(-period)
    return slice.reduce((sum, val) => sum + val, 0) / period
  }

  _rsi(data, period) {
    if (data.length < period + 1) return 50

    let gains = 0
    let losses = 0

    for (let i = data.length - period; i < data.length; i++) {
      const change = data[i] - data[i - 1]
      if (change > 0) gains += change
      else losses -= change
    }

    const avgGain = gains / period
    const avgLoss = losses / period

    if (avgLoss === 0) return 100
    const rs = avgGain / avgLoss
    return 100 - 100 / (1 + rs)
  }

  /**
   * Calculate total equity
   */
  _calculateEquity(session) {
    let equity = session.portfolio.cash

    for (const [symbol, position] of session.portfolio.positions) {
      const history = session.priceHistory.get(symbol)
      if (history && history.length > 0) {
        const currentPrice = history[history.length - 1].price
        equity += position.quantity * currentPrice
      }
    }

    return equity
  }

  /**
   * Calculate performance metrics
   */
  _calculateMetrics(session) {
    const equity = session.portfolio.equity
    const initialCapital = session.initialCapital

    session.metrics.totalReturn = equity - initialCapital
    session.metrics.totalReturnPercent = ((equity - initialCapital) / initialCapital) * 100

    const totalTrades = session.metrics.winCount + session.metrics.lossCount
    session.metrics.winRate = totalTrades > 0 ? (session.metrics.winCount / totalTrades) * 100 : 0

    // Calculate max drawdown
    let peak = initialCapital
    let maxDrawdown = 0

    for (const point of session.equityCurve) {
      if (point.value > peak) peak = point.value
      const drawdown = ((peak - point.value) / peak) * 100
      if (drawdown > maxDrawdown) maxDrawdown = drawdown
    }

    session.metrics.maxDrawdown = maxDrawdown
  }

  /**
   * Check if market is open (US market hours)
   * Uses proper timezone handling for EST/EDT
   */
  _isMarketOpen() {
    const now = new Date()
    const day = now.getDay()

    // Weekend
    if (day === 0 || day === 6) return false

    // Convert to Eastern time using Intl API (handles DST automatically)
    const etTimeStr = now.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    })

    // Parse hour and minute
    const [hourStr, minuteStr] = etTimeStr.split(':')
    const etHour = parseInt(hourStr, 10)
    const etMinute = parseInt(minuteStr, 10)

    // Convert to decimal hours for comparison
    const etDecimalHour = etHour + etMinute / 60

    // Market hours: 9:30 AM - 4:00 PM ET
    const marketOpenHour = 9.5 // 9:30 AM
    const marketCloseHour = 16 // 4:00 PM

    return etDecimalHour >= marketOpenHour && etDecimalHour < marketCloseHour
  }
}

// Singleton instance
let engineInstance = null

export function getPaperTradingEngine(config) {
  if (!engineInstance) {
    engineInstance = new PaperTradingEngine(config)
    engineInstance.loadSavedSessions()
  }
  return engineInstance
}

export default PaperTradingEngine
