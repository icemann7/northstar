/**
 * Strategy Card Component
 *
 * Displays a preview of a trading strategy with author info,
 * statistics, and action buttons.
 */

import { useState } from 'react'
import {
  Code,
  Copy,
  Heart,
  Sliders,
  User,
  CheckCircle,
  Loader2
} from 'lucide-react'

export default function StrategyCard({
  strategy,
  onCopy,
  onLike,
  isLiked = false,
  isCopying = false,
  showAuthor = true
}) {
  const [localLiked, setLocalLiked] = useState(isLiked)
  const [likeCount, setLikeCount] = useState(strategy.stats?.likes || 0)

  const isCodeStrategy = strategy.type === 'code'
  const TypeIcon = isCodeStrategy ? Code : Sliders

  const handleLike = async () => {
    if (!onLike) return

    // Optimistic update
    const newLiked = !localLiked
    setLocalLiked(newLiked)
    setLikeCount(prev => newLiked ? prev + 1 : prev - 1)

    try {
      await onLike(strategy, newLiked)
    } catch (error) {
      // Revert on failure
      setLocalLiked(!newLiked)
      setLikeCount(prev => newLiked ? prev - 1 : prev + 1)
    }
  }

  const handleCopy = () => {
    if (onCopy && !isCopying) {
      onCopy(strategy)
    }
  }

  // Get initials from author name
  const getInitials = (name) => {
    if (!name) return '?'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
  }

  return (
    <div className="strategy-card">
      <div className="strategy-card-header">
        <div className="strategy-type-badge">
          <TypeIcon size={12} />
          {isCodeStrategy ? 'Code' : 'Visual'}
        </div>
        <div className="strategy-stats">
          <span className="stat">
            <Copy size={12} />
            {strategy.stats?.copies || 0}
          </span>
          <button
            className={`stat like-btn ${localLiked ? 'liked' : ''}`}
            onClick={handleLike}
            disabled={!onLike}
          >
            <Heart size={12} fill={localLiked ? 'currentColor' : 'none'} />
            {likeCount}
          </button>
        </div>
      </div>

      <div className="strategy-card-body">
        <h3 className="strategy-name">{strategy.name}</h3>
        <p className="strategy-description">
          {strategy.description || 'No description provided'}
        </p>
      </div>

      {showAuthor && strategy.author && (
        <div className="strategy-author">
          {strategy.author.avatar ? (
            <img
              src={strategy.author.avatar}
              alt={strategy.author.name}
              className="author-avatar"
            />
          ) : (
            <div className="author-avatar placeholder">
              {getInitials(strategy.author.name)}
            </div>
          )}
          <span className="author-name">{strategy.author.name || 'Anonymous'}</span>
        </div>
      )}

      <div className="strategy-card-actions">
        <button
          className="btn btn-primary btn-sm"
          onClick={handleCopy}
          disabled={isCopying}
        >
          {isCopying ? (
            <>
              <Loader2 size={14} className="spin" />
              Copying...
            </>
          ) : (
            <>
              <Copy size={14} />
              Use Strategy
            </>
          )}
        </button>
      </div>
    </div>
  )
}
