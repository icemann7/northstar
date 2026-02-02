/**
 * Copy Trading Service
 * Handles copying trades from followed strategies and traders
 */

import { requireAuthAndSupabaseAsync } from '../../utils/authGuards'

/**
 * Copy trading status
 */
export const COPY_STATUS = {
  ACTIVE: 'active',
  PAUSED: 'paused',
  STOPPED: 'stopped'
}

/**
 * Copy mode options
 */
export const COPY_MODE = {
  FIXED_AMOUNT: 'fixed_amount',      // Copy with fixed dollar amount
  PERCENTAGE: 'percentage',          // Copy with percentage of portfolio
  PROPORTIONAL: 'proportional',      // Match position sizing proportionally
  CUSTOM: 'custom'                   // Custom rules
}

/**
 * Start copying a strategy
 * @param {Object} config Copy trading configuration
 * @returns {Promise<Object>} Copy trading relationship
 */
export async function startCopying(config) {
  const {
    strategyId,
    mode = COPY_MODE.PERCENTAGE,
    allocation = 10,              // Percentage of portfolio or fixed amount
    maxPositionSize = 25,         // Max % per position
    stopLossPercent = null,       // Optional stop loss
    takeProfitPercent = null,     // Optional take profit
    excludeSymbols = [],          // Symbols to exclude
    brokerAccountId = null        // Linked broker account
  } = config

  // Validate financial parameters to prevent abuse
  if (typeof allocation !== 'number' || allocation < 0 || allocation > 100) {
    throw new Error('Allocation must be between 0 and 100 percent')
  }
  if (typeof maxPositionSize !== 'number' || maxPositionSize < 1 || maxPositionSize > 100) {
    throw new Error('Max position size must be between 1 and 100 percent')
  }
  if (stopLossPercent !== null && (typeof stopLossPercent !== 'number' || stopLossPercent < 0 || stopLossPercent > 100)) {
    throw new Error('Stop loss must be between 0 and 100 percent')
  }
  if (takeProfitPercent !== null && (typeof takeProfitPercent !== 'number' || takeProfitPercent < 0 || takeProfitPercent > 1000)) {
    throw new Error('Take profit must be between 0 and 1000 percent')
  }
  if (!Array.isArray(excludeSymbols)) {
    throw new Error('Exclude symbols must be an array')
  }

  const { user, supabase } = await requireAuthAndSupabaseAsync('copy trade')

  // Check if already copying this strategy
  const { data: existing } = await supabase
    .from('copy_trading')
    .select('id')
    .eq('strategy_id', strategyId)
    .eq('follower_id', user.id)
    .eq('status', COPY_STATUS.ACTIVE)
    .single()

  if (existing) {
    throw new Error('Already copying this strategy')
  }

  const { data, error } = await supabase
    .from('copy_trading')
    .insert({
      strategy_id: strategyId,
      follower_id: user.id,
      mode,
      allocation,
      max_position_size: maxPositionSize,
      stop_loss_percent: stopLossPercent,
      take_profit_percent: takeProfitPercent,
      exclude_symbols: excludeSymbols,
      broker_account_id: brokerAccountId,
      status: COPY_STATUS.ACTIVE,
      created_at: new Date().toISOString()
    })
    .select()
    .single()

  if (error) throw error

  // Increment follower count
  await supabase.rpc('increment_follower_count', { strategy_id: strategyId })

  return data
}

/**
 * Update copy trading settings
 * @param {string} copyId Copy trading relationship ID
 * @param {Object} updates Settings to update
 * @returns {Promise<Object>} Updated configuration
 */
export async function updateCopySettings(copyId, updates) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('update copy settings')

  // Whitelist allowed update fields to prevent privilege escalation
  const ALLOWED_FIELDS = ['mode', 'allocation', 'max_position_size', 'stop_loss_percent',
                          'take_profit_percent', 'exclude_symbols', 'broker_account_id', 'status']
  const safeUpdates = {}
  for (const field of ALLOWED_FIELDS) {
    if (field in updates) {
      safeUpdates[field] = updates[field]
    }
  }

  const { data, error } = await supabase
    .from('copy_trading')
    .update({
      ...safeUpdates,
      updated_at: new Date().toISOString()
    })
    .eq('id', copyId)
    .eq('follower_id', user.id)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Pause copy trading
 * @param {string} copyId Copy trading relationship ID
 * @returns {Promise<Object>} Updated configuration
 */
export async function pauseCopying(copyId) {
  return updateCopySettings(copyId, { status: COPY_STATUS.PAUSED })
}

