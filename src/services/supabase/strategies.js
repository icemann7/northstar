/**
 * Strategy Service
 *
 * Handles CRUD operations for trading strategies in Supabase.
 * Supports both visual (rule-based) and code-based strategies.
 */

import { getSupabaseClientAsync, isSupabaseConfigured } from './client'

/**
 * Sanitize search query to prevent SQL injection
 * Removes SQL wildcards and special characters
 * @param {string} query - Raw search query
 * @returns {string | null} Sanitized query or null if empty
 */
function sanitizeSearchQuery(query) {
  if (!query || typeof query !== 'string') return null

  // Remove SQL wildcards and special characters that could be used for injection
  // Allow only alphanumeric, spaces, and basic punctuation
  const sanitized = query
    .replace(/[%_'";\\]/g, '') // Remove SQL special chars
    .replace(/[<>]/g, '') // Remove potential XSS chars
    .trim()
    .slice(0, 100) // Limit length to prevent abuse

  return sanitized.length > 0 ? sanitized : null
}

/**
 * Save a strategy to Supabase (create or update)
 * @param {string} userId
 * @param {object} strategy
 * @returns {Promise<object | null>}
 */
export async function saveStrategy(userId, strategy) {
  if (!isSupabaseConfigured() || !userId) return null

  const strategyData = {
    user_id: userId,
    name: strategy.name,
    description: strategy.description || '',
    strategy_type: strategy.type === 'code' ? 'code' : 'visual',
    definition:
      strategy.type !== 'code'
        ? {
            id: strategy.id,
            entryRules: strategy.entryRules,
            exitRules: strategy.exitRules,
            positionSizing: strategy.positionSizing,
          }
        : null,
    code: strategy.type === 'code' ? strategy.code : null,
    is_public: strategy.isPublic || false,
  }

  try {
    const supabase = await getSupabaseClientAsync()
    if (strategy.supabaseId) {
      // Update existing
      const { data, error } = await supabase
        .from('strategies')
        .update(strategyData)
        .eq('id', strategy.supabaseId)
        .eq('user_id', userId)
        .select()
        .single()

      if (error) throw error
      return data
    } else {
      // Create new
      const { data, error } = await supabase
        .from('strategies')
        .insert(strategyData)
        .select()
        .single()

      if (error) throw error
      return data
    }
  } catch (error) {
    console.error('Failed to save strategy:', error)
    throw error
  }
}

/**
 * Get all strategies for a user
 * @param {string} userId
 * @param {object} options - Query options
 * @param {number} options.limit - Max strategies to return (default 50)
 * @param {number} options.offset - Offset for pagination (default 0)
 * @returns {Promise<object[]>}
 */
export async function getUserStrategies(userId, options = {}) {
  if (!isSupabaseConfigured() || !userId) return []

  const { limit = 50, offset = 0 } = options

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('strategies')
      .select(
        'id, user_id, name, description, strategy_type, definition, code, is_public, copy_count, like_count, created_at, updated_at'
      )
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) throw error
    return data || []
  } catch (error) {
    // Silently return empty array for expected errors (auth required, table not found)
    // Only log unexpected errors
    if (error?.code !== '42P01' && error?.code !== 'PGRST301') {
      console.warn('Failed to fetch user strategies:', error?.message || error)
    }
    return []
  }
}

/**
 * Get public strategies for browsing
 * @param {object} options
 * @returns {Promise<object[]>}
 */
export async function getPublicStrategies(options = {}) {
  if (!isSupabaseConfigured()) return []

  const {
    limit = 20,
    offset = 0,
    sortBy = 'copy_count',
    strategyType = null,
    searchQuery = null,
  } = options

  try {
    const supabase = await getSupabaseClientAsync()
    let query = supabase
      .from('strategies')
      .select(
        `
        id, user_id, name, description, strategy_type, is_public, copy_count, like_count, created_at, updated_at,
        profiles:user_id (id, display_name, avatar_url)
      `
      )
      .eq('is_public', true)
      .is('deleted_at', null)

    if (strategyType) {
      query = query.eq('strategy_type', strategyType)
    }

    if (searchQuery) {
      const sanitized = sanitizeSearchQuery(searchQuery)
      if (sanitized) {
        query = query.or(`name.ilike.%${sanitized}%,description.ilike.%${sanitized}%`)
      }
    }

    query = query.order(sortBy, { ascending: false }).range(offset, offset + limit - 1)

    const { data, error } = await query

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Failed to fetch public strategies:', error)
    return []
  }
}

/**
 * Get a single strategy by ID
 * @param {string} strategyId
 * @returns {Promise<object | null>}
 */
export async function getStrategy(strategyId) {
  if (!isSupabaseConfigured() || !strategyId) return null

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('strategies')
      .select(
        `
        *,
        profiles:user_id (id, display_name, avatar_url)
      `
      )
      .eq('id', strategyId)
      .is('deleted_at', null)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null
      throw error
    }
    return data
  } catch (error) {
    console.error('Failed to fetch strategy:', error)
    return null
  }
}

/**
 * Copy a public strategy to user's account
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<object | null>}
 */
export async function copyStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return null

  try {
    // Fetch the original strategy
    const original = await getStrategy(strategyId)
    if (!original) {
      throw new Error('Strategy not found')
    }

    const supabase = await getSupabaseClientAsync()
    // Create a copy
    const { data: copy, error: copyError } = await supabase
      .from('strategies')
      .insert({
        user_id: userId,
        name: `${original.name} (Copy)`,
        description: original.description,
        strategy_type: original.strategy_type,
        definition: original.definition,
        code: original.code,
        is_public: false,
      })
      .select()
      .single()

    if (copyError) throw copyError

    // Record the copy for tracking
    await supabase
      .from('strategy_copies')
      .insert({
        original_strategy_id: strategyId,
        copied_strategy_id: copy.id,
        user_id: userId,
      })
      .catch(err => {
        // Non-critical if this fails
        console.warn('Failed to record strategy copy:', err)
      })

    return copy
  } catch (error) {
    console.error('Failed to copy strategy:', error)
    throw error
  }
}

