/**
 * Leaderboard Component
 * Displays top performing traders and strategies
 */

import { useState, useEffect } from 'react'
import { Trophy, TrendingUp, Users, Star, Award, Target, BarChart3 } from 'lucide-react'
import {
  getLeaderboard,
  TIME_PERIOD,
  LEADERBOARD_CATEGORY,
  getPerformanceBadge,
} from '../../services/social/leaderboard'

/**
 * Time period options
 */
const PERIOD_OPTIONS = [
  { value: TIME_PERIOD.WEEK, label: '7 Days' },
  { value: TIME_PERIOD.MONTH, label: '30 Days' },
  { value: TIME_PERIOD.QUARTER, label: '90 Days' },
  { value: TIME_PERIOD.YEAR, label: '1 Year' },
  { value: TIME_PERIOD.ALL_TIME, label: 'All Time' },
]

/**
 * Category options
 */
const CATEGORY_OPTIONS = [
  { value: LEADERBOARD_CATEGORY.RETURNS, label: 'Returns', icon: TrendingUp },
  { value: LEADERBOARD_CATEGORY.SHARPE, label: 'Sharpe Ratio', icon: BarChart3 },
  { value: LEADERBOARD_CATEGORY.WIN_RATE, label: 'Win Rate', icon: Target },
  { value: LEADERBOARD_CATEGORY.FOLLOWERS, label: 'Followers', icon: Users },
  { value: LEADERBOARD_CATEGORY.CONSISTENCY, label: 'Consistency', icon: Award },
]

