/**
 * Feed Service
 * Aggregates and personalizes content for the "For You" feed
 *
 * Data Sources:
 * - Charts: Real-time from watchlist (live data)
 * - Strategies: From Supabase when configured
 * - Alerts: Generated based on watchlist (suggestions only)
 * - News: From cached news when available
 * - Posts/Polls: From Supabase when configured
 *
 * All sources return empty arrays when data is not available.
 * No mock data is generated.
 */

import { discoverStrategies } from '../social/strategySharing'
import { requireAuthAndSupabaseAsync } from '../../utils/authGuards'
import { createBalancedFeed, FEED_PRESETS } from '../../utils/feedBalancer'

// Storage key for cached news (shared with News page)
const NEWS_CACHE_KEY = 'northstar_news_cache'
const NEWS_CACHE_TTL = 5 * 60 * 1000 // 5 minutes

// Counter for generating unique IDs within the same millisecond
let idCounter = 0

/**
 * Generate a unique ID for feed items
 * Uses crypto.randomUUID if available, otherwise falls back to timestamp + counter + random
 * @param {string} prefix - Prefix for the ID (e.g., 'chart', 'alert')
 * @param {string} identifier - Additional identifier (e.g., symbol)
 * @returns {string} Unique ID
 */
function generateUniqueId(prefix, identifier = '') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${identifier}-${crypto.randomUUID()}`
  }
  // Fallback for older browsers
  idCounter = (idCounter + 1) % 1000000
  return `${prefix}-${identifier}-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Normalize symbol - extract string from object if needed
 * @param {string|Object} symbol - Symbol string or object with symbol property
 * @returns {string} Normalized symbol string
 */
function normalizeSymbol(symbol) {
  if (typeof symbol === 'string') return symbol
  if (symbol && typeof symbol === 'object') {
    return symbol.symbol || symbol.ticker || symbol.id || symbol.name || 'UNKNOWN'
  }
  return 'UNKNOWN'
}

/**
 * Load cached news from localStorage with schema validation
 * @returns {Array} Array of news items or empty array if invalid/expired
 */
function loadCachedNews() {
  try {
    const cached = localStorage.getItem(NEWS_CACHE_KEY)
    if (!cached) return []

    const parsed = JSON.parse(cached)

    // Schema validation: ensure expected structure
    if (!parsed || typeof parsed !== 'object') return []
    if (typeof parsed.timestamp !== 'number') return []
    if (!Array.isArray(parsed.data)) return []

    // Check if cache has expired
    if (Date.now() - parsed.timestamp > NEWS_CACHE_TTL) return []

    return parsed.data
  } catch {
    return []
  }
}

/**
 * Generate a personalized feed based on user's watchlist and activity
 * Supports pagination for infinite scroll
 * @param {Object} options - Feed options
 * @param {number} options.limit - Max items to return per page
 * @param {number} options.offset - Number of items to skip (for pagination)
 * @param {Array} options.watchlistStocks - User's stock watchlist
 * @param {Array} options.watchlistCrypto - User's crypto watchlist
 * @returns {Promise<{items: Array, hasMore: boolean, nextOffset: number}>} Feed result with pagination info
 */
export async function generatePersonalizedFeed(options = {}) {
  const { limit = 20, offset = 0, watchlistStocks = [], watchlistCrypto = [] } = options

  const feed = []
  const engagedSymbols = [...watchlistStocks, ...watchlistCrypto]

  try {
    // 1. Add mini charts for watchlist symbols (real data)
    // Take up to 8 symbols for charts
    const chartSymbols = engagedSymbols.slice(0, 8)
    for (const rawSymbol of chartSymbols) {
      const symbol = normalizeSymbol(rawSymbol)
      const isStock = watchlistStocks.some(s => normalizeSymbol(s) === symbol)
      feed.push({
        id: generateUniqueId('chart', symbol),
        type: 'chart',
        data: {
          symbol,
          assetType: isStock ? 'stock' : 'crypto',
        },
        score: 0.9 + Math.random() * 0.1,
        timestamp: new Date().toISOString(),
      })
    }

    // 2. Fetch trending strategies from Supabase
    try {
      const strategies = await discoverStrategies({ sortBy: 'newest', limit: 8 })
      strategies.forEach(strategy => {
        const stats = strategy.stats || {}
        feed.push({
          id: `strategy-${strategy.id}`,
          type: 'strategy',
          data: {
            id: strategy.id,
            name: strategy.name,
            description: strategy.description,
            author: strategy.user
              ? {
                  username: strategy.user.display_name || strategy.user.username || 'Anonymous',
                  avatar_url: strategy.user.avatar_url,
                }
              : { username: 'Anonymous' },
            performance: strategy.backtest_results
              ? {
                  totalReturn: strategy.backtest_results.totalReturn || 0,
                  winRate: strategy.backtest_results.winRate || 0,
                  sharpeRatio: strategy.backtest_results.sharpeRatio || 0,
                }
              : null,
            likesCount: stats.total_followers || 0,
            copiesCount: stats.total_copies || 0,
            createdAt: strategy.created_at,
          },
          score: 0.85 + Math.random() * 0.1,
          timestamp: strategy.created_at || new Date().toISOString(),
        })
      })
    } catch (error) {
      console.warn('[Feed] Failed to fetch strategies:', error.message)
    }

    // 3. Generate alert suggestions based on watchlist
    // Take up to 8 symbols for alerts
    const alertSymbols = engagedSymbols.slice(0, 8)
    for (const rawSymbol of alertSymbols) {
      const symbol = normalizeSymbol(rawSymbol)
      feed.push({
        id: generateUniqueId('alert', symbol),
        type: 'alert',
        data: {
          symbol,
          presets: ['+5%', '-5%', '+10%', '-10%'],
          reason: 'Based on your watchlist',
        },
        score: 0.7 + Math.random() * 0.1,
        timestamp: new Date().toISOString(),
      })
    }

    // 4. Add cached news (from real API when available)
    // Filter news by watchlist symbols if possible, otherwise take recent news
    let cachedNews = loadCachedNews()

    // If no cached news, try to fetch fresh news
    if (cachedNews.length === 0) {
      try {
        const { fetchNews } = await import('../news')
        const freshNews = await fetchNews({ limit: 40 })
        if (freshNews && freshNews.length > 0) {
          cachedNews = freshNews
        }
      } catch (e) {
        console.warn('[Feed] Could not fetch fresh news:', e.message)
      }
    }

    const watchlistSymbolStrings = engagedSymbols.map(s => normalizeSymbol(s).toUpperCase())

    // Prioritize news mentioning watchlist symbols
    const relevantNews = cachedNews.filter(news =>
      news.tags?.some(tag => watchlistSymbolStrings.includes(tag.toUpperCase()))
    )
    const otherNews = cachedNews.filter(
      news => !news.tags?.some(tag => watchlistSymbolStrings.includes(tag.toUpperCase()))
    )

    // Take up to 8 relevant + 4 other news = 12 total
    const newsToAdd = [...relevantNews.slice(0, 8), ...otherNews.slice(0, 4)]

    newsToAdd.forEach(news => {
      feed.push({
        id: `news-${news.id}`,
        type: 'news',
        data: news,
        score: relevantNews.includes(news) ? 0.85 : 0.7,
        timestamp: news.publishedAt || news.timestamp,
      })
    })
  } catch (error) {
    console.error('[Feed] Error generating feed:', error)
  }

  // Create balanced, interleaved feed using shared utility
  const balancedFeed = createBalancedFeed(feed, limit + offset + 10, {
    ...FEED_PRESETS.forYouFeed,
    debug: false,
  })

  // Apply pagination
  const paginatedItems = balancedFeed.slice(offset, offset + limit)
  const hasMore = balancedFeed.length > offset + limit
  const nextOffset = offset + paginatedItems.length

  return {
    items: paginatedItems,
    hasMore,
    nextOffset,
    totalAvailable: balancedFeed.length,
  }
}

