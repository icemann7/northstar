/**
 * Copy Trading Executor
 *
 * Executes copy trades based on source strategy signals.
 * Handles position sizing, risk management, and broker integration.
 */

import { getSupabaseClientAsync, isSupabaseConfigured } from '../supabase/client'
import { COPY_STATUS, COPY_MODE } from './copyTrading'
import { getPaperTradingEngine } from '../paperTrading/PaperTradingEngine'

/**
 * Copy Trade Executor class
 * Manages execution of copy trades for active copy relationships
 */
export class CopyTradingExecutor {
  constructor() {
    this.activeCopies = new Map() // copyId -> copy config
    this.paperEngine = null
    this.subscriptions = []
    this.isRunning = false
  }

  /**
   * Initialize the executor
   * Loads active copy relationships and sets up listeners
   * @param {string} userId
   */
  async initialize(userId) {
    if (!isSupabaseConfigured() || !userId) {
      console.warn('[CopyTradingExecutor] Not initialized: Supabase not configured or no user')
      return
    }

    try {
      // Load active copy relationships
      const supabase = await getSupabaseClientAsync()
      const { data, error } = await supabase
        .from('copy_trading')
        .select(`
          *,
          strategy:strategy_id (
            id,
            name,
            user_id
          )
        `)
        .eq('follower_id', userId)
        .in('status', [COPY_STATUS.ACTIVE])

      if (error) throw error

      // Store active copies
      data?.forEach(copy => {
        this.activeCopies.set(copy.id, copy)
      })

      // Get paper trading engine for execution
      this.paperEngine = getPaperTradingEngine()

      // Subscribe to real-time strategy trade signals
      this._subscribeToTradeSignals(supabase, userId)

      this.isRunning = true
      console.log(`[CopyTradingExecutor] Initialized with ${this.activeCopies.size} active copies`)
    } catch (error) {
      console.error('[CopyTradingExecutor] Initialization failed:', error)
    }
  }

