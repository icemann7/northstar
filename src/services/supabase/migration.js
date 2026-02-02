/**
 * Data Migration Service
 *
 * Handles one-time migration of localStorage data to Supabase
 * when a user logs in for the first time.
 */

import { getSupabaseClientAsync, isSupabaseConfigured } from './client'

const MIGRATION_KEY_PREFIX = 'northstar_migration_completed_'
const VISUAL_STORAGE_KEY = 'northstar_custom_strategies'
const CODE_STORAGE_KEY = 'northstar_code_strategies'
const ALERTS_STORAGE_KEY = 'northstar_alerts'

/**
 * Check if migration has been completed for this user
 * @param {string} userId
 * @returns {boolean}
 */
export function isMigrationCompleted(userId) {
  return !!localStorage.getItem(`${MIGRATION_KEY_PREFIX}${userId}`)
}

/**
 * Mark migration as completed for this user
 * @param {string} userId
 */
function markMigrationCompleted(userId) {
  localStorage.setItem(`${MIGRATION_KEY_PREFIX}${userId}`, new Date().toISOString())
}

/**
 * Run migration for a user
 * @param {string} userId
 * @returns {Promise<{success: boolean, migrated: object, errors: string[]}>}
 */
export async function runMigration(userId) {
  if (!isSupabaseConfigured() || !userId) {
    return { success: false, migrated: {}, errors: ['Migration requires Supabase configuration'] }
  }

  if (isMigrationCompleted(userId)) {
    return { success: true, migrated: {}, errors: [], skipped: true }
  }

  const migrated = {
    visualStrategies: 0,
    codeStrategies: 0,
    alerts: 0,
    paperTradingSessions: 0
  }
  const errors = []

  try {
    // Migrate visual strategies
    const visualResult = await migrateVisualStrategies(userId)
    migrated.visualStrategies = visualResult.count
    if (visualResult.error) errors.push(visualResult.error)

    // Migrate code strategies
    const codeResult = await migrateCodeStrategies(userId)
    migrated.codeStrategies = codeResult.count
    if (codeResult.error) errors.push(codeResult.error)

    // Migrate alerts
    const alertsResult = await migrateAlerts(userId)
    migrated.alerts = alertsResult.count
    if (alertsResult.error) errors.push(alertsResult.error)

    // Migrate paper trading sessions
    const sessionsResult = await migratePaperTradingSessions(userId)
    migrated.paperTradingSessions = sessionsResult.count
    if (sessionsResult.error) errors.push(sessionsResult.error)

    // Mark migration as completed even if there were some errors
    // (to prevent endless retry loops)
    markMigrationCompleted(userId)

    return {
      success: errors.length === 0,
      migrated,
      errors
    }
  } catch (error) {
    console.error('Migration failed:', error)
    return {
      success: false,
      migrated,
      errors: [...errors, error.message]
    }
  }
}

/**
 * Migrate visual strategies from localStorage to Supabase
 * @param {string} userId
 * @returns {Promise<{count: number, error: string | null}>}
 */
async function migrateVisualStrategies(userId) {
  try {
    const supabase = await getSupabaseClientAsync()
    if (!supabase) {
      return { count: 0, error: 'Supabase client not available' }
    }

    const strategies = JSON.parse(localStorage.getItem(VISUAL_STORAGE_KEY) || '[]')
    let count = 0

    for (const strategy of strategies) {
      // Skip if already migrated
      if (strategy.supabaseId) continue

      const { data, error } = await supabase
        .from('strategies')
        .insert({
          user_id: userId,
          name: strategy.name,
          description: strategy.description || '',
          strategy_type: 'visual',
          definition: {
            id: strategy.id,
            entryRules: strategy.entryRules,
            exitRules: strategy.exitRules,
            positionSizing: strategy.positionSizing
          },
          is_public: false
        })
        .select()
        .single()

      if (!error && data) {
        // Update localStorage with Supabase ID
        strategy.supabaseId = data.id
        count++
      }
    }

    // Save updated strategies back to localStorage
    localStorage.setItem(VISUAL_STORAGE_KEY, JSON.stringify(strategies))

    return { count, error: null }
  } catch (error) {
    console.error('Failed to migrate visual strategies:', error)
    return { count: 0, error: `Visual strategies: ${error.message}` }
  }
}

/**
 * Migrate code strategies from localStorage to Supabase
 * @param {string} userId
 * @returns {Promise<{count: number, error: string | null}>}
 */
