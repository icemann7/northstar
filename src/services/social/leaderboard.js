/**
 * Leaderboard Service
 * Rankings, top performers, and trader statistics
 */

import { getSupabaseClientAsync } from '../supabase/client'
import { requireAuthAndSupabaseAsync } from '../../utils/authGuards'

/**
 * Leaderboard time periods
 */
export const TIME_PERIOD = {
  DAY: '1d',
  WEEK: '1w',
  MONTH: '1m',
  QUARTER: '3m',
  YEAR: '1y',
  ALL_TIME: 'all'
}

/**
 * Leaderboard categories
 */
export const LEADERBOARD_CATEGORY = {
  RETURNS: 'returns',
  SHARPE: 'sharpe',
  WIN_RATE: 'win_rate',
  FOLLOWERS: 'followers',
  CONSISTENCY: 'consistency'
}

/**
 * Get leaderboard rankings
 * @param {Object} options Leaderboard options
 * @returns {Promise<Array>} Array of ranked traders
 */
export async function getLeaderboard(options = {}) {
  const {
    category = LEADERBOARD_CATEGORY.RETURNS,
    period = TIME_PERIOD.MONTH,
    limit = 50,
    offset = 0
  } = options

  const supabase = await getSupabaseClientAsync()
  if (!supabase) return []

  // Map category to database column
  const categoryColumn = {
    [LEADERBOARD_CATEGORY.RETURNS]: 'total_return',
    [LEADERBOARD_CATEGORY.SHARPE]: 'sharpe_ratio',
    [LEADERBOARD_CATEGORY.WIN_RATE]: 'win_rate',
    [LEADERBOARD_CATEGORY.FOLLOWERS]: 'total_followers',
    [LEADERBOARD_CATEGORY.CONSISTENCY]: 'consistency_score'
  }[category]

  const { data, error } = await supabase
    .from('trader_stats')
    .select(`
      *,
      user:users(id, username, avatar_url, bio),
      strategies_count:shared_strategies(count)
    `)
    .eq('period', period)
    .order(categoryColumn, { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw error
  return data
}

/**
 * Get trader profile with statistics
 * @param {string} userId User ID
 * @returns {Promise<Object>} Trader profile and stats
 */
export async function getTraderProfile(userId) {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) return null

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select(`
      id,
      username,
      avatar_url,
      bio,
      created_at
    `)
    .eq('id', userId)
    .single()

  if (profileError) throw profileError

  const { data: stats, error: statsError } = await supabase
    .from('trader_stats')
    .select('*')
    .eq('user_id', userId)
    .eq('period', TIME_PERIOD.ALL_TIME)
    .single()

  if (statsError && statsError.code !== 'PGRST116') throw statsError

  const { data: strategies, error: strategiesError } = await supabase
    .from('shared_strategies')
    .select(`
      id,
      name,
      category,
      stats:strategy_stats(
        total_followers,
        avg_rating,
        total_return
      )
    `)
    .eq('user_id', userId)
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })

  if (strategiesError) throw strategiesError

  return {
    ...profile,
    stats: stats || {},
    strategies: strategies || []
  }
}

/**
 * Follow a trader
 * @param {string} traderId Trader user ID
 * @returns {Promise<Object>} Follow relationship
 */
