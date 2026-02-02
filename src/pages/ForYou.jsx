/**
 * For You Page
 * Personalized feed with mixed content types and infinite scroll
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Sparkles,
  RefreshCcw,
  MessageSquare,
  BarChart3,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { useFeed } from '../hooks/useFeed'
import {
  FeedPost,
  FeedPoll,
  FeedNews,
  FeedStrategy,
  FeedAlert,
  FeedChart
} from '../components/Feed'
import CreatePostModal from '../components/Feed/CreatePostModal'
import CreatePollModal from '../components/Feed/CreatePollModal'

export default function ForYou() {
  const {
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
    addToFeed
  } = useFeed()
  const [showCreatePost, setShowCreatePost] = useState(false)
  const [showCreatePoll, setShowCreatePoll] = useState(false)

  // Ref for the sentinel element at the bottom of the feed
  const sentinelRef = useRef(null)

  // Set up IntersectionObserver for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries
        if (entry.isIntersecting && hasMore && !loadingMore && !loading) {
          loadMore()
        }
      },
      {
        root: null,
        rootMargin: '100px', // Load more before reaching the bottom
        threshold: 0
      }
    )

    observer.observe(sentinel)

    return () => {
      observer.disconnect()
    }
  }, [hasMore, loadingMore, loading, loadMore])

  // Render a single feed item based on type
  const renderFeedItem = (item) => {
    switch (item.type) {
      case 'post':
        return <FeedPost key={item.id} post={item.data} onLike={likePost} />

      case 'poll':
        return <FeedPoll key={item.id} poll={item.data} onVote={vote} />

      case 'news':
        return <FeedNews key={item.id} news={item.data} />

      case 'strategy':
        return <FeedStrategy key={item.id} strategy={item.data} />

      case 'alert':
        return <FeedAlert key={item.id} alert={item.data} />

      case 'chart':
        return <FeedChart key={item.id} chart={item.data} />

      default:
        return null
    }
  }

  // Handle new post creation
  const handlePostCreated = (post) => {
    addToFeed({
      id: `post-${post.id}`,
      type: 'post',
      data: post,
      score: 1,
      timestamp: post.createdAt
    })
    setShowCreatePost(false)
  }

  // Handle new poll creation
  const handlePollCreated = (poll) => {
    addToFeed({
      id: `poll-${poll.id}`,
      type: 'poll',
      data: poll,
      score: 1,
      timestamp: poll.createdAt
    })
    setShowCreatePoll(false)
  }

  return (
    <div className="page-container for-you-page">
      <div className="page-header">
        <div className="page-title">
          <Sparkles className="page-icon" />
          <div>
            <h1>For You</h1>
            <p className="page-subtitle">Personalized content based on your interests</p>
          </div>
        </div>

        <div className="page-actions">
          <button
            className="btn btn-secondary"
            onClick={() => setShowCreatePost(true)}
          >
            <MessageSquare size={16} />
            Post
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => setShowCreatePoll(true)}
          >
            <BarChart3 size={16} />
            Poll
          </button>
          <button
            className="btn btn-ghost"
            onClick={refresh}
            disabled={refreshing}
          >
            <RefreshCcw size={16} className={refreshing ? 'spinning' : ''} />
          </button>
        </div>
      </div>

      <div className="for-you-content">
        {loading ? (
          <div className="feed-loading">
            <Loader2 size={32} className="spinning" />
            <p>Loading your personalized feed...</p>
          </div>
        ) : error ? (
          <div className="feed-error">
            <AlertCircle size={32} />
            <p>Failed to load feed</p>
            <button className="btn btn-secondary" onClick={refresh}>
              Try Again
            </button>
          </div>
        ) : feed.length === 0 ? (
          <div className="feed-empty">
            <Sparkles size={48} />
            <h3>Your feed is empty</h3>
            <p>Add some stocks or crypto to your watchlist to see personalized content.</p>
          </div>
        ) : (
          <div className="feed-container">
            {feed.map(renderFeedItem)}

            {/* Sentinel element for infinite scroll */}
            <div ref={sentinelRef} className="feed-sentinel" />

            {/* Loading more indicator */}
            {loadingMore && (
              <div className="feed-loading-more">
                <Loader2 size={24} className="spinning" />
                <span>Loading more...</span>
              </div>
            )}

            {/* End of feed indicator */}
            {!hasMore && feed.length > 0 && (
              <div className="feed-end">
                <p>You've reached the end of your feed</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      {showCreatePost && (
        <CreatePostModal
          onClose={() => setShowCreatePost(false)}
          onSubmit={handlePostCreated}
        />
      )}

      {/* Create Poll Modal */}
      {showCreatePoll && (
        <CreatePollModal
          onClose={() => setShowCreatePoll(false)}
          onSubmit={handlePollCreated}
        />
      )}
    </div>
  )
}
