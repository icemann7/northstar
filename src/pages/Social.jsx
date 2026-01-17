import { useState } from 'react'
import {
  Users,
  TrendingUp,
  TrendingDown,
  UserPlus,
  UserMinus,
  Trophy,
  Target,
  Shield,
  AlertTriangle,
  Star,
  Eye
} from 'lucide-react'
import Card from '../components/common/Card'
import { formatPercent } from '../utils/formatters'

// Dummy social strategies data
const initialStrategies = [
  {
    id: 1,
    name: 'CryptoKing',
    avatar: '🏆',
    bio: 'Focused on BTC & ETH swing trades. 5 years experience.',
    return30d: 18.5,
    return90d: 127,
    returnAllTime: 342,
    winRate: 73,
    risk: 'Low',
    followers: 1240,
    trades: 156,
    isFollowing: true
  },
  {
    id: 2,
    name: 'ValueHunter',
    avatar: '📈',
    bio: 'Value investing in undervalued tech stocks. Long-term holds.',
    return30d: 8.2,
    return90d: 45,
    returnAllTime: 89,
    winRate: 68,
    risk: 'Medium',
    followers: 892,
    trades: 42,
    isFollowing: true
  },
  {
    id: 3,
    name: 'MomentumTrader',
    avatar: '⚡',
    bio: 'High-frequency momentum strategies. Not for the faint-hearted.',
    return30d: -5.2,
    return90d: 67,
    returnAllTime: 156,
    winRate: 52,
    risk: 'High',
    followers: 567,
    trades: 1243,
    isFollowing: false
  },
  {
    id: 4,
    name: 'DividendQueen',
    avatar: '👑',
    bio: 'Building wealth through dividend stocks. Slow and steady.',
    return30d: 2.1,
    return90d: 12,
    returnAllTime: 45,
    winRate: 81,
    risk: 'Low',
    followers: 2341,
    trades: 28,
    isFollowing: false
  },
  {
    id: 5,
    name: 'AltcoinAlpha',
    avatar: '🚀',
    bio: 'Finding gems in the altcoin space. High risk, high reward.',
    return30d: 42.3,
    return90d: -23,
    returnAllTime: 234,
    winRate: 45,
    risk: 'High',
    followers: 432,
    trades: 89,
    isFollowing: false
  },
  {
    id: 6,
    name: 'IndexInvestor',
    avatar: '📊',
    bio: 'Passive index investing with tactical adjustments.',
    return30d: 3.5,
    return90d: 18,
    returnAllTime: 67,
    winRate: 72,
    risk: 'Low',
    followers: 1876,
    trades: 15,
    isFollowing: true
  },
]

const getRiskBadge = (risk) => {
  const colors = {
    Low: 'success',
    Medium: 'warning',
    High: 'danger'
  }
  return colors[risk] || 'info'
}

const getRiskIcon = (risk) => {
  switch (risk) {
    case 'Low': return Shield
    case 'Medium': return Target
    case 'High': return AlertTriangle
    default: return Shield
  }
}