  /**
   * Subscribe to real-time trade signals from copied strategies
   */
  _subscribeToTradeSignals(supabase, userId) {
    // Subscribe to strategy_signals table for real-time updates
    const subscription = supabase
      .channel('copy-trade-signals')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'strategy_signals'
        },
        (payload) => {
          this._handleTradeSignal(payload.new, userId)
        }
      )
      .subscribe()

    this.subscriptions.push(subscription)
  }

  /**
   * Handle incoming trade signal from a source strategy
   */
  async _handleTradeSignal(signal, followerId) {
    const { strategy_id, symbol, action, price, quantity, timestamp } = signal

    // Find active copies that follow this strategy
    const relevantCopies = Array.from(this.activeCopies.values()).filter(
      copy => copy.strategy_id === strategy_id && copy.status === COPY_STATUS.ACTIVE
    )

    if (relevantCopies.length === 0) return

    for (const copy of relevantCopies) {
      try {
        // Check if symbol is excluded
        if (copy.exclude_symbols?.includes(symbol)) {
          console.log(`[CopyTradingExecutor] Skipping ${symbol} - excluded for copy ${copy.id}`)
          continue
        }

        // Calculate position size based on copy mode
        const positionSize = this._calculatePositionSize(copy, price, quantity)

        if (positionSize <= 0) {
          console.log(`[CopyTradingExecutor] Position size 0 for copy ${copy.id}`)
          continue
        }

        // Execute the trade
        await this._executeCopyTrade(copy, {
          symbol,
          action,
          price,
          quantity: positionSize,
          sourceSignalId: signal.id,
          timestamp
        })
      } catch (error) {
        console.error(`[CopyTradingExecutor] Failed to process signal for copy ${copy.id}:`, error)
      }
    }
  }

  /**
   * Calculate position size based on copy trading configuration
   */
  _calculatePositionSize(copy, price, sourceQuantity) {
    const {
      mode,
      allocation,
      max_position_size
    } = copy

    // Get portfolio value (would need to be passed or fetched)
    const portfolioValue = 100000 // Default, should be fetched from user account

    let positionValue = 0

    switch (mode) {
      case COPY_MODE.FIXED_AMOUNT:
        positionValue = allocation
        break

      case COPY_MODE.PERCENTAGE:
        positionValue = (allocation / 100) * portfolioValue
        break

      case COPY_MODE.PROPORTIONAL:
        // Match the source's percentage allocation
        const sourceValue = price * sourceQuantity
        const sourcePercentage = 0.1 // Would need source portfolio value
        positionValue = sourcePercentage * portfolioValue * (allocation / 100)
        break

      default:
        positionValue = (allocation / 100) * portfolioValue
    }

    // Apply max position size limit
    const maxValue = (max_position_size / 100) * portfolioValue
    positionValue = Math.min(positionValue, maxValue)

    // Calculate quantity
    const quantity = Math.floor(positionValue / price)

    return Math.max(0, quantity)
  }

  /**
   * Execute a copy trade
   */
  async _executeCopyTrade(copy, trade) {
    const { symbol, action, price, quantity, sourceSignalId, timestamp } = trade

    try {
      // If broker is connected, execute via broker
      if (copy.broker_account_id && this.paperEngine) {
        // Find session with matching broker
        const sessions = this.paperEngine.getAllSessions()
        const brokerSession = sessions.find(s => s.useBroker && s.broker)

        if (brokerSession) {
          await this.paperEngine._executeBrokerOrder(brokerSession, {
            symbol,
            side: action === 'buy' ? 'buy' : 'sell',
            qty: quantity,
            type: 'market'
          })
        } else {
          // Execute via simulation
          await this._executeSimulatedTrade(copy, trade)
        }
      } else {
        // Execute via simulation
        await this._executeSimulatedTrade(copy, trade)
      }

      // Record the copy trade
      await this._recordCopyTrade(copy, trade)

      console.log(`[CopyTradingExecutor] Executed ${action} ${quantity} ${symbol} for copy ${copy.id}`)
    } catch (error) {
      console.error(`[CopyTradingExecutor] Trade execution failed:`, error)
      throw error
    }
  }

  /**
   * Execute a simulated trade for paper copy trading
   */
  async _executeSimulatedTrade(copy, trade) {
    const { symbol, action, price, quantity } = trade

    // Store in copy_positions table
    if (isSupabaseConfigured()) {
      const supabase = await getSupabaseClientAsync()

      if (action === 'buy') {
        await supabase
          .from('copy_positions')
          .insert({
            copy_id: copy.id,
            symbol,
            quantity,
            entry_price: price,
            status: 'open',
            opened_at: new Date().toISOString()
          })
      } else {
        // Close position
        const { data: position } = await supabase
          .from('copy_positions')
          .select('*')
          .eq('copy_id', copy.id)
          .eq('symbol', symbol)
          .eq('status', 'open')
          .single()

        if (position) {
          const pnl = (price - position.entry_price) * position.quantity

          await supabase
            .from('copy_positions')
            .update({
              exit_price: price,
              pnl,
              status: 'closed',
              closed_at: new Date().toISOString()
            })
            .eq('id', position.id)

          // Update copy performance
          await this._updateCopyPerformance(copy.id, pnl)
        }
      }
    }
  }

  /**
   * Record a copy trade in the database
   */
  async _recordCopyTrade(copy, trade) {
    if (!isSupabaseConfigured()) return

    const supabase = await getSupabaseClientAsync()
    const { symbol, action, price, quantity, sourceSignalId, timestamp } = trade

    await supabase
      .from('copy_trades')
      .insert({
        copy_id: copy.id,
        follower_id: copy.follower_id,
        symbol,
        side: action,
        quantity,
        price,
        source_signal_id: sourceSignalId,
        executed_at: timestamp || new Date().toISOString()
      })
  }

  /**
   * Update copy trading performance metrics
   */
  async _updateCopyPerformance(copyId, pnl) {
    if (!isSupabaseConfigured()) return

    const supabase = await getSupabaseClientAsync()

    // Get or create performance record
    const { data: existing } = await supabase
      .from('copy_performance')
      .select('*')
      .eq('copy_id', copyId)
      .single()

    if (existing) {
      // Update existing
      const newTotalPnl = (existing.total_pnl || 0) + pnl
      const newTotalTrades = (existing.total_trades || 0) + 1
      const newWins = pnl > 0 ? (existing.winning_trades || 0) + 1 : (existing.winning_trades || 0)
      const winRate = newTotalTrades > 0 ? (newWins / newTotalTrades) * 100 : 0

      await supabase
        .from('copy_performance')
        .update({
          total_pnl: newTotalPnl,
          total_trades: newTotalTrades,
          winning_trades: newWins,
          win_rate: winRate,
          avg_return: newTotalPnl / newTotalTrades,
          updated_at: new Date().toISOString()
        })
        .eq('copy_id', copyId)
    } else {
      // Create new
      await supabase
        .from('copy_performance')
        .insert({
          copy_id: copyId,
          total_pnl: pnl,
          total_trades: 1,
          winning_trades: pnl > 0 ? 1 : 0,
          win_rate: pnl > 0 ? 100 : 0,
          avg_return: pnl,
          created_at: new Date().toISOString()
        })
    }
  }

  /**
   * Add a new copy relationship to track
   */
  addCopy(copy) {
    this.activeCopies.set(copy.id, copy)
  }

  /**
   * Remove a copy relationship from tracking
   */
  removeCopy(copyId) {
    this.activeCopies.delete(copyId)
  }

  /**
   * Update a copy relationship
   */
  updateCopy(copyId, updates) {
    const existing = this.activeCopies.get(copyId)
    if (existing) {
      this.activeCopies.set(copyId, { ...existing, ...updates })
    }
  }

  /**
   * Clean up subscriptions and stop the executor
   */
  async shutdown() {
    this.isRunning = false

    // Unsubscribe from all channels
    for (const subscription of this.subscriptions) {
      await subscription.unsubscribe()
    }

    this.subscriptions = []
    this.activeCopies.clear()

    console.log('[CopyTradingExecutor] Shutdown complete')
  }
}

// Singleton instance
let executorInstance = null

/**
 * Get the copy trading executor instance
 * @returns {CopyTradingExecutor}
 */
export function getCopyTradingExecutor() {
  if (!executorInstance) {
    executorInstance = new CopyTradingExecutor()
  }
  return executorInstance
}

export default CopyTradingExecutor
