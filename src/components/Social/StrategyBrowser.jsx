/**
 * Strategy Browser Component
 *
 * Browse and search public trading strategies shared by the community.
 * Allows filtering by type, sorting, and copying strategies.
 */

import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Filter,
  SortDesc,
  Code,
  Sliders,
  Loader2,
  Inbox,
  RefreshCw
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { getPublicStrategies, copyPublicStrategy } from '../../services/storage/hybridStorage'
import { likeStrategy, unlikeStrategy, hasLikedStrategy } from '../../services/supabase/strategies'
import StrategyCard from './StrategyCard'

const SORT_OPTIONS = [
  { value: 'copy_count', label: 'Most Copied' },
  { value: 'like_count', label: 'Most Liked' },
  { value: 'created_at', label: 'Newest' },
  { value: 'updated_at', label: 'Recently Updated' }
]

const TYPE_OPTIONS = [
  { value: null, label: 'All Types' },
  { value: 'visual', label: 'Visual' },
  { value: 'code', label: 'Code' }
]

export default function StrategyBrowser({ onStrategyUse }) {
  const { user, isAuthenticated } = useAuth()

  const [strategies, setStrategies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('copy_count')
  const [typeFilter, setTypeFilter] = useState(null)

  const [copyingId, setCopyingId] = useState(null)
  const [likedStrategies, setLikedStrategies] = useState(new Set())

  const [showFilters, setShowFilters] = useState(false)

  // Load strategies
  const loadStrategies = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const data = await getPublicStrategies({
        sortBy,
        strategyType: typeFilter,
        searchQuery: searchQuery || null,
        limit: 50
      })
      setStrategies(data)

      // Check liked status for each strategy if authenticated
      if (isAuthenticated && user && data.length > 0) {
        const likedSet = new Set()
        await Promise.all(
          data.map(async (strategy) => {
            if (strategy.supabaseId) {
              const liked = await hasLikedStrategy(user.id, strategy.supabaseId)
              if (liked) likedSet.add(strategy.supabaseId)
            }
          })
        )
        setLikedStrategies(likedSet)
      }
    } catch (err) {
      console.error('Failed to load strategies:', err)
      setError('Failed to load strategies. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [sortBy, typeFilter, searchQuery, isAuthenticated, user])

  useEffect(() => {
    loadStrategies()
  }, [loadStrategies])

  // Handle copy
  const handleCopy = async (strategy) => {
    if (!isAuthenticated || !user) {
      setError('Please sign in to copy strategies')
      return
    }

    setCopyingId(strategy.supabaseId)

    try {
      const copied = await copyPublicStrategy(user.id, strategy.supabaseId)

      // Notify parent if provided
      if (onStrategyUse) {
        onStrategyUse(copied)
      }

      // Update local copy count
      setStrategies(prev =>
        prev.map(s =>
          s.supabaseId === strategy.supabaseId
            ? { ...s, stats: { ...s.stats, copies: (s.stats?.copies || 0) + 1 } }
            : s
        )
      )
    } catch (err) {
      console.error('Failed to copy strategy:', err)
      setError('Failed to copy strategy. Please try again.')
    } finally {
      setCopyingId(null)
    }
  }

  // Handle like/unlike
  const handleLike = async (strategy, shouldLike) => {
    if (!isAuthenticated || !user) {
      setError('Please sign in to like strategies')
      return
    }

    try {
      if (shouldLike) {
        await likeStrategy(user.id, strategy.supabaseId)
        setLikedStrategies(prev => new Set([...prev, strategy.supabaseId]))
      } else {
        await unlikeStrategy(user.id, strategy.supabaseId)
        setLikedStrategies(prev => {
          const next = new Set(prev)
          next.delete(strategy.supabaseId)
          return next
        })
      }
    } catch (err) {
      console.error('Failed to update like:', err)
      throw err // Re-throw for optimistic update revert
    }
  }

  // Handle search with debounce
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value)
  }

  return (
    <div className="strategy-browser">
      {/* Search and Filters */}
      <div className="browser-controls">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search strategies..."
            value={searchQuery}
            onChange={handleSearchChange}
          />
        </div>

        <div className="control-buttons">
          <button
            className={`btn btn-ghost btn-sm ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={14} />
            Filters
          </button>

          <button
            className="btn btn-ghost btn-sm"
            onClick={loadStrategies}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="filter-panel">
          <div className="filter-group">
            <label>Sort By</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              {SORT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Strategy Type</label>
            <select
              value={typeFilter || ''}
              onChange={(e) => setTypeFilter(e.target.value || null)}
            >
              {TYPE_OPTIONS.map(opt => (
                <option key={opt.value || 'all'} value={opt.value || ''}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="browser-error">
          {error}
          <button onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="browser-loading">
          <Loader2 size={24} className="spin" />
          <span>Loading strategies...</span>
        </div>
      )}

      {/* Empty State */}
      {!loading && strategies.length === 0 && (
        <div className="browser-empty">
          <Inbox size={48} />
          <h3>No Strategies Found</h3>
          <p>
            {searchQuery || typeFilter
              ? 'Try adjusting your filters or search query.'
              : 'Be the first to share a strategy with the community!'}
          </p>
        </div>
      )}

      {/* Strategy Grid */}
      {!loading && strategies.length > 0 && (
        <div className="strategy-grid">
          {strategies.map(strategy => (
            <StrategyCard
              key={strategy.supabaseId || strategy.id}
              strategy={strategy}
              onCopy={handleCopy}
              onLike={isAuthenticated ? handleLike : null}
              isLiked={likedStrategies.has(strategy.supabaseId)}
              isCopying={copyingId === strategy.supabaseId}
            />
          ))}
        </div>
      )}

      {/* Results Count */}
      {!loading && strategies.length > 0 && (
        <div className="browser-footer">
          Showing {strategies.length} {strategies.length === 1 ? 'strategy' : 'strategies'}
        </div>
      )}
    </div>
  )
}
