/**
 * useFeed Hook
 * Manages the personalized feed state and actions with infinite scroll support
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { generatePersonalizedFeed, togglePostLike, votePoll } from '../services/feed/feedService'
import { useWatchlist } from '../contexts/WatchlistContext'

export function useFeed(options = {}) {
  const { limit = 20 } = options
  const [feed, setFeed] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const offsetRef = useRef(0)

  // Get watchlist from context
  const { watchlist } = useWatchlist()

  // Load initial feed
  const loadFeed = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true)
        } else {
          setLoading(true)
        }
        setError(null)

        // Reset pagination on refresh
        offsetRef.current = 0

        const result = await generatePersonalizedFeed({
          limit,
          offset: 0,
          watchlistStocks: watchlist.stocks || [],
          watchlistCrypto: watchlist.crypto || [],
        })

        setFeed(result.items)
        setHasMore(result.hasMore)
        offsetRef.current = result.nextOffset
      } catch (err) {
        console.error('[useFeed] Error loading feed:', err)
        setError(err.message)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [limit, watchlist]
  )

  // Load more items (infinite scroll)
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return

    try {
      setLoadingMore(true)

      const result = await generatePersonalizedFeed({
        limit,
        offset: offsetRef.current,
        watchlistStocks: watchlist.stocks || [],
        watchlistCrypto: watchlist.crypto || [],
      })

      // Append new items to existing feed
      setFeed(prev => [...prev, ...result.items])
      setHasMore(result.hasMore)
      offsetRef.current = result.nextOffset
    } catch (err) {
      console.error('[useFeed] Error loading more:', err)
      // Don't set error for loadMore failures - just stop pagination
      setHasMore(false)
    } finally {
      setLoadingMore(false)
    }
  }, [limit, watchlist, loadingMore, hasMore])

  // Initial load
  useEffect(() => {
    loadFeed()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Only load once on mount

  // Refresh function (resets pagination)
  const refresh = useCallback(() => {
    loadFeed(true)
  }, [loadFeed])

  // Like a post
  const likePost = useCallback(async postId => {
    // Optimistically update
    setFeed(prev =>
      prev.map(item => {
        if (item.type === 'post' && item.data.id === postId) {
          const isLiked = item.data.isLiked
          return {
            ...item,
            data: {
              ...item.data,
              isLiked: !isLiked,
              likesCount: item.data.likesCount + (isLiked ? -1 : 1),
            },
          }
        }
        return item
      })
    )

    // Call API
    await togglePostLike(postId, 'current-user')
  }, [])

  // Vote on a poll
  const vote = useCallback(async (pollId, optionIndex) => {
    // Optimistically update
    setFeed(prev =>
      prev.map(item => {
        if (item.type === 'poll' && item.data.id === pollId) {
          const newVotes = [...item.data.votes]
          newVotes[optionIndex] = newVotes[optionIndex] + 1
          return {
            ...item,
            data: {
              ...item.data,
              userVote: optionIndex,
              votes: newVotes,
              totalVotes: item.data.totalVotes + 1,
            },
          }
        }
        return item
      })
    )

    // Call API
    await votePoll(pollId, optionIndex, 'current-user')
  }, [])

  // Add item to feed (for newly created posts/polls)
  const addToFeed = useCallback(item => {
    setFeed(prev => [item, ...prev])
  }, [])

  return {
    feed,
    loading,
    loadingMore,
    error,
    refreshing,
    hasMore,
    refresh,
    loadMore,
    likePost,
    vote,
    addToFeed,
  }
}

export default useFeed
