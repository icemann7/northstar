import { Star, Search, Bell, Wifi, WifiOff, Download } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnlineStatus } from '../../hooks/useResponsive'
import { useInstallPrompt } from './InstallPrompt'
import { useNotifications } from '../../contexts/NotificationContext'

/**
 * MobileHeader - Compact header for mobile devices
 * Shows logo, search toggle, notifications, and online status
 */
export default function MobileHeader({ title, showSearch = false, onSearchClick }) {
  const { isOnline, isOffline } = useOnlineStatus()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()
  const { isInstallable, triggerInstall } = useInstallPrompt()

  return (
    <header className="mobile-header">
      <div className="mobile-header-left">
        <div className="mobile-header-logo">
          <div className="mobile-header-logo-icon">
            <Star size={16} color="#fff" />
          </div>
          {title ? (
            <span className="mobile-header-title">{title}</span>
          ) : (
            <span className="mobile-header-brand">.northstar</span>
          )}
        </div>
      </div>

      <div className="mobile-header-right">
        {/* Offline indicator */}
        {isOffline && (
          <div className="mobile-header-offline" title="You are offline">
            <WifiOff size={18} />
          </div>
        )}

        {/* Online indicator (only show briefly after reconnection) */}
        {isOnline && (
          <div className="mobile-header-online" title="Connected">
            <Wifi size={18} />
          </div>
        )}

        {/* Install PWA button */}
        {isInstallable && (
          <button
            className="mobile-header-btn install-hint-btn"
            onClick={triggerInstall}
            aria-label="Install App"
            title="Install NORTHSTAR"
          >
            <Download size={20} />
          </button>
        )}

        {/* Search button */}
        {showSearch && (
          <button className="mobile-header-btn" onClick={onSearchClick} aria-label="Search">
            <Search size={20} />
          </button>
        )}

        {/* Notifications */}
        <button
          className="mobile-header-btn mobile-header-notifications"
          aria-label="Notifications"
          onClick={() => navigate('/notifications')}
        >
          <Bell size={20} />
          {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
        </button>
      </div>
    </header>
  )
}

/**
 * MobileSearchBar - Expandable search bar for mobile
 */
export function MobileSearchBar({ isOpen, onClose, onSearch, placeholder = 'Search...' }) {
  const [query, setQuery] = useState('')

  const handleSubmit = e => {
    e.preventDefault()
    if (query.trim()) {
      onSearch?.(query.trim())
    }
  }

  const handleClear = () => {
    setQuery('')
  }

  if (!isOpen) return null

  return (
    <div className="mobile-search-bar">
      <form onSubmit={handleSubmit} className="mobile-search-form">
        <Search size={18} className="mobile-search-icon" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={placeholder}
          className="mobile-search-input"
        />
        {query && (
          <button
            type="button"
            className="mobile-search-clear"
            onClick={handleClear}
            aria-label="Clear search"
          >
            &times;
          </button>
        )}
      </form>
      <button className="mobile-search-cancel" onClick={onClose}>
        Cancel
      </button>
    </div>
  )
}

/**
 * PullToRefreshIndicator - Visual indicator for pull-to-refresh
 */
export function PullToRefreshIndicator({ pullDistance, isReady, isRefreshing }) {
  if (pullDistance === 0 && !isRefreshing) return null

  return (
    <div
      className={`pull-to-refresh ${isReady ? 'ready' : ''} ${isRefreshing ? 'refreshing' : ''}`}
      style={{ transform: `translateY(${Math.min(pullDistance, 80)}px)` }}
    >
      <div className="ptr-spinner">
        {isRefreshing ? (
          <div className="ptr-loading" />
        ) : (
          <div
            className="ptr-arrow"
            style={{
              transform: isReady ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          >
            ↓
          </div>
        )}
      </div>
      <span className="ptr-text">
        {isRefreshing ? 'Refreshing...' : isReady ? 'Release to refresh' : 'Pull to refresh'}
      </span>
    </div>
  )
}

/**
 * OfflineBanner - Banner shown when offline
 */
export function OfflineBanner() {
  const { isOffline } = useOnlineStatus()

  if (!isOffline) return null

  return (
    <div className="offline-banner">
      <WifiOff size={16} />
      <span>You are offline. Some features may be limited.</span>
    </div>
  )
}