/**
 * Resume copy trading
 * @param {string} copyId Copy trading relationship ID
 * @returns {Promise<Object>} Updated configuration
 */
export async function resumeCopying(copyId) {
  return updateCopySettings(copyId, { status: COPY_STATUS.ACTIVE })
}

/**
 * Stop copy trading completely
 * @param {string} copyId Copy trading relationship ID
 * @param {boolean} closePositions Whether to close open positions
 * @returns {Promise<void>}
 */
export async function stopCopying(copyId, closePositions = false) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('stop copy trading')

  // Get the copy relationship
  const { data: copy } = await supabase
    .from('copy_trading')
    .select('strategy_id')
    .eq('id', copyId)
    .eq('follower_id', user.id)
    .single()

  if (!copy) throw new Error('Copy trading relationship not found')

  // Update status
  const { error } = await supabase
    .from('copy_trading')
    .update({
      status: COPY_STATUS.STOPPED,
      stopped_at: new Date().toISOString()
    })
    .eq('id', copyId)
    .eq('follower_id', user.id)

  if (error) throw error

  // Decrement follower count
  await supabase.rpc('decrement_follower_count', { strategy_id: copy.strategy_id })

  // If close positions, queue them for closing
  if (closePositions) {
    await supabase
      .from('copy_positions')
      .update({ status: 'pending_close' })
      .eq('copy_id', copyId)
      .eq('status', 'open')
  }
}

/**
 * Get active copy trading relationships
 * @returns {Promise<Array>} Array of copy relationships
 */
export async function getActiveCopies() {
  const { user, supabase } = await requireAuthAndSupabaseAsync('get active copies')

  const { data, error } = await supabase
    .from('copy_trading')
    .select(`
      *,
      strategy:shared_strategies(
        id,
        name,
        user:users(id, username, avatar_url)
      ),
      performance:copy_performance(
        total_pnl,
        total_trades,
        win_rate,
        avg_return
      )
    `)
    .eq('follower_id', user.id)
    .in('status', [COPY_STATUS.ACTIVE, COPY_STATUS.PAUSED])
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

/**
 * Get copy trading history
 * @param {string} copyId Optional specific copy ID
 * @param {number} limit Number of records
 * @returns {Promise<Array>} Array of copied trades
 */
export async function getCopyHistory(copyId = null, limit = 50) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('get copy history')

  let query = supabase
    .from('copy_trades')
    .select(`
      *,
      copy:copy_trading(
        strategy:shared_strategies(id, name)
      )
    `)
    .eq('follower_id', user.id)
    .order('executed_at', { ascending: false })
    .limit(limit)

  if (copyId) {
    query = query.eq('copy_id', copyId)
  }

  const { data, error } = await query

  if (error) throw error
  return data
}

/**
 * Get copy performance summary
 * @param {string} copyId Copy trading relationship ID
 * @returns {Promise<Object>} Performance metrics
 */
export async function getCopyPerformance(copyId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('get copy performance')

  const { data, error } = await supabase
    .from('copy_performance')
    .select('*')
    .eq('copy_id', copyId)
    .eq('follower_id', user.id)
    .single()

  if (error) throw error
  return data
}

/**
 * Calculate suggested allocation based on risk profile
 * @param {string} riskProfile Risk profile (conservative, moderate, aggressive)
 * @param {number} portfolioValue Total portfolio value
 * @returns {Object} Suggested allocation settings
 */
export function suggestAllocation(riskProfile, portfolioValue) {
  const suggestions = {
    conservative: {
      allocation: 5,
      maxPositionSize: 10,
      stopLossPercent: 2,
      description: 'Low-risk allocation suitable for preserving capital'
    },
    moderate: {
      allocation: 15,
      maxPositionSize: 20,
      stopLossPercent: 5,
      description: 'Balanced allocation for moderate growth'
    },
    aggressive: {
      allocation: 30,
      maxPositionSize: 30,
      stopLossPercent: 10,
      description: 'High-risk allocation for maximum growth potential'
    }
  }

  const profile = suggestions[riskProfile] || suggestions.moderate

  return {
    ...profile,
    suggestedAmount: (portfolioValue * profile.allocation) / 100
  }
}

export default {
  startCopying,
  updateCopySettings,
  pauseCopying,
  resumeCopying,
  stopCopying,
  getActiveCopies,
  getCopyHistory,
  getCopyPerformance,
  suggestAllocation,
  COPY_STATUS,
  COPY_MODE
}