export default function Leaderboard({ onTraderClick, onCopyTrader }) {
  const [period, setPeriod] = useState(TIME_PERIOD.MONTH)
  const [category, setCategory] = useState(LEADERBOARD_CATEGORY.RETURNS)
  const [leaders, setLeaders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadLeaderboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadLeaderboard is defined in component and uses period/category which are deps
  }, [period, category])

  const loadLeaderboard = async () => {
    setLoading(true)
    try {
      const data = await getLeaderboard({ period, category })
      setLeaders(data || [])
    } catch {
      // Failed to load leaderboard data
      setLeaders([])
    } finally {
      setLoading(false)
    }
  }

  const getCategoryValue = trader => {
    switch (category) {
      case LEADERBOARD_CATEGORY.RETURNS:
        return { value: trader.total_return, suffix: '%', prefix: '+' }
      case LEADERBOARD_CATEGORY.SHARPE:
        return { value: trader.sharpe_ratio, suffix: '', prefix: '' }
      case LEADERBOARD_CATEGORY.WIN_RATE:
        return { value: trader.win_rate, suffix: '%', prefix: '' }
      case LEADERBOARD_CATEGORY.FOLLOWERS:
        return { value: trader.total_followers, suffix: '', prefix: '', format: true }
      case LEADERBOARD_CATEGORY.CONSISTENCY:
        return { value: trader.consistency_score, suffix: '', prefix: '' }
      default:
        return { value: 0, suffix: '', prefix: '' }
    }
  }

  return (
    <div className="leaderboard">
      <div className="leaderboard-header">
        <div className="leaderboard-title">
          <Trophy size={20} />
          <span>Top Traders</span>
        </div>

        <div className="leaderboard-filters">
          <select
            value={period}
            onChange={e => setPeriod(e.target.value)}
            className="leaderboard-select"
          >
            {PERIOD_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="leaderboard-categories">
        {CATEGORY_OPTIONS.map(cat => {
          const Icon = cat.icon
          return (
            <button
              key={cat.value}
              className={`category-tab ${category === cat.value ? 'active' : ''}`}
              onClick={() => setCategory(cat.value)}
            >
              <Icon size={14} />
              <span>{cat.label}</span>
            </button>
          )
        })}
      </div>

      {/* Leaderboard Content */}
      <div className="leaderboard-content">
        {loading ? (
          <div className="leaderboard-loading">
            <div className="spinner" />
            <span>Loading rankings...</span>
          </div>
        ) : leaders.length === 0 ? (
          <div className="leaderboard-empty">
            <Trophy size={48} />
            <h3>No rankings available</h3>
            <p>Connect Supabase to see the leaderboard</p>
          </div>
        ) : (
          <div className="leaderboard-list">
            {/* Top 3 Podium */}
            <div className="leaderboard-podium">
              {leaders.slice(0, 3).map((trader, index) => (
                <PodiumCard
                  key={trader.user.id}
                  trader={trader}
                  rank={index + 1}
                  categoryValue={getCategoryValue(trader)}
                  onClick={() => onTraderClick?.(trader)}
                  onCopy={() => onCopyTrader?.(trader)}
                />
              ))}
            </div>

            {/* Rest of rankings */}
            <div className="leaderboard-table">
              {leaders.slice(3).map(trader => (
                <LeaderboardRow
                  key={trader.user.id}
                  trader={trader}
                  categoryValue={getCategoryValue(trader)}
                  onClick={() => onTraderClick?.(trader)}
                  onCopy={() => onCopyTrader?.(trader)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Podium card for top 3
 */
function PodiumCard({ trader, rank, categoryValue, onClick, onCopy }) {
  const badge = getPerformanceBadge(trader)
  const { value, suffix, prefix, format } = categoryValue

  const medalColors = {
    1: '#ffd700',
    2: '#c0c0c0',
    3: '#cd7f32',
  }

  return (
    <div
      className={`podium-card rank-${rank}`}
      onClick={onClick}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="podium-rank" style={{ backgroundColor: medalColors[rank] }}>
        {rank}
      </div>

      <div className="podium-avatar">
        {trader.user.avatar_url ? (
          <img src={trader.user.avatar_url} alt={trader.user.username} />
        ) : (
          <div className="avatar-placeholder">{trader.user.username[0].toUpperCase()}</div>
        )}
        <div className="badge-dot" style={{ backgroundColor: badge.color }} />
      </div>

      <div className="podium-username">@{trader.user.username}</div>

      <div className="podium-value">
        {prefix}
        {format ? formatNumber(value) : value?.toFixed(1)}
        {suffix}
      </div>

      <div className="podium-stats">
        <span>
          <Users size={12} />
          {formatNumber(trader.total_followers)}
        </span>
        <span>
          <Star size={12} />
          {trader.strategies_count}
        </span>
      </div>

      <button
        className="btn btn-sm btn-primary podium-copy-btn"
        onClick={e => {
          e.stopPropagation()
          onCopy?.()
        }}
      >
        Copy
      </button>
    </div>
  )
}

/**
 * Row for remaining traders
 */
function LeaderboardRow({ trader, categoryValue, onClick, onCopy }) {
  const badge = getPerformanceBadge(trader)
  const { value, suffix, prefix, format } = categoryValue

  return (
    <div
      className="leaderboard-row"
      onClick={onClick}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="row-rank">{trader.rank}</div>

      <div className="row-trader">
        <div className="row-avatar">
          {trader.user.avatar_url ? (
            <img src={trader.user.avatar_url} alt={trader.user.username} />
          ) : (
            <div className="avatar-placeholder small">{trader.user.username[0].toUpperCase()}</div>
          )}
        </div>
        <div className="row-info">
          <span className="row-username">@{trader.user.username}</span>
          <span className="row-badge" style={{ color: badge.color }}>
            {badge.label}
          </span>
        </div>
      </div>

      <div className="row-value">
        {prefix}
        {format ? formatNumber(value) : value?.toFixed(1)}
        {suffix}
      </div>

      <div className="row-stats">
        <span>
          <Users size={12} /> {formatNumber(trader.total_followers)}
        </span>
      </div>

      <button
        className="btn btn-sm btn-ghost row-copy-btn"
        onClick={e => {
          e.stopPropagation()
          onCopy?.()
        }}
      >
        Copy
      </button>
    </div>
  )
}

/**
 * Helper function to format numbers
 */
function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
  return num?.toString() || '0'
}
