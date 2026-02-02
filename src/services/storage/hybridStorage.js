/**
 * Hybrid Storage Service
 *
 * Provides unified storage that syncs between localStorage and Supabase.
 * Implements offline-first pattern: always saves to localStorage, syncs to cloud when available.
 */

import { isSupabaseConfigured } from '../supabase/client'
import * as strategiesService from '../supabase/strategies'
import {
  saveCustomStrategy,
  loadCustomStrategies,
  deleteCustomStrategy
} from '../backtest/strategyCompiler'

const VISUAL_STORAGE_KEY = 'northstar_custom_strategies'
const CODE_STORAGE_KEY = 'northstar_code_strategies'

/**
 * Save a visual strategy (localStorage + optional Supabase sync)
 * @param {string | null} userId - User ID for cloud sync (null for local-only)
 * @param {object} strategy - Strategy to save
 * @returns {Promise<object>} Saved strategy with supabaseId if synced
 */
export async function saveVisualStrategy(userId, strategy) {
  // Always save to localStorage first (offline-first)
  saveCustomStrategy(strategy)

  // Sync to Supabase if authenticated and configured
  if (isSupabaseConfigured() && userId) {
    try {
      const saved = await strategiesService.saveStrategy(userId, {
        ...strategy,
        type: 'visual'
      })

      if (saved) {
        // Update local copy with Supabase ID
        strategy.supabaseId = saved.id
        saveCustomStrategy(strategy)
        return { ...strategy, supabaseId: saved.id }
      }
    } catch (error) {
      console.warn('Failed to sync strategy to cloud:', error)
      // Continue with localStorage only - don't throw
    }
  }

  return strategy
}

/**
 * Save a code strategy (localStorage + optional Supabase sync)
 * @param {string | null} userId
 * @param {object} strategy
 * @returns {Promise<object>}
 */
export async function saveCodeStrategy(userId, strategy) {
  // Save to localStorage
  const codeStrategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
  const existingIndex = codeStrategies.findIndex(s => s.id === strategy.id)

  const strategyToSave = {
    ...strategy,
    type: 'code',
    savedAt: new Date().toISOString()
  }

  if (existingIndex >= 0) {
    codeStrategies[existingIndex] = strategyToSave
  } else {
    codeStrategies.push(strategyToSave)
  }

  localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(codeStrategies))

  // Sync to Supabase if authenticated
  if (isSupabaseConfigured() && userId) {
    try {
      const saved = await strategiesService.saveStrategy(userId, strategyToSave)

      if (saved) {
        strategyToSave.supabaseId = saved.id
        // Update localStorage with Supabase ID
        const updatedStrategies = codeStrategies.map(s =>
          s.id === strategy.id ? strategyToSave : s
        )
        localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(updatedStrategies))
        return strategyToSave
      }
    } catch (error) {
      console.warn('Failed to sync code strategy to cloud:', error)
    }
  }

  return strategyToSave
}

/**
 * Load all strategies (merged from localStorage and Supabase)
 * @param {string | null} userId
 * @returns {Promise<{visual: object[], code: object[]}>}
 */
export async function loadStrategies(userId) {
  // Load from localStorage first
  const localVisual = loadCustomStrategies()
  const localCode = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')

  if (!isSupabaseConfigured() || !userId) {
    return { visual: localVisual, code: localCode }
  }

  try {
    // Fetch from Supabase
    const cloudStrategies = await strategiesService.getUserStrategies(userId)

    // Separate by type
    const cloudVisual = cloudStrategies
      .filter(s => s.strategy_type === 'visual')
      .map(strategiesService.toLocalFormat)

    const cloudCode = cloudStrategies
      .filter(s => s.strategy_type === 'code')
      .map(strategiesService.toLocalFormat)

    // Merge: cloud takes precedence for items with supabaseId
    const mergedVisual = mergeStrategies(localVisual, cloudVisual)
    const mergedCode = mergeStrategies(localCode, cloudCode)

    // Update localStorage with merged data
    localStorage.setItem(VISUAL_STORAGE_KEY, JSON.stringify(mergedVisual))
    localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(mergedCode))

    return { visual: mergedVisual, code: mergedCode }
  } catch (error) {
    console.warn('Failed to fetch cloud strategies:', error)
    return { visual: localVisual, code: localCode }
  }
}

