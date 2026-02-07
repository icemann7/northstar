/**
 * Strategy Sharing Service
 * Handles publishing, discovering, and managing shared trading strategies
 * Returns empty data when Supabase is not configured
 */

import { getSupabaseClientAsync } from '../supabase/client'
import { requireAuthAndSupabaseAsync } from '../../utils/authGuards'

/**
 * Strategy visibility options
 */
export const VISIBILITY = {
  PUBLIC: 'public',
  PRIVATE: 'private',
  FOLLOWERS: 'followers',
}

/**
 * Strategy categories
 */
export const CATEGORIES = {
  TREND_FOLLOWING: 'trend_following',
  MEAN_REVERSION: 'mean_reversion',
  MOMENTUM: 'momentum',
  VALUE: 'value',
  DIVIDEND: 'dividend',
  CRYPTO: 'crypto',
  OPTIONS: 'options',
  QUANTITATIVE: 'quantitative',
  FUNDAMENTAL: 'fundamental',
  TECHNICAL: 'technical',
}

/**
 * Publish a strategy for sharing
 * @param {Object} strategy Strategy data
 * @returns {Promise<Object>} Published strategy
 */
export async function publishStrategy(strategy) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('publish strategies')

  const {
    name,
    description,
    code,
    language = 'javascript',
    category,
    visibility = VISIBILITY.PUBLIC,
    tags = [],
    backtestResults = null,
  } = strategy

  const { data, error } = await supabase
    .from('shared_strategies')
    .insert({
      user_id: user.id,
      name,
      description,
      strategy_code: code,
      language,
      category,
      visibility,
      tags,
      backtest_results: backtestResults,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) throw error

  // Initialize strategy_stats row for the new strategy
  if (data) {
    try {
      await supabase.from('strategy_stats').insert({
        strategy_id: data.id,
        total_followers: 0,
        total_copies: 0,
        avg_rating: 0,
        total_ratings: 0,
        monthly_return: backtestResults?.totalReturn
          ? parseFloat((backtestResults.totalReturn / 12).toFixed(4))
          : 0,
        total_return: backtestResults?.totalReturn || 0,
      })
    } catch (statsError) {
      console.warn('[strategySharing] Failed to initialize strategy_stats:', statsError.message)
    }
  }

  return data
}

/**
 * Update an existing strategy
 * @param {string} strategyId Strategy ID
 * @param {Object} updates Updates to apply
 * @returns {Promise<Object>} Updated strategy
 */
