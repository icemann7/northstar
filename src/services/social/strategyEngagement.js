/**
 * Strategy Engagement Service
 *
 * Handles user engagement with strategies (likes, copies, follows)
 * Syncs between localStorage (offline) and Supabase (cloud).
 */

import { getSupabaseClientAsync, isSupabaseConfigured } from '../supabase/client'

const LIKES_STORAGE_KEY = 'northstar_liked_strategies'
const COPIES_STORAGE_KEY = 'northstar_copied_strategies'

// =============================================
// LIKES
// =============================================

/**
 * Like a strategy
 * Saves to localStorage immediately, syncs to Supabase if authenticated
 * @param {string | null} userId
 * @param {object} strategy - Strategy object (id, name, author, etc.)
 * @returns {Promise<boolean>}
 */
export async function likeStrategy(userId, strategy) {
  if (!strategy?.id) return false

  // Save to localStorage immediately
  const likes = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '[]')
  const existingIndex = likes.findIndex(s => s.id === strategy.id)

  if (existingIndex === -1) {
    likes.push({
      id: strategy.id,
      supabaseId: strategy.supabaseId,
      name: strategy.name,
      author: strategy.author,
      likedAt: new Date().toISOString()
    })
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(likes))
  }

  // Sync to Supabase if authenticated
  if (isSupabaseConfigured() && userId && strategy.supabaseId) {
    try {
      const supabase = await getSupabaseClientAsync()
      await supabase
        .from('user_strategy_likes')
        .upsert({
          user_id: userId,
          strategy_id: strategy.supabaseId,
          created_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,strategy_id'
        })
    } catch (error) {
      console.warn('Failed to sync like to Supabase:', error)
      // Continue with localStorage - don't fail
    }
  }

  return true
}

/**
 * Unlike a strategy
 * @param {string | null} userId
 * @param {string} strategyId
 * @returns {Promise<boolean>}
 */
export async function unlikeStrategy(userId, strategyId) {
  if (!strategyId) return false

  // Remove from localStorage
  const likes = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '[]')
  const strategy = likes.find(s => s.id === strategyId || s.supabaseId === strategyId)
  const filtered = likes.filter(s => s.id !== strategyId && s.supabaseId !== strategyId)
  localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(filtered))

  // Remove from Supabase
  if (isSupabaseConfigured() && userId && strategy?.supabaseId) {
    try {
      const supabase = await getSupabaseClientAsync()
      await supabase
        .from('user_strategy_likes')
        .delete()
        .eq('user_id', userId)
        .eq('strategy_id', strategy.supabaseId)
    } catch (error) {
      console.warn('Failed to remove like from Supabase:', error)
    }
  }

  return true
}

/**
 * Check if a strategy is liked
 * @param {string} strategyId
 * @returns {boolean}
 */
export function isStrategyLiked(strategyId) {
  if (!strategyId) return false

  const likes = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '[]')
  return likes.some(s => s.id === strategyId || s.supabaseId === strategyId)
}

/**
 * Get all liked strategies
 * @param {string | null} userId - If provided, syncs from Supabase first
 * @returns {Promise<object[]>}
 */
export async function getLikedStrategies(userId) {
  // Load from localStorage
  let localLikes = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '[]')

  // Sync from Supabase if authenticated
  if (isSupabaseConfigured() && userId) {
    try {
      const supabase = await getSupabaseClientAsync()
      const { data, error } = await supabase
        .from('user_strategy_likes')
        .select(`
          strategy_id,
          created_at,
          strategies:strategy_id (
            id,
            name,
            description,
            user_id,
            is_public,
            profiles:user_id (display_name, avatar_url)
          )
        `)
        .eq('user_id', userId)

      if (!error && data) {
        // Merge cloud likes with local likes
        const cloudLikes = data.map(like => ({
          id: like.strategy_id,
          supabaseId: like.strategy_id,
          name: like.strategies?.name || 'Unknown Strategy',
          author: like.strategies?.profiles ? {
            name: like.strategies.profiles.display_name,
            avatar: like.strategies.profiles.avatar_url
          } : null,
          likedAt: like.created_at
        }))

        // Combine: cloud takes precedence
        const cloudIds = new Set(cloudLikes.map(l => l.supabaseId))
        const localOnly = localLikes.filter(l => !l.supabaseId || !cloudIds.has(l.supabaseId))
        localLikes = [...cloudLikes, ...localOnly]

        // Update localStorage with merged data
        localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(localLikes))
      }
    } catch (error) {
      console.warn('Failed to fetch likes from Supabase:', error)
    }
  }

  return localLikes
}