/**
 * Toggle a strategy's public visibility
 * @param {string} userId
 * @param {string} strategyId
 * @param {boolean} isPublic
 * @returns {Promise<object | null>}
 */
export async function toggleStrategyPublic(userId, strategyId, isPublic) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return null

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('strategies')
      .update({
        is_public: isPublic,
        published_at: isPublic ? new Date().toISOString() : null,
      })
      .eq('id', strategyId)
      .eq('user_id', userId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('Failed to toggle strategy visibility:', error)
    throw error
  }
}

/**
 * Soft delete a strategy
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<void>}
 */
export async function deleteStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return

  try {
    const supabase = await getSupabaseClientAsync()
    const { error } = await supabase
      .from('strategies')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', strategyId)
      .eq('user_id', userId)

    if (error) throw error
  } catch (error) {
    console.error('Failed to delete strategy:', error)
    throw error
  }
}

/**
 * Like a strategy
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<boolean>}
 */
export async function likeStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return false

  try {
    const supabase = await getSupabaseClientAsync()
    const { error } = await supabase.from('strategy_likes').insert({
      user_id: userId,
      strategy_id: strategyId,
    })

    if (error) {
      // Already liked (unique constraint violation)
      if (error.code === '23505') return true
      throw error
    }
    return true
  } catch (error) {
    console.error('Failed to like strategy:', error)
    return false
  }
}

/**
 * Unlike a strategy
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<boolean>}
 */
export async function unlikeStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return false

  try {
    const supabase = await getSupabaseClientAsync()
    const { error } = await supabase
      .from('strategy_likes')
      .delete()
      .eq('user_id', userId)
      .eq('strategy_id', strategyId)

    if (error) throw error
    return true
  } catch (error) {
    console.error('Failed to unlike strategy:', error)
    return false
  }
}

/**
 * Check if user has liked a strategy
 * @param {string} userId
 * @param {string} strategyId
 * @returns {Promise<boolean>}
 */
export async function hasLikedStrategy(userId, strategyId) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return false

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('strategy_likes')
      .select('user_id')
      .eq('user_id', userId)
      .eq('strategy_id', strategyId)
      .single()

    if (error && error.code !== 'PGRST116') throw error
    return !!data
  } catch (error) {
    console.error('Failed to check like status:', error)
    return false
  }
}

/**
 * Update strategy performance metrics in Supabase
 * @param {string} userId
 * @param {string} strategyId - Supabase strategy ID
 * @param {object} performance - Performance metrics from backtest
 * @returns {Promise<object | null>}
 */
export async function updateStrategyPerformance(userId, strategyId, performance) {
  if (!isSupabaseConfigured() || !userId || !strategyId) return null

  try {
    const supabase = await getSupabaseClientAsync()

    // Store performance in the definition or a dedicated column
    // We'll update the definition to include performance metrics
    const { data: existing, error: fetchError } = await supabase
      .from('strategies')
      .select('definition')
      .eq('id', strategyId)
      .eq('user_id', userId)
      .single()

    if (fetchError) throw fetchError

    // Merge performance into definition
    const updatedDefinition = {
      ...(existing.definition || {}),
      performance,
    }

    const { data, error } = await supabase
      .from('strategies')
      .update({
        definition: updatedDefinition,
        updated_at: new Date().toISOString(),
      })
      .eq('id', strategyId)
      .eq('user_id', userId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('Failed to update strategy performance:', error)
    throw error
  }
}

/**
 * Convert Supabase strategy to local format
 * @param {object} supabaseStrategy
 * @returns {object}
 */
export function toLocalFormat(supabaseStrategy) {
  if (!supabaseStrategy) return null

  if (supabaseStrategy.strategy_type === 'code') {
    return {
      id: supabaseStrategy.definition?.id || `code_${Date.now()}`,
      supabaseId: supabaseStrategy.id,
      name: supabaseStrategy.name,
      description: supabaseStrategy.description,
      type: 'code',
      code: supabaseStrategy.code,
      isPublic: supabaseStrategy.is_public,
      savedAt: supabaseStrategy.updated_at,
      author: supabaseStrategy.profiles
        ? {
            id: supabaseStrategy.profiles.id,
            name: supabaseStrategy.profiles.display_name,
            avatar: supabaseStrategy.profiles.avatar_url,
          }
        : null,
      stats: {
        copies: supabaseStrategy.copy_count || 0,
        likes: supabaseStrategy.like_count || 0,
      },
    }
  }

  // Visual strategy
  const definition = supabaseStrategy.definition || {}

  return {
    ...definition,
    supabaseId: supabaseStrategy.id,
    name: supabaseStrategy.name,
    description: supabaseStrategy.description,
    isPublic: supabaseStrategy.is_public,
    savedAt: supabaseStrategy.updated_at,
    performance: definition.performance || null,
    author: supabaseStrategy.profiles
      ? {
          id: supabaseStrategy.profiles.id,
          name: supabaseStrategy.profiles.display_name,
          avatar: supabaseStrategy.profiles.avatar_url,
        }
      : null,
    stats: {
      copies: supabaseStrategy.copy_count || 0,
      likes: supabaseStrategy.like_count || 0,
    },
  }
}