function Social() {
  const [strategies, setStrategies] = useState(initialStrategies)
  const [view, setView] = useState('all') // 'all' or 'following'

  const toggleFollow = (id) => {
    setStrategies(strategies.map(s =>
      s.id === id ? { ...s, isFollowing: !s.isFollowing, followers: s.isFollowing ? s.followers - 1 : s.followers + 1 } : s
    ))
  }

  const following = strategies.filter(s => s.isFollowing)
  const displayStrategies = view === 'following' ? following : strategies

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Social Strategies</h1>
        <p className="page-subtitle">Discover and follow successful traders</p>
      </div>

      {/* Following Summary */}
      {following.length > 0 && (
        <Card className="following-summary">
          <Card.Header
            title={`Following (${following.length})`}
            icon={Users}
            actions={
              <button
                className={`btn btn-sm ${view === 'following' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setView(view === 'following' ? 'all' : 'following')}
              >
                <Eye size={14} />
                {view === 'following' ? 'Show All' : 'Show Following'}
              </button>
            }
          />
          <Card.Body>
            <div className="following-avatars">
              {following.map(s => (
                <div key={s.id} className="following-avatar" title={s.name}>
                  <span className="avatar-emoji">{s.avatar}</span>
                  <span className="avatar-name">{s.name}</span>
                  <span className={`avatar-return ${s.return30d >= 0 ? 'positive' : 'negative'}`}>
                    {s.return30d >= 0 ? '+' : ''}{s.return30d}%
                  </span>
                </div>
              ))}
            </div>
          </Card.Body>
        </Card>
      )}

      {/* Strategy Cards */}
      <div className="strategies-header">
        <h2 className="section-title">
          {view === 'following' ? 'Traders You Follow' : 'Discover Strategies'}
        </h2>
        <span className="strategy-count">{displayStrategies.length} traders</span>
      </div>

      <div className="strategies-grid">
        {displayStrategies.map(strategy => {
          const RiskIcon = getRiskIcon(strategy.risk)
          const isPositive30d = strategy.return30d >= 0
          const isPositive90d = strategy.return90d >= 0

          return (
            <Card key={strategy.id} className="strategy-card">
              <div className="strategy-header">
                <div className="strategy-avatar">{strategy.avatar}</div>
                <div className="strategy-info">
                  <h3 className="strategy-name">{strategy.name}</h3>
                  <div className="strategy-meta">
                    <span className="strategy-followers">
                      <Users size={12} />
                      {strategy.followers.toLocaleString()} followers
                    </span>
                    <span className={`badge ${getRiskBadge(strategy.risk)}`}>
                      <RiskIcon size={10} />
                      {strategy.risk} Risk
                    </span>
                  </div>
                </div>
                <button
                  className={`btn ${strategy.isFollowing ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => toggleFollow(strategy.id)}
                >
                  {strategy.isFollowing ? (
                    <>
                      <UserMinus size={14} />
                      Unfollow
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} />
                      Follow
                    </>
                  )}
                </button>
              </div>

              <p className="strategy-bio">{strategy.bio}</p>

              <div className="strategy-stats">
                <div className="strategy-stat">
                  <span className="strategy-stat-label">30d Return</span>
                  <span className={`strategy-stat-value ${isPositive30d ? 'text-success' : 'text-danger'}`}>
                    {isPositive30d ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    {isPositive30d ? '+' : ''}{strategy.return30d}%
                  </span>
                </div>
                <div className="strategy-stat">
                  <span className="strategy-stat-label">90d Return</span>
                  <span className={`strategy-stat-value ${isPositive90d ? 'text-success' : 'text-danger'}`}>
                    {isPositive90d ? '+' : ''}{strategy.return90d}%
                  </span>
                </div>
                <div className="strategy-stat">
                  <span className="strategy-stat-label">Win Rate</span>
                  <span className="strategy-stat-value">{strategy.winRate}%</span>
                </div>
                <div className="strategy-stat">
                  <span className="strategy-stat-label">Trades</span>
                  <span className="strategy-stat-value">{strategy.trades}</span>
                </div>
              </div>

              {strategy.isFollowing && (
                <div className="strategy-following-badge">
                  <Star size={12} fill="var(--accent-warning)" color="var(--accent-warning)" />
                  Following
                </div>
              )}
            </Card>
          )
        })}
      </div>

      {displayStrategies.length === 0 && (
        <div className="empty-state">
          <Users size={64} />
          <h3 className="empty-state-title">Not following anyone yet</h3>
          <p className="empty-state-text">
            Browse strategies and click "Follow" to start tracking traders
          </p>
          <button className="btn btn-primary" onClick={() => setView('all')}>
            Discover Strategies
          </button>
        </div>
      )}
    </div>
  )
}

export default Social