// =============================================
// COPIES
// =============================================

/**
 * Record a strategy copy
 * @param {string | null} userId
 * @param {object} originalStrategy - Original strategy being copied
 * @param {object} copiedStrategy - The new copy created
 * @returns {Promise<boolean>}
 */
export async function recordStrategyCopy(userId, originalStrategy, copiedStrategy) {
  if (!originalStrategy?.id || !copiedStrategy?.id) return false

  // Save to localStorage
  const copies = JSON.parse(localStorage.getItem(COPIES_STORAGE_KEY) || '[]')
  copies.push({
    originalId: originalStrategy.id,
    originalSupabaseId: originalStrategy.supabaseId,
    copiedId: copiedStrategy.id,
    copiedSupabaseId: copiedStrategy.supabaseId,
    name: originalStrategy.name,
    author: originalStrategy.author,
    copiedAt: new Date().toISOString()
  })
  localStorage.setItem(COPIES_STORAGE_KEY, JSON.stringify(copies))

  // Sync to Supabase if authenticated
  if (isSupabaseConfigured() && userId && originalStrategy.supabaseId) {
    try {
      const supabase = await getSupabaseClientAsync()
      await supabase
        .from('user_strategy_copies')
        .insert({
          user_id: userId,
          original_strategy_id: originalStrategy.supabaseId,
          copied_strategy_id: copiedStrategy.supabaseId,
          created_at: new Date().toISOString()
        })
    } catch (error) {
      console.warn('Failed to sync copy to Supabase:', error)
    }
  }

  return true
}

/**
 * Get all copied strategies
 * @param {string | null} userId
 * @returns {Promise<object[]>}
 */
export async function getCopiedStrategies(userId) {
  // Load from localStorage
  let localCopies = JSON.parse(localStorage.getItem(COPIES_STORAGE_KEY) || '[]')

  // Sync from Supabase if authenticated
  if (isSupabaseConfigured() && userId) {
    try {
      const supabase = await getSupabaseClientAsync()
      const { data, error } = await supabase
        .from('user_strategy_copies')
        .select(`
          original_strategy_id,
          copied_strategy_id,
          created_at,
          original:original_strategy_id (
            id,
            name,
            user_id,
            profiles:user_id (display_name, avatar_url)
          )
        `)
        .eq('user_id', userId)

      if (!error && data) {
        const cloudCopies = data.map(copy => ({
          originalId: copy.original_strategy_id,
          originalSupabaseId: copy.original_strategy_id,
          copiedId: copy.copied_strategy_id,
          copiedSupabaseId: copy.copied_strategy_id,
          name: copy.original?.name || 'Unknown Strategy',
          author: copy.original?.profiles ? {
            name: copy.original.profiles.display_name,
            avatar: copy.original.profiles.avatar_url
          } : null,
          copiedAt: copy.created_at
        }))

        // Combine: cloud takes precedence
        const cloudIds = new Set(cloudCopies.map(c => c.originalSupabaseId))
        const localOnly = localCopies.filter(c => !c.originalSupabaseId || !cloudIds.has(c.originalSupabaseId))
        localCopies = [...cloudCopies, ...localOnly]

        localStorage.setItem(COPIES_STORAGE_KEY, JSON.stringify(localCopies))
      }
    } catch (error) {
      console.warn('Failed to fetch copies from Supabase:', error)
    }
  }

  return localCopies
}

/**
 * Check if a strategy has been copied
 * @param {string} strategyId
 * @returns {boolean}
 */
export function isStrategyCopied(strategyId) {
  if (!strategyId) return false

  const copies = JSON.parse(localStorage.getItem(COPIES_STORAGE_KEY) || '[]')
  return copies.some(c =>
    c.originalId === strategyId ||
    c.originalSupabaseId === strategyId
  )
}

// =============================================
// SYNC
// =============================================

/**
 * Sync all engagement data from Supabase
 * Call this on login to ensure local data is up to date
 * @param {string} userId
 */
export async function syncEngagementData(userId) {
  if (!isSupabaseConfigured() || !userId) return

  await Promise.all([
    getLikedStrategies(userId),
    getCopiedStrategies(userId)
  ])
}

/**
 * Clear local engagement data
 * Call this on logout
 */
export function clearEngagementData() {
  localStorage.removeItem(LIKES_STORAGE_KEY)
  localStorage.removeItem(COPIES_STORAGE_KEY)
}
