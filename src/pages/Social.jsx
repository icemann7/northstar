import { useState, useEffect } from 'react'
import {
  Users,
  TrendingUp,
  Trophy,
  Star,
  Rocket,
  Bell,
  Copy,
  BarChart3,
  Zap,
  Shield,
  Activity,
  ChevronRight,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { StrategyBrowser, Leaderboard, CopyTradingModal } from '../components/Social'
import { discoverStrategies } from '../services/social/strategySharing'
import { getActiveCopies, getCopyHistory, COPY_MODE } from '../services/social/copyTrading'

function Social() {
  const { isAuthenticated, isConfigured } = useAuth()
  const [notifyEmail, setNotifyEmail] = useState('')
  const [showNotifySuccess, setShowNotifySuccess] = useState(false)
  const [activeTab, setActiveTab] = useState('discover')
  const [selectedStrategy, setSelectedStrategy] = useState(null)
  const [showCopyModal, setShowCopyModal] = useState(false)
  const [strategies, setStrategies] = useState([])
  const [activeCopies, setActiveCopies] = useState([])
  const [copyHistory, setCopyHistory] = useState([])
  const [loading, setLoading] = useState(true)

  // Load strategies on mount
  useEffect(() => {
    loadStrategies()
  }, [])

  // Load copy data when tab changes
  useEffect(() => {
    if (activeTab === 'copying') {
      loadCopyData()
    }
  }, [activeTab])

  const loadStrategies = async () => {
    setLoading(true)
    try {
      const data = await discoverStrategies({ limit: 10 })
      setStrategies(data || [])
    } catch {
      // Failed to load strategies
      setStrategies([])
    } finally {
      setLoading(false)
    }
  }

  const loadCopyData = async () => {
    try {
      const [copies, history] = await Promise.all([getActiveCopies(), getCopyHistory()])
      setActiveCopies(copies || [])
      setCopyHistory(history || [])
    } catch {
      // Failed to load copy data
      setActiveCopies([])
      setCopyHistory([])
    }
  }

  const handleNotifySubmit = e => {
    e.preventDefault()
    if (notifyEmail) {
      setShowNotifySuccess(true)
      setNotifyEmail('')
      setTimeout(() => setShowNotifySuccess(false), 3000)
    }
  }

  const handleCopyStrategy = strategy => {
    setSelectedStrategy(strategy)
    setShowCopyModal(true)
  }

  const handleConfirmCopy = _config => {
    // In production, this would call startCopying(config)
    setShowCopyModal(false)
  }

  // Calculate total P&L from active copies
  const totalPnl = activeCopies.reduce((sum, copy) => sum + (copy.performance?.total_pnl || 0), 0)

  // Preview features for the coming soon page
  const upcomingFeatures = [
    {
      icon: Users,
      title: 'Follow Top Traders',
      description: 'Discover and follow successful traders in our community',
    },
    {
      icon: Copy,
      title: 'Copy Trading',
      description: 'Automatically mirror trades from your favorite strategies',
    },
    {
      icon: BarChart3,
      title: 'Performance Analytics',
      description: 'Track verified returns, win rates, and risk metrics',
    },
    {
      icon: Trophy,
      title: 'Leaderboards',
      description: 'Compete for top spots in paper trading competitions',
    },
    {
      icon: Zap,
      title: 'Strategy Marketplace',
      description: 'Share and monetize your backtested trading strategies',
    },
    {
      icon: Shield,
      title: 'Verified Performance',
      description: 'All strategy returns are verified through our platform',
    },
  ]

  // Show full social trading experience
  const renderFullExperience = () => (
    <div className="page-container social-page-v2">
      <div className="page-header">
        <div className="page-header-content">
          <h1 className="page-title">Social Trading</h1>
          <p className="page-subtitle">
            Discover strategies, follow top traders, and copy their trades
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="social-tabs">
        <button
          className={`social-tab ${activeTab === 'discover' ? 'active' : ''}`}
          onClick={() => setActiveTab('discover')}
        >
          <Zap size={16} />
          Discover
        </button>
        <button
          className={`social-tab ${activeTab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          <Trophy size={16} />
          Leaderboard
        </button>
        <button
          className={`social-tab ${activeTab === 'copying' ? 'active' : ''}`}
          onClick={() => setActiveTab('copying')}
        >
          <Copy size={16} />
          My Copies
        </button>
        <button
          className={`social-tab ${activeTab === 'activity' ? 'active' : ''}`}
          onClick={() => setActiveTab('activity')}
        >
          <Activity size={16} />
          Activity
        </button>
      </div>

      <div className="social-content">
        {/* Discover Tab */}
        {activeTab === 'discover' && (
          <div className="discover-layout">
            <div className="discover-main">
              <div className="section-header">
                <h2>Featured Strategies</h2>
                <button className="btn btn-ghost btn-sm">
                  View All <ChevronRight size={14} />
                </button>
              </div>

              {loading ? (
                <div className="loading-state">
                  <div className="loading-spinner" />
                  <span>Loading strategies...</span>
                </div>
              ) : strategies.length > 0 ? (
                <div className="strategy-grid">
                  {strategies.map(strategy => (
                    <StrategyCardEnhanced
                      key={strategy.id}
                      strategy={strategy}
                      onCopy={() => handleCopyStrategy(strategy)}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <Zap size={48} />
                  <h3>No strategies available</h3>
                  <p>Connect Supabase to discover community strategies</p>
                </div>
              )}

              {/* Also show existing browser if authenticated */}
              {isAuthenticated && isConfigured && (
                <div className="community-strategies">
                  <h3>Community Strategies</h3>
                  <StrategyBrowser onStrategyUse={handleCopyStrategy} />
                </div>
              )}
            </div>

            <div className="discover-sidebar">
              {strategies.length > 0 && (
                <div className="sidebar-section">
                  <h2>Top Performers This Week</h2>
                  <div className="mini-leaderboard">
                    {strategies.slice(0, 3).map((strategy, i) => (
                      <div key={strategy.id} className="mini-leader-row">
                        <span className="mini-rank">{i + 1}</span>
                        <div className="mini-info">
                          <span className="mini-name">{strategy.name}</span>
                          <span className="mini-author">@{strategy.user?.username || '--'}</span>
                        </div>
                        <span className="mini-return positive">
                          +{(strategy.stats?.total_return || 0).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="sidebar-section">
                <h2>Trending Tags</h2>
                <div className="trending-tags">
                  {['momentum', 'value', 'crypto', 'dividend', 'swing'].map(tag => (
                    <button key={tag} className="trending-tag">
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Leaderboard Tab */}
        {activeTab === 'leaderboard' && (
          <Leaderboard
            onTraderClick={_trader => {
              /* View trader handler */
            }}
            onCopyTrader={trader => handleCopyStrategy(trader)}
          />
        )}

        {/* My Copies Tab */}
        {activeTab === 'copying' && (
          <div className="copying-content">
            <div className="section-header">
              <h2>Active Copy Trading</h2>
              <div className="copying-summary">
                <span className="summary-stat">
                  <span className="value">{activeCopies.length}</span> Active Copies
                </span>
                <span className={`summary-stat ${totalPnl >= 0 ? 'positive' : 'negative'}`}>
                  <TrendingUp size={14} />
                  <span className="value">
                    {totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}
                  </span>{' '}
                  Total P&L
                </span>
              </div>
            </div>

            {activeCopies.length > 0 ? (
              <div className="active-copies">
                {activeCopies.map(copy => (
                  <ActiveCopyCard
                    key={copy.id}
                    copy={copy}
                    onPause={() => {
                      /* Pause handler */
                    }}
                    onStop={() => {
                      /* Stop handler */
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state compact">
                <Copy size={32} />
                <p>No active copy trading</p>
              </div>
            )}

            <div className="section-header">
              <h2>Recent Copy Trades</h2>
            </div>

            {copyHistory.length > 0 ? (
              <div className="copy-history">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Symbol</th>
                      <th>Side</th>
                      <th>Qty</th>
                      <th>Price</th>
                      <th>P&L</th>
                      <th>Strategy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {copyHistory.map(trade => (
                      <tr key={trade.id}>
                        <td>
                          {trade.executed_at
                            ? new Date(trade.executed_at).toLocaleDateString()
                            : '--'}
                        </td>
                        <td className="symbol">{trade.symbol || '--'}</td>
                        <td className={trade.side}>{trade.side?.toUpperCase() || '--'}</td>
                        <td>{trade.quantity ?? '--'}</td>
                        <td>{trade.price != null ? `$${trade.price.toFixed(2)}` : '--'}</td>
                        <td className={trade.pnl >= 0 ? 'positive' : 'negative'}>
                          {trade.pnl != null
                            ? `${trade.pnl >= 0 ? '+' : ''}$${trade.pnl.toFixed(2)}`
                            : '--'}
                        </td>
                        <td className="strategy-name">{trade.strategy_name || '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state compact">
                <Activity size={32} />
                <p>No copy trading history</p>
              </div>
            )}
          </div>
        )}

        {/* Activity Tab */}
        {activeTab === 'activity' && (
          <div className="activity-content">
            <h2>Recent Activity</h2>
            <div className="empty-state">
              <Activity size={48} />
              <h3>No activity yet</h3>
              <p>Start copying strategies to see your activity here</p>
            </div>
          </div>
        )}
      </div>

      {/* Copy Trading Modal */}
      {showCopyModal && selectedStrategy && (
        <CopyTradingModal
          strategy={selectedStrategy}
          onClose={() => setShowCopyModal(false)}
          onConfirm={handleConfirmCopy}
          portfolioValue={10000}
        />
      )}
    </div>
  )

  // Show coming soon page for unauthenticated users or when not configured
  const _renderComingSoon = () => (
    <div className="page-container social-page-v2">
      <div className="page-header">
        <h1 className="page-title">Social Strategies</h1>
        <p className="page-subtitle">Discover and follow successful traders</p>
      </div>

      {/* Coming Soon Hero */}
      <div className="coming-soon-hero">
        <div className="coming-soon-hero-content">
          <div className="coming-soon-icon">
            <Rocket size={48} />
          </div>
          <h2 className="coming-soon-hero-title">
            {isConfigured ? 'Sign In to Browse Strategies' : 'Social Trading Coming Soon'}
          </h2>
          <p className="coming-soon-hero-description">
            {isConfigured
              ? 'Create an account or sign in to browse community strategies, share your own, and connect with other traders.'
              : 'We are building a social trading platform where you can discover, follow, and learn from successful traders in our community. Be the first to know when we launch.'}
          </p>

          {!isConfigured && (
            <form className="notify-form" onSubmit={handleNotifySubmit}>
              <div className="notify-input-wrapper">
                <Bell size={18} />
                <input
                  type="email"
                  placeholder="Enter your email for early access"
                  value={notifyEmail}
                  onChange={e => setNotifyEmail(e.target.value)}
                  className="notify-input"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Get Early Access
              </button>
            </form>
          )}

          {showNotifySuccess && (
            <div className="notify-success">
              <Star size={16} />
              You&apos;re on the list! We&apos;ll notify you when we launch.
            </div>
          )}
        </div>
      </div>

      {/* Features Preview */}
      <div className="coming-soon-features-section">
        <h2 className="features-section-title">What&apos;s Coming</h2>
        <div className="features-grid">
          {upcomingFeatures.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div key={index} className="feature-card">
                <div className="feature-icon">
                  <Icon size={24} />
                </div>
                <h4 className="feature-title">{feature.title}</h4>
                <p className="feature-description">{feature.description}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Preview Stats */}
      <div className="coming-soon-stats">
        <div className="preview-stat">
          <span className="preview-stat-value">--</span>
          <span className="preview-stat-label">Early Access Signups</span>
        </div>
        <div className="preview-stat">
          <span className="preview-stat-value">--</span>
          <span className="preview-stat-label">Strategies in Beta</span>
        </div>
        <div className="preview-stat">
          <span className="preview-stat-value">Soon</span>
          <span className="preview-stat-label">Expected Launch</span>
        </div>
      </div>
    </div>
  )

  // Always show full experience now (using real data when available)
  return renderFullExperience()
}

/**
 * Enhanced Strategy Card with more details
 */
function StrategyCardEnhanced({ strategy, onCopy }) {
  const formatNumber = num => {
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
    return num?.toString() || '0'
  }

  return (
    <div className="strategy-card-enhanced">
      <div className="strategy-card-header">
        <div className="strategy-author-info">
          <div className="author-avatar">
            {strategy.user?.avatar_url ? (
              <img src={strategy.user.avatar_url} alt={strategy.user.username} />
            ) : (
              <span>{(strategy.user?.username || 'A')[0].toUpperCase()}</span>
            )}
          </div>
          <div className="author-details">
            <span className="author-name">@{strategy.user?.username || 'anonymous'}</span>
            <span className="strategy-category">{formatCategory(strategy.category)}</span>
          </div>
        </div>
        <div className="strategy-rating">
          <Star size={14} fill="#f59e0b" color="#f59e0b" />
          <span>{strategy.stats?.avg_rating?.toFixed(1) || '--'}</span>
        </div>
      </div>

      <div className="strategy-card-body">
        <h3 className="strategy-name">{strategy.name || '--'}</h3>
        <p className="strategy-description">{strategy.description || '--'}</p>

        <div className="strategy-tags">
          {strategy.tags?.slice(0, 3).map((tag, i) => (
            <span key={i} className="strategy-tag">
              #{tag}
            </span>
          )) || null}
        </div>
      </div>

      <div className="strategy-card-stats">
        <div className="stat-item">
          <span className="stat-label">Return</span>
          <span
            className={`stat-value ${(strategy.stats?.total_return || 0) >= 0 ? 'positive' : 'negative'}`}
          >
            {strategy.stats?.total_return != null
              ? `${strategy.stats.total_return >= 0 ? '+' : ''}${strategy.stats.total_return.toFixed(1)}%`
              : '--'}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Monthly</span>
          <span
            className={`stat-value ${(strategy.stats?.monthly_return || 0) >= 0 ? 'positive' : 'negative'}`}
          >
            {strategy.stats?.monthly_return != null
              ? `${strategy.stats.monthly_return >= 0 ? '+' : ''}${strategy.stats.monthly_return.toFixed(1)}%`
              : '--'}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Followers</span>
          <span className="stat-value">
            {strategy.stats?.total_followers != null
              ? formatNumber(strategy.stats.total_followers)
              : '--'}
          </span>
        </div>
      </div>

      <div className="strategy-card-actions">
        <button className="btn btn-primary" onClick={onCopy}>
          <Copy size={14} />
          Copy Strategy
        </button>
      </div>
    </div>
  )
}

/**
 * Active Copy Card
 */
function ActiveCopyCard({ copy, onPause, onStop }) {
  const pnl = copy.performance?.total_pnl || 0
  const isPositive = pnl >= 0

  return (
    <div className="active-copy-card">
      <div className="copy-card-header">
        <div className="copy-strategy-info">
          <h4>{copy.strategy?.name || '--'}</h4>
          <span className="copy-author">by @{copy.strategy?.user?.username || '--'}</span>
        </div>
        <div className={`copy-status ${copy.status}`}>
          {copy.status === 'active' ? 'Active' : 'Paused'}
        </div>
      </div>

      <div className="copy-card-stats">
        <div className="copy-stat">
          <span className="label">Total P&L</span>
          <span className={`value ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? '+' : ''}${pnl.toFixed(2)}
          </span>
        </div>
        <div className="copy-stat">
          <span className="label">Trades</span>
          <span className="value">{copy.performance?.total_trades ?? '--'}</span>
        </div>
        <div className="copy-stat">
          <span className="label">Win Rate</span>
          <span className="value">{copy.performance?.win_rate?.toFixed(1) ?? '--'}%</span>
        </div>
        <div className="copy-stat">
          <span className="label">Allocation</span>
          <span className="value">
            {copy.mode === COPY_MODE.FIXED_AMOUNT
              ? `$${copy.allocation?.toLocaleString() ?? '--'}`
              : `${copy.allocation ?? '--'}%`}
          </span>
        </div>
      </div>

      <div className="copy-card-actions">
        <button className="btn btn-sm btn-ghost" onClick={onPause}>
          {copy.status === 'active' ? 'Pause' : 'Resume'}
        </button>
        <button className="btn btn-sm btn-danger" onClick={onStop}>
          Stop
        </button>
      </div>
    </div>
  )
}

/**
 * Format category for display
 */
function formatCategory(category) {
  if (!category) return 'General'
  return category
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export default Social
