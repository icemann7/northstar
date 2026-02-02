/**
 * FeedPost Component
 * Displays a user's text post (tweet-like)
 */

import { useState } from 'react'
import { Heart, MessageCircle, Share2, User } from 'lucide-react'
import { formatRelativeTime } from '../../utils/formatters'
import { Link } from 'react-router-dom'

export function FeedPost({ post, onLike }) {
  const [showFullContent, setShowFullContent] = useState(false)

  const { username, avatar, content, symbols, likesCount, repliesCount, isLiked, createdAt } = post

  // Highlight symbols in content
  const highlightSymbols = (text) => {
    const parts = text.split(/(\$[A-Z]{1,5})/g)
    return parts.map((part, i) => {
      if (part.match(/^\$[A-Z]{1,5}$/)) {
        const symbol = part.replace('$', '')
        return (
          <Link
            key={i}
            to={`/asset/${symbol.toLowerCase()}`}
            className="feed-symbol-link"
            onClick={e => e.stopPropagation()}
          >
            {part}
          </Link>
        )
      }
      return part
    })
  }

  const displayContent = content.length > 280 && !showFullContent
    ? content.slice(0, 280) + '...'
    : content

  return (
    <div className="feed-post">
      <div className="feed-post-avatar">
        {avatar ? (
          <img src={avatar} alt={username} />
        ) : (
          <div className="avatar-placeholder">
            <User size={20} />
          </div>
        )}
      </div>

      <div className="feed-post-content">
        <div className="feed-post-header">
          <span className="feed-post-username">{username}</span>
          <span className="feed-post-time">{formatRelativeTime(createdAt)}</span>
        </div>

        <div className="feed-post-text">
          {highlightSymbols(displayContent)}
          {content.length > 280 && !showFullContent && (
            <button
              className="feed-show-more"
              onClick={() => setShowFullContent(true)}
            >
              Show more
            </button>
          )}
        </div>

        <div className="feed-post-actions">
          <button
            className={`feed-action-btn ${isLiked ? 'liked' : ''}`}
            onClick={() => onLike(post.id)}
          >
            <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
            <span>{likesCount}</span>
          </button>

          <button className="feed-action-btn">
            <MessageCircle size={16} />
            <span>{repliesCount}</span>
          </button>

          <button className="feed-action-btn">
            <Share2 size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default FeedPost