export async function followTrader(traderId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('follow traders')

  if (user.id === traderId) {
    throw new Error('Cannot follow yourself')
  }

  const { data, error } = await supabase
    .from('trader_follows')
    .insert({
      follower_id: user.id,
      trader_id: traderId,
      created_at: new Date().toISOString()
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Unfollow a trader
 * @param {string} traderId Trader user ID
 * @returns {Promise<void>}
 */
export async function unfollowTrader(traderId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('unfollow traders')

  const { error } = await supabase
    .from('trader_follows')
    .delete()
    .eq('follower_id', user.id)
    .eq('trader_id', traderId)

  if (error) throw error
}

/**
 * Check if following a trader
 * @param {string} traderId Trader user ID
 * @returns {Promise<boolean>}
 */
export async function isFollowing(traderId) {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) return false

  const { data: userData } = await supabase.auth.getUser()
  if (!userData?.user) return false

  const { data, error } = await supabase
    .from('trader_follows')
    .select('id')
    .eq('follower_id', userData.user.id)
    .eq('trader_id', traderId)
    .single()

  if (error && error.code !== 'PGRST116') throw error
  return !!data
}

/**
 * Get followed traders
 * @returns {Promise<Array>} Array of followed traders
 */
export async function getFollowedTraders() {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) return []

  const { data: userData } = await supabase.auth.getUser()
  if (!userData?.user) return []

  const { data, error } = await supabase
    .from('trader_follows')
    .select(`
      trader:users(
        id,
        username,
        avatar_url,
        stats:trader_stats(
          total_return,
          sharpe_ratio,
          win_rate
        )
      )
    `)
    .eq('follower_id', userData.user.id)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data.map(f => f.trader)
}

/**
 * Get follower count for a trader
 * @param {string} traderId Trader user ID
 * @returns {Promise<number>} Follower count
 */
export async function getFollowerCount(traderId) {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) return 0

  const { count, error } = await supabase
    .from('trader_follows')
    .select('*', { count: 'exact', head: true })
    .eq('trader_id', traderId)

  if (error) throw error
  return count || 0
}

/**
 * Calculate performance percentile
 * @param {number} value Performance value
 * @param {string} metric Metric type
 * @returns {number} Percentile (0-100)
 */
export function calculatePercentile(value, metric) {
  // These would be fetched from database in production
  const benchmarks = {
    returns: { p25: 5, p50: 12, p75: 25, p90: 45 },
    sharpe: { p25: 0.5, p50: 1.0, p75: 1.8, p90: 2.5 },
    win_rate: { p25: 45, p50: 52, p75: 60, p90: 70 }
  }

  const b = benchmarks[metric]
  if (!b) return 50

  if (value <= b.p25) return Math.round((value / b.p25) * 25)
  if (value <= b.p50) return 25 + Math.round(((value - b.p25) / (b.p50 - b.p25)) * 25)
  if (value <= b.p75) return 50 + Math.round(((value - b.p50) / (b.p75 - b.p50)) * 25)
  if (value <= b.p90) return 75 + Math.round(((value - b.p75) / (b.p90 - b.p75)) * 15)
  return 90 + Math.min(10, Math.round(((value - b.p90) / b.p90) * 10))
}

/**
 * Get performance badge based on metrics
 * @param {Object} stats Trader stats
 * @returns {Object} Badge info
 */
export function getPerformanceBadge(stats) {
  if (!stats) return { level: 'rookie', label: 'Rookie', color: '#6b7280' }

  const returnPercentile = calculatePercentile(stats.total_return || 0, 'returns')
  const sharpePercentile = calculatePercentile(stats.sharpe_ratio || 0, 'sharpe')

  const avgPercentile = (returnPercentile + sharpePercentile) / 2

  if (avgPercentile >= 90) return { level: 'elite', label: 'Elite Trader', color: '#f59e0b' }
  if (avgPercentile >= 75) return { level: 'expert', label: 'Expert', color: '#8b5cf6' }
  if (avgPercentile >= 50) return { level: 'advanced', label: 'Advanced', color: '#3b82f6' }
  if (avgPercentile >= 25) return { level: 'intermediate', label: 'Intermediate', color: '#22c55e' }
  return { level: 'beginner', label: 'Beginner', color: '#6b7280' }
}

export default {
  getLeaderboard,
  getTraderProfile,
  followTrader,
  unfollowTrader,
  isFollowing,
  getFollowedTraders,
  getFollowerCount,
  calculatePercentile,
  getPerformanceBadge,
  TIME_PERIOD,
  LEADERBOARD_CATEGORY
}
