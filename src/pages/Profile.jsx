/**
 * User Profile Page
 *
 * Displays user's strategies, liked strategies, and copied strategies.
 * Uses tabs for navigation between different sections.
 */

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User as _User,
  Code,
  Heart,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Play,
  MoreVertical,
  TrendingUp,
  Clock,
  Share2,
} from 'lucide-react'
import Card from '../components/common/Card'
import NorthstarLogo from '../components/common/NorthstarLogo'
import { useAuth } from '../contexts/AuthContext'
import { useUser } from '../hooks/useUser'
import { useStrategies } from '../contexts/StrategyContext'
import { formatRelativeTime } from '../utils/formatters'
import { getLikedStrategies, getCopiedStrategies } from '../services/social/strategyEngagement'
import { getUserStrategies } from '../services/social/strategySharing'

function Profile() {
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()
  const { displayName, avatarUrl, bio } = useUser()
  const {
    userStrategies,
    loading: strategiesLoading,
    deleteStrategy,
    togglePublic,
  } = useStrategies()
  const [activeTab, setActiveTab] = useState('strategies')
  const [likedStrategies, setLikedStrategies] = useState([])
  const [copiedStrategies, setCopiedStrategies] = useState([])
  const [sharedStrategies, setSharedStrategies] = useState([])
  const [openMenuId, setOpenMenuId] = useState(null)
  // Load liked and copied strategies (from localStorage + Supabase sync)
  useEffect(() => {
    const loadEngagementData = async () => {
      try {
        const userId = user?.id || null

        // These functions handle localStorage + Supabase sync internally
        const [liked, copied, shared] = await Promise.all([
          getLikedStrategies(userId),
          getCopiedStrategies(userId),
          userId ? getUserStrategies(userId, true) : Promise.resolve([]),
        ])

        setLikedStrategies(liked)
        setCopiedStrategies(copied)
        setSharedStrategies(shared)
      } catch {
        // Failed to load profile data - using empty arrays
      }
    }

    loadEngagementData()
  }, [user?.id])

  // Transform shared_strategies data to match local strategy card format
  const transformSharedStrategy = s => ({
    id: `shared-${s.id}`,
    name: s.name,
    description: s.description,
    type: 'code',
    isPublic: s.visibility === 'public',
    isSharedStrategy: true,
    updatedAt: s.updated_at,
    performance: s.backtest_results
      ? {
          totalReturn: (s.backtest_results.totalReturn || 0) / 100,
          winRate: (s.backtest_results.winRate || 0) / 100,
          trades: s.backtest_results.totalTrades || 0,
        }
      : null,
  })

  // Combine local + shared strategies, avoiding duplicates by name
  const sharedTransformed = sharedStrategies.map(transformSharedStrategy)
  const localNames = new Set(userStrategies.map(s => s.name?.toLowerCase()))
  const uniqueShared = sharedTransformed.filter(s => !localNames.has(s.name?.toLowerCase()))
  const allStrategies = [...userStrategies, ...uniqueShared]

  const tabs = [
    { id: 'strategies', label: 'My Strategies', icon: Code, count: allStrategies.length },
    { id: 'liked', label: 'Liked', icon: Heart, count: likedStrategies.length },
    { id: 'copied', label: 'Copied', icon: Copy, count: copiedStrategies.length },
  ]

  const handleDeleteStrategy = async strategyId => {
    if (window.confirm('Are you sure you want to delete this strategy?')) {
      try {
        await deleteStrategy(strategyId)
      } catch {
        // Failed to delete strategy - silently ignore
      }
    }
    setOpenMenuId(null)
  }

  const handleTogglePublic = async strategyId => {
    try {
      await togglePublic(strategyId)
    } catch {
      // Failed to toggle public - silently ignore
    }
    setOpenMenuId(null)
  }

  const handleOpenInBacktest = strategy => {
    navigate('/backtest', { state: { strategy } })
    setOpenMenuId(null)
  }

  const renderStrategyCard = (strategy, showActions = true) => {
    const isMenuOpen = openMenuId === strategy.id

    return (
      <div key={strategy.id} className="profile-strategy-card">
        <div className="strategy-card-header">
          <div className="strategy-info">
            <h3 className="strategy-name">{strategy.name || 'Untitled Strategy'}</h3>
            <div className="strategy-meta">
              <span className="strategy-type">
                {strategy.type === 'code' ? <Code size={12} /> : <TrendingUp size={12} />}
                {strategy.type === 'code' ? 'Code' : 'Visual'}
              </span>
              {strategy.isSharedStrategy && (
                <span className="strategy-shared">
                  <Share2 size={12} /> Shared
                </span>
              )}
              {strategy.isPublic && !strategy.isSharedStrategy && (
                <span className="strategy-public">
                  <Eye size={12} /> Public
                </span>
              )}
              <span className="strategy-date">
                <Clock size={12} />
                {strategy.updatedAt ? formatRelativeTime(new Date(strategy.updatedAt)) : 'Unknown'}
              </span>
            </div>
          </div>

          {showActions && (
            <div className="strategy-actions">
              <button
                className="icon-btn"
                onClick={() => setOpenMenuId(isMenuOpen ? null : strategy.id)}
                aria-label="Strategy options menu"
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
              >
                <MoreVertical size={16} aria-hidden="true" />
              </button>

              {isMenuOpen && (
                <div className="strategy-menu">
                  <button onClick={() => handleOpenInBacktest(strategy)}>
                    <Play size={14} />
                    Open in Backtest
                  </button>
                  <button onClick={() => handleTogglePublic(strategy.id)}>
                    {strategy.isPublic ? <EyeOff size={14} /> : <Eye size={14} />}
                    {strategy.isPublic ? 'Make Private' : 'Make Public'}
                  </button>
                  <button className="danger" onClick={() => handleDeleteStrategy(strategy.id)}>
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {strategy.description && <p className="strategy-description">{strategy.description}</p>}

        {strategy.performance && (
          <div className="strategy-performance">
            <div className="perf-stat">
              <span className="label">Return</span>
              <span
                className={`value ${strategy.performance.totalReturn >= 0 ? 'positive' : 'negative'}`}
              >
                {(strategy.performance.totalReturn * 100).toFixed(1)}%
              </span>
            </div>
            <div className="perf-stat">
              <span className="label">Win Rate</span>
              <span className="value">{(strategy.performance.winRate * 100).toFixed(0)}%</span>
            </div>
            <div className="perf-stat">
              <span className="label">Trades</span>
              <span className="value">{strategy.performance.trades || 0}</span>
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'strategies':
        if (strategiesLoading) {
          return <div className="loading-state">Loading strategies...</div>
        }
        if (allStrategies.length === 0) {
          return (
            <div className="empty-state">
              <Code size={48} />
              <h3>No strategies yet</h3>
              <p>Create your first strategy in the Backtest page or share one to the community</p>
              <button className="btn btn-primary" onClick={() => navigate('/backtest')}>
                Create Strategy
              </button>
            </div>
          )
        }
        return (
          <div className="strategy-grid">
            {allStrategies.map(strategy => renderStrategyCard(strategy))}
          </div>
        )

      case 'liked':
        if (likedStrategies.length === 0) {
          return (
            <div className="empty-state">
              <Heart size={48} />
              <h3>No liked strategies</h3>
              <p>Like strategies from the Social feed to save them here</p>
              <button className="btn btn-primary" onClick={() => navigate('/social')}>
                Explore Strategies
              </button>
            </div>
          )
        }
        return (
          <div className="strategy-grid">
            {likedStrategies.map(strategy => renderStrategyCard(strategy, false))}
          </div>
        )

      case 'copied':
        if (copiedStrategies.length === 0) {
          return (
            <div className="empty-state">
              <Copy size={48} />
              <h3>No copied strategies</h3>
              <p>Copy strategies from others to modify and use them</p>
              <button className="btn btn-primary" onClick={() => navigate('/social')}>
                Explore Strategies
              </button>
            </div>
          )
        }
        return (
          <div className="strategy-grid">
            {copiedStrategies.map(strategy => renderStrategyCard(strategy))}
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="page-container profile-page">
      <div className="page-header">
        <div className="profile-header">
          <div className="profile-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="profile-avatar-img" />
            ) : (
              <NorthstarLogo size={32} variant="white" />
            )}
          </div>
          <div className="profile-info">
            <h1 className="page-title">{displayName}</h1>
            <p className="page-subtitle">
              {isAuthenticated ? bio || 'No bio yet' : 'Sign in to sync your data across devices'}
            </p>
          </div>
        </div>
      </div>

      <Card>
        <div className="profile-tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`profile-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={16} />
              <span>{tab.label}</span>
              {tab.count > 0 && <span className="tab-count">{tab.count}</span>}
            </button>
          ))}
        </div>

        <div className="profile-content">{renderContent()}</div>
      </Card>
    </div>
  )
}

export default Profile