/**
 * Delete a strategy (localStorage + Supabase)
 * @param {string | null} userId
 * @param {object} strategy
 * @returns {Promise<void>}
 */
export async function deleteStrategyHybrid(userId, strategy) {
  // Delete from localStorage
  if (strategy.type === 'code') {
    const codeStrategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
    const filtered = codeStrategies.filter(s => s.id !== strategy.id)
    localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(filtered))
  } else {
    deleteCustomStrategy(strategy.id)
  }

  // Delete from Supabase if synced
  if (isSupabaseConfigured() && userId && strategy.supabaseId) {
    try {
      await strategiesService.deleteStrategy(userId, strategy.supabaseId)
    } catch (error) {
      console.warn('Failed to delete strategy from cloud:', error)
    }
  }
}

/**
 * Toggle strategy public visibility
 * @param {string} userId
 * @param {object} strategy
 * @param {boolean} isPublic
 * @returns {Promise<object>}
 */
export async function togglePublic(userId, strategy, isPublic) {
  if (!isSupabaseConfigured() || !userId) {
    throw new Error('Must be logged in to share strategies')
  }

  // If not yet synced, sync first
  if (!strategy.supabaseId) {
    const saved = strategy.type === 'code'
      ? await saveCodeStrategy(userId, strategy)
      : await saveVisualStrategy(userId, strategy)

    if (!saved.supabaseId) {
      throw new Error('Failed to sync strategy to cloud')
    }
    strategy = saved
  }

  // Toggle visibility in Supabase
  const updated = await strategiesService.toggleStrategyPublic(
    userId,
    strategy.supabaseId,
    isPublic
  )

  if (updated) {
    // Update local copy
    strategy.isPublic = isPublic
    if (strategy.type === 'code') {
      await saveCodeStrategy(userId, strategy)
    } else {
      saveCustomStrategy(strategy)
    }
  }

  return { ...strategy, isPublic }
}

/**
 * Get public strategies for browsing
 * @param {object} options
 * @returns {Promise<object[]>}
 */
export async function getPublicStrategies(options = {}) {
  if (!isSupabaseConfigured()) return []

  const strategies = await strategiesService.getPublicStrategies(options)
  return strategies.map(strategiesService.toLocalFormat)
}

/**
 * Copy a public strategy to user's account
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<object>}
 */
export async function copyPublicStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId) {
    throw new Error('Must be logged in to copy strategies')
  }

  const copied = await strategiesService.copyStrategy(userId, strategyId)
  const localFormat = strategiesService.toLocalFormat(copied)

  // Save to localStorage
  if (localFormat.type === 'code') {
    const codeStrategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
    codeStrategies.push(localFormat)
    localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(codeStrategies))
  } else {
    saveCustomStrategy(localFormat)
  }

  return localFormat
}

/**
 * Merge local and cloud strategies
 * Cloud versions take precedence for synced items
 * @param {object[]} local
 * @param {object[]} cloud
 * @returns {object[]}
 */
function mergeStrategies(local, cloud) {
  const cloudById = new Map()

  // Index cloud strategies by supabaseId
  for (const strategy of cloud) {
    if (strategy.supabaseId) {
      cloudById.set(strategy.supabaseId, strategy)
    }
  }

  const result = [...cloud]
  const seenSupabaseIds = new Set(cloud.map(s => s.supabaseId))

  // Add local-only strategies (those without supabaseId or not in cloud)
  for (const localStrategy of local) {
    if (!localStrategy.supabaseId) {
      // Local-only, add to results
      result.push(localStrategy)
    } else if (!seenSupabaseIds.has(localStrategy.supabaseId)) {
      // Has supabaseId but not in cloud results (possibly deleted remotely)
      // Keep local copy but mark as potentially out of sync
      result.push({ ...localStrategy, _syncStatus: 'unknown' })
    }
    // If supabaseId is in cloud, cloud version already in results (takes precedence)
  }

  return result
}

/**
 * Get sync status for strategies
 * @param {object[]} strategies
 * @returns {{synced: number, local: number, total: number}}
 */