export async function updateStrategy(strategyId, updates) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('update strategies')

  // Only allow updating own strategies
  const { data: existing } = await supabase
    .from('shared_strategies')
    .select('user_id')
    .eq('id', strategyId)
    .single()

  if (existing?.user_id !== user.id) {
    throw new Error('Can only update your own strategies')
  }

  // Whitelist allowed update fields to prevent privilege escalation
  const ALLOWED_FIELDS = [
    'name',
    'description',
    'strategy_code',
    'language',
    'category',
    'visibility',
    'tags',
    'backtest_results',
  ]
  const safeUpdates = {}
  for (const field of ALLOWED_FIELDS) {
    if (field in updates) {
      safeUpdates[field] = updates[field]
    }
  }

  const { data, error } = await supabase
    .from('shared_strategies')
    .update({
      ...safeUpdates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', strategyId)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Delete a strategy
 * @param {string} strategyId Strategy ID
 * @returns {Promise<void>}
 */
export async function deleteStrategy(strategyId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('delete strategies')

  const { error } = await supabase
    .from('shared_strategies')
    .delete()
    .eq('id', strategyId)
    .eq('user_id', user.id)

  if (error) throw error
}

/**
 * Get a single strategy by ID
 * @param {string} strategyId Strategy ID
 * @returns {Promise<Object>} Strategy data
 */
export async function getStrategy(strategyId) {
  const supabase = await getSupabaseClientAsync()

  // Return null if Supabase not configured
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('shared_strategies')
    .select(
      `
      *,
      user:profiles!shared_strategies_profile_fkey(id, username, display_name, avatar_url),
      stats:strategy_stats(
        total_followers,
        total_copies,
        avg_rating,
        total_ratings
      )
    `
    )
    .eq('id', strategyId)
    .single()

  if (error) throw error
  return data
}

/**
 * Discover public strategies with filters
 * @param {Object} filters Filter options
 * @returns {Promise<Array>} Array of strategies
 */
export async function discoverStrategies(filters = {}) {
  const {
    category = null,
    tags = [],
    sortBy = 'popularity', // popularity, rating, newest, returns
    limit = 20,
    offset = 0,
    search = '',
  } = filters

  const supabase = await getSupabaseClientAsync()

  // Return empty array if Supabase not configured
  if (!supabase) {
    return []
  }

  let query = supabase
    .from('shared_strategies')
    .select(
      `
      *,
      user:profiles!shared_strategies_profile_fkey(id, username, display_name, avatar_url),
      stats:strategy_stats(
        total_followers,
        total_copies,
        avg_rating,
        total_ratings,
        monthly_return,
        total_return
      )
    `
    )
    .eq('visibility', VISIBILITY.PUBLIC)
    .eq('is_active', true)

  // Apply category filter
  if (category) {
    query = query.eq('category', category)
  }

  // Apply tag filter
  if (tags.length > 0) {
    query = query.contains('tags', tags)
  }

  // Apply search (sanitize to prevent PostgREST filter injection)
  if (search) {
    // Remove special PostgREST filter characters that could manipulate the query
    const sanitizedSearch = search.replace(/[%,.()[\]]/g, '').trim()
    if (sanitizedSearch) {
      query = query.or(`name.ilike.%${sanitizedSearch}%,description.ilike.%${sanitizedSearch}%`)
    }
  }

  // Apply sorting
  // Note: Supabase PostgREST doesn't support ordering by nested relation fields directly
  // We order by created_at in the query, then sort client-side for other options
  const needsClientSort = ['popularity', 'rating', 'returns'].includes(sortBy)
  query = query.order('created_at', { ascending: false })

  // Apply pagination
  query = query.range(offset, offset + limit - 1)

  const { data, error } = await query

  if (error) throw error

  // Apply client-side sorting for nested relation fields
  if (needsClientSort && data && data.length > 0) {
    data.sort((a, b) => {
      const aStats = a.stats?.[0] || a.stats || {}
      const bStats = b.stats?.[0] || b.stats || {}

      switch (sortBy) {
        case 'popularity':
          return (bStats.total_followers || 0) - (aStats.total_followers || 0)
        case 'rating':
          return (bStats.avg_rating || 0) - (aStats.avg_rating || 0)
        case 'returns':
          return (bStats.total_return || 0) - (aStats.total_return || 0)
        default:
          return 0
      }
    })
  }

  return data
}

/**
 * Get strategies by a specific user
 * @param {string} userId User ID
 * @param {boolean} includePrivate Include private strategies (only for own profile)
 * @returns {Promise<Array>} Array of strategies
 */
export async function getUserStrategies(userId, includePrivate = false) {
  const supabase = await getSupabaseClientAsync()

  // Return empty array if Supabase not configured
  if (!supabase) {
    return []
  }

  // Security: If requesting private strategies, verify the requester owns them
  if (includePrivate) {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData?.user || userData.user.id !== userId) {
      throw new Error('Can only view private strategies for your own account')
    }
  }

  let query = supabase
    .from('shared_strategies')
    .select(
      `
      *,
      stats:strategy_stats(
        total_followers,
        total_copies,
        avg_rating,
        total_ratings
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (!includePrivate) {
    query = query.eq('visibility', VISIBILITY.PUBLIC)
  }

  const { data, error } = await query

  if (error) throw error
  return data
}

/**
 * Fork a strategy (create a copy)
 * @param {string} strategyId Strategy ID to fork
 * @returns {Promise<Object>} Forked strategy
 */
export async function forkStrategy(strategyId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('fork strategies')

  // Get original strategy
  const original = await getStrategy(strategyId)
  if (!original) throw new Error('Strategy not found')

  if (original.visibility !== VISIBILITY.PUBLIC) {
    throw new Error('Can only fork public strategies')
  }

  // Create fork
  const { data, error } = await supabase
    .from('shared_strategies')
    .insert({
      user_id: user.id,
      name: `${original.name} (Fork)`,
      description: `Forked from ${original.user?.username || 'unknown'}'s strategy`,
      strategy_code: original.strategy_code,
      language: original.language,
      category: original.category,
      visibility: VISIBILITY.PRIVATE,
      tags: original.tags,
      forked_from: strategyId,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) throw error

  // Increment fork count on original
  await supabase.rpc('increment_fork_count', { strategy_id: strategyId })

  return data
}

/**
 * Rate a strategy
 * @param {string} strategyId Strategy ID
 * @param {number} rating Rating (1-5)
 * @param {string} review Optional review text
 * @returns {Promise<Object>} Rating data
 */
export async function rateStrategy(strategyId, rating, review = '') {
  const { user, supabase } = await requireAuthAndSupabaseAsync('rate strategies')

  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5')
  }

  const { data, error } = await supabase
    .from('strategy_ratings')
    .upsert(
      {
        strategy_id: strategyId,
        user_id: user.id,
        rating,
        review,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'strategy_id,user_id',
      }
    )
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Get ratings for a strategy
 * @param {string} strategyId Strategy ID
 * @param {number} limit Number of ratings to fetch
 * @returns {Promise<Array>} Array of ratings
 */
export async function getStrategyRatings(strategyId, limit = 10) {
  const supabase = await getSupabaseClientAsync()

  // Return empty array if Supabase not configured
  if (!supabase) {
    return []
  }

  const { data, error } = await supabase
    .from('strategy_ratings')
    .select(
      `
      *,
      user:profiles!strategy_ratings_profile_fkey(id, username, display_name, avatar_url)
    `
    )
    .eq('strategy_id', strategyId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data
}

export default {
  publishStrategy,
  updateStrategy,
  deleteStrategy,
  getStrategy,
  discoverStrategies,
  getUserStrategies,
  forkStrategy,
  rateStrategy,
  getStrategyRatings,
  VISIBILITY,
  CATEGORIES,
}