async function migrateCodeStrategies(userId) {
  try {
    const supabase = await getSupabaseClientAsync()
    if (!supabase) {
      return { count: 0, error: 'Supabase client not available' }
    }

    const strategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
    let count = 0

    for (const strategy of strategies) {
      if (strategy.supabaseId) continue

      const { data, error } = await supabase
        .from('strategies')
        .insert({
          user_id: userId,
          name: strategy.name,
          description: strategy.description || '',
          strategy_type: 'code',
          code: strategy.code,
          is_public: false
        })
        .select()
        .single()

      if (!error && data) {
        strategy.supabaseId = data.id
        count++
      }
    }

    localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(strategies))

    return { count, error: null }
  } catch (error) {
    console.error('Failed to migrate code strategies:', error)
    return { count: 0, error: `Code strategies: ${error.message}` }
  }
}

/**
 * Migrate alerts from localStorage to Supabase
 * @param {string} userId
 * @returns {Promise<{count: number, error: string | null}>}
 */
async function migrateAlerts(userId) {
  try {
    const supabase = await getSupabaseClientAsync()
    if (!supabase) {
      return { count: 0, error: 'Supabase client not available' }
    }

    const alerts = JSON.parse(localStorage.getItem(ALERTS_STORAGE_KEY) || '[]')
    let count = 0

    for (const alert of alerts) {
      if (alert.supabaseId) continue

      // Only migrate active alerts
      if (alert.status !== 'active') continue

      const { data, error } = await supabase
        .from('alerts')
        .insert({
          user_id: userId,
          symbol: alert.symbol,
          alert_type: alert.type,
          status: alert.status,
          priority: alert.priority || 'medium',
          params: {
            targetPrice: alert.targetPrice,
            percentChange: alert.percentChange,
            direction: alert.direction,
            indicator: alert.indicator,
            value: alert.value
          },
          notification_channels: alert.channels || ['in_app', 'browser'],
          expires_at: alert.expiresAt || null
        })
        .select()
        .single()

      if (!error && data) {
        alert.supabaseId = data.id
        count++
      }
    }

    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts))

    return { count, error: null }
  } catch (error) {
    console.error('Failed to migrate alerts:', error)
    return { count: 0, error: `Alerts: ${error.message}` }
  }
}

/**
 * Migrate paper trading sessions from localStorage to Supabase
 * @param {string} userId
 * @returns {Promise<{count: number, error: string | null}>}
 */
async function migratePaperTradingSessions(userId) {
  try {
    const supabase = await getSupabaseClientAsync()
    if (!supabase) {
      return { count: 0, error: 'Supabase client not available' }
    }

    const sessionKeys = Object.keys(localStorage).filter(k => k.startsWith('northstar_pt_'))
    let count = 0

    for (const key of sessionKeys) {
      const session = JSON.parse(localStorage.getItem(key))

      if (!session || session.supabaseId) continue

      // Convert Maps to objects for storage
      const portfolio = {
        cash: session.portfolio?.cash || session.initialCapital,
        positions: session.portfolio?.positions instanceof Map
          ? Object.fromEntries(session.portfolio.positions)
          : (session.portfolio?.positions || {}),
        equity: session.portfolio?.equity || session.initialCapital
      }

      const { data, error } = await supabase
        .from('paper_trading_sessions')
        .insert({
          user_id: userId,
          name: session.name,
          symbols: session.symbols || [],
          initial_capital: session.initialCapital,
          status: 'paused', // Always pause migrated sessions
          portfolio: portfolio,
          trades: session.trades || [],
          equity_curve: session.equityCurve || [],
          metrics: session.metrics || {}
        })
        .select()
        .single()

      if (!error && data) {
        session.supabaseId = data.id
        localStorage.setItem(key, JSON.stringify(session))
        count++
      }
    }

    return { count, error: null }
  } catch (error) {
    console.error('Failed to migrate paper trading sessions:', error)
    return { count: 0, error: `Paper trading: ${error.message}` }
  }
}

/**
 * Get migration status for display
 * @param {string} userId
 * @returns {object}
 */
export function getMigrationStatus(userId) {
  const completedAt = localStorage.getItem(`${MIGRATION_KEY_PREFIX}${userId}`)

  return {
    completed: !!completedAt,
    completedAt: completedAt ? new Date(completedAt) : null
  }
}