export function getSyncStatus(strategies) {
  const synced = strategies.filter(s => s.supabaseId).length
  const local = strategies.length - synced
  return { synced, local, total: strategies.length }
}

/**
 * Save performance metrics for a strategy
 * This caches backtest results with the strategy for display in Profile
 *
 * @param {string | null} userId - User ID for cloud sync
 * @param {string} strategyId - Strategy ID (local or custom_id)
 * @param {object} performance - Performance metrics from backtest
 * @param {number} performance.totalReturn - Total return percentage
 * @param {number} performance.winRate - Win rate percentage
 * @param {number} performance.sharpeRatio - Sharpe ratio
 * @param {number} performance.maxDrawdown - Maximum drawdown percentage
 * @param {number} performance.totalTrades - Total number of trades
 * @param {Array} performance.symbols - Symbols tested
 * @param {object} performance.dateRange - {start, end} date range
 * @returns {Promise<object>} Updated strategy with performance
 */
export async function saveStrategyPerformance(userId, strategyId, performance) {
  // Normalize strategyId (remove 'custom_' prefix if present)
  const normalizedId = strategyId.startsWith('custom_')
    ? strategyId.replace('custom_', '')
    : strategyId

  // Try to find in visual strategies first
  const visualStrategies = JSON.parse(localStorage.getItem(VISUAL_STORAGE_KEY) || '[]')
  const visualIndex = visualStrategies.findIndex(s => s.id === normalizedId)

  if (visualIndex >= 0) {
    // Update visual strategy
    const strategy = visualStrategies[visualIndex]
    strategy.performance = {
      ...performance,
      lastBacktest: new Date().toISOString()
    }
    strategy.updatedAt = new Date().toISOString()

    visualStrategies[visualIndex] = strategy
    localStorage.setItem(VISUAL_STORAGE_KEY, JSON.stringify(visualStrategies))

    // Sync to Supabase if authenticated
    if (isSupabaseConfigured() && userId && strategy.supabaseId) {
      try {
        await strategiesService.updateStrategyPerformance(
          userId,
          strategy.supabaseId,
          strategy.performance
        )
      } catch (error) {
        console.warn('Failed to sync strategy performance to cloud:', error)
      }
    }

    return strategy
  }

  // Try code strategies
  const codeStrategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
  const codeIndex = codeStrategies.findIndex(s => s.id === normalizedId)

  if (codeIndex >= 0) {
    // Update code strategy
    const strategy = codeStrategies[codeIndex]
    strategy.performance = {
      ...performance,
      lastBacktest: new Date().toISOString()
    }
    strategy.updatedAt = new Date().toISOString()

    codeStrategies[codeIndex] = strategy
    localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(codeStrategies))

    // Sync to Supabase if authenticated
    if (isSupabaseConfigured() && userId && strategy.supabaseId) {
      try {
        await strategiesService.updateStrategyPerformance(
          userId,
          strategy.supabaseId,
          strategy.performance
        )
      } catch (error) {
        console.warn('Failed to sync strategy performance to cloud:', error)
      }
    }

    return strategy
  }

  console.warn(`Strategy not found for performance update: ${strategyId}`)
  return null
}

/**
 * Get performance history for a strategy
 * @param {string} strategyId - Strategy ID
 * @returns {object | null} Performance metrics or null if not found
 */
export function getStrategyPerformance(strategyId) {
  const normalizedId = strategyId.startsWith('custom_')
    ? strategyId.replace('custom_', '')
    : strategyId

  // Check visual strategies
  const visualStrategies = JSON.parse(localStorage.getItem(VISUAL_STORAGE_KEY) || '[]')
  const visualStrategy = visualStrategies.find(s => s.id === normalizedId)
  if (visualStrategy?.performance) {
    return visualStrategy.performance
  }

  // Check code strategies
  const codeStrategies = JSON.parse(localStorage.getItem(CODE_STORAGE_KEY) || '[]')
  const codeStrategy = codeStrategies.find(s => s.id === normalizedId)
  if (codeStrategy?.performance) {
    return codeStrategy.performance
  }

  return null
}