// NOTE: createBalancedFeed is now imported from ../../utils/feedBalancer

/**
 * Like/unlike a post (toggle)
 * @param {string} postId - Post ID
 * @returns {Promise<Object>} { liked: boolean }
 */
export async function togglePostLike(postId) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('like posts')

  // Check if already liked
  const { data: existing } = await supabase
    .from('post_likes')
    .select('id')
    .eq('user_id', user.id)
    .eq('post_id', postId)
    .maybeSingle()

  if (existing) {
    // Unlike: delete the like row, decrement counter
    await supabase.from('post_likes').delete().eq('id', existing.id)
    await supabase.rpc('decrement_post_likes', { p_post_id: postId })
    return { liked: false }
  } else {
    // Like: insert a like row, increment counter
    await supabase.from('post_likes').insert({ user_id: user.id, post_id: postId })
    await supabase.rpc('increment_post_likes', { p_post_id: postId })
    return { liked: true }
  }
}

/**
 * Vote on a poll
 * @param {string} pollId - Poll ID
 * @param {number} optionIndex - Index of the option to vote for (0-based)
 * @returns {Promise<Object>} { voted: boolean, optionIndex: number }
 */
export async function votePoll(pollId, optionIndex) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('vote on polls')

  // Insert vote record (UNIQUE constraint prevents double-voting)
  const { error: voteError } = await supabase
    .from('poll_votes')
    .insert({ user_id: user.id, poll_id: pollId, option_idx: optionIndex })

  if (voteError) throw voteError

  // Atomically increment the vote counter via RPC
  await supabase.rpc('cast_poll_vote', { p_poll_id: pollId, p_option_idx: optionIndex })

  return { voted: true, optionIndex }
}

/**
 * Create a new post
 * @param {string} content - Post content (max 500 chars)
 * @returns {Promise<Object>} Created post shaped for FeedPost component
 */
export async function createPost(content) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('create posts')

  const { data, error } = await supabase
    .from('posts')
    .insert({ user_id: user.id, content: content.trim() })
    .select()
    .single()

  if (error) throw error

  // Return shape expected by FeedPost component + CreatePostModal
  return {
    id: data.id,
    content: data.content,
    username: user.user_metadata?.full_name || user.email?.split('@')[0] || 'You',
    avatar: user.user_metadata?.avatar_url || null,
    likesCount: 0,
    repliesCount: 0,
    isLiked: false,
    createdAt: data.created_at,
  }
}

/**
 * Create a new poll
 * @param {string} question - Poll question (max 200 chars)
 * @param {Array<string>} options - Poll options (2-6 items)
 * @param {number} duration - Poll duration in milliseconds (default: 24 hours)
 * @returns {Promise<Object>} Created poll shaped for FeedPoll component
 */
export async function createPoll(question, options, duration = 86400000) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('create polls')

  const endsAt = new Date(Date.now() + duration).toISOString()
  const initialVotes = options.map(() => 0)

  const { data, error } = await supabase
    .from('polls')
    .insert({
      user_id: user.id,
      question: question.trim(),
      options,
      votes: initialVotes,
      total_votes: 0,
      expires_at: endsAt,
    })
    .select()
    .single()

  if (error) throw error

  // Return shape expected by FeedPoll component
  return {
    id: data.id,
    question: data.question,
    options: data.options,
    votes: data.votes,
    totalVotes: 0,
    userVote: null,
    endsAt: data.expires_at,
    createdAt: data.created_at,
  }
}
