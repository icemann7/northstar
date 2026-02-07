/**
 * FeedStrategy Component
 * Displays a strategy recommendation card
 */

import { TrendingUp, Copy, Heart, User, ChevronRight } from 'lucide-react'
import { formatRelativeTime } from '../../utils/formatters'
import { Link } from 'react-router-dom'

export function FeedStrategy({ strategy }) {
  const {
    id,
    name,
    description,
    author,
    performance,
    likesCount = 0,
    copiesCount = 0,
    createdAt,
  } = strategy

  // Format performance metrics
  const formatMetric = (value, suffix = '%') => {
    if (value === null || value === undefined) return '-'
    const num = typeof value === 'number' ? value : parseFloat(value)
    return isNaN(num) ? '-' : `${num >= 0 ? '+' : ''}${num.toFixed(1)}${suffix}`
  }

  return (
    <div className="feed-strategy">
      <div className="feed-strategy-header">
        <div className="feed-strategy-badge">
          <TrendingUp size={14} />
          <span>Trending Strategy</span>
        </div>
        <span className="feed-strategy-time">{formatRelativeTime(createdAt)}</span>
      </div>

      <div className="feed-strategy-main">
        <h4 className="feed-strategy-name">{name}</h4>
        <p className="feed-strategy-description">
          {description?.slice(0, 120)}
          {description?.length > 120 ? '...' : ''}
        </p>

        {performance && (
          <div className="feed-strategy-metrics">
            <div className="feed-strategy-metric">
              <span className="metric-label">Return</span>
              <span
                className={`metric-value ${performance.totalReturn >= 0 ? 'positive' : 'negative'}`}
              >
                {formatMetric(performance.totalReturn)}
              </span>
            </div>
            <div className="feed-strategy-metric">
              <span className="metric-label">Win Rate</span>
              <span className="metric-value">{formatMetric(performance.winRate)}</span>
            </div>
            <div className="feed-strategy-metric">
              <span className="metric-label">Sharpe</span>
              <span className="metric-value">{performance.sharpeRatio?.toFixed(2) || '-'}</span>
            </div>
          </div>
        )}
      </div>

      <div className="feed-strategy-footer">
        <div className="feed-strategy-author">
          <div className="avatar-placeholder small">
            <User size={12} />
          </div>
          <span>{author?.display_name || author?.username || 'Anonymous'}</span>
        </div>

        <div className="feed-strategy-stats">
          <span className="feed-stat">
            <Heart size={12} />
            {likesCount}
          </span>
          <span className="feed-stat">
            <Copy size={12} />
            {copiesCount}
          </span>
        </div>

        <Link to={`/social?strategy=${id}`} className="feed-strategy-view">
          View
          <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  )
}

export default FeedStrategy
