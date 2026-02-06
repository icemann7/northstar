/**
 * Notifications Page
 * Displays all notifications with filtering, mark-read, and clear actions.
 * Uses the existing NotificationContext (which wraps NotificationService).
 */

import { useState, useMemo } from 'react'
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Trash2,
  TrendingUp,
  AlertTriangle,
  Info,
  Zap,
  Activity,
  XCircle,
  Clock,
  Filter,
} from 'lucide-react'
import { useNotifications } from '../contexts/NotificationContext'

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'alert_triggered', label: 'Alerts' },
  { id: 'trade_executed', label: 'Trades' },
  { id: 'strategy_signal', label: 'Signals' },
  { id: 'system', label: 'System' },
]

/** Map notification type → icon + color */
function getTypeConfig(type) {
  switch (type) {
    case 'alert_triggered':
      return { Icon: AlertTriangle, color: 'var(--color-warning, #f59e0b)', label: 'Alert' }
    case 'trade_executed':
      return { Icon: TrendingUp, color: 'var(--color-success, #22c55e)', label: 'Trade' }
    case 'strategy_signal':
      return { Icon: Zap, color: 'var(--color-accent, #8b5cf6)', label: 'Signal' }
    case 'copy_trade':
      return { Icon: Activity, color: 'var(--color-info, #3b82f6)', label: 'Copy Trade' }
    case 'session_status':
      return { Icon: Clock, color: 'var(--text-secondary, #94a3b8)', label: 'Session' }
    case 'error':
      return { Icon: XCircle, color: 'var(--color-error, #ef4444)', label: 'Error' }
    case 'system':
    default:
      return { Icon: Info, color: 'var(--color-info, #3b82f6)', label: 'System' }
  }
}

/** Format relative time (e.g. "2m ago", "3h ago", "Yesterday") */
function formatRelativeTime(isoString) {
  const now = Date.now()
  const then = new Date(isoString).getTime()
  const diffMs = now - then
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)

  if (diffSec < 60) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHr < 24) return `${diffHr}h ago`
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay}d ago`
  return new Date(isoString).toLocaleDateString()
}

export default function Notifications() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification, clearAll } =
    useNotifications()

  const [activeFilter, setActiveFilter] = useState('all')

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return notifications
    if (activeFilter === 'unread') return notifications.filter(n => !n.read)
    return notifications.filter(n => n.type === activeFilter)
  }, [notifications, activeFilter])

  const handleNotificationClick = notification => {
    if (!notification.read) {
      markAsRead(notification.id)
    }
  }

  return (
    <div className="page-container notifications-page">
      <div className="page-header">
        <div className="notif-page-header-row">
          <div className="notif-page-title-group">
            <Bell size={24} />
            <h1 className="page-title">Notifications</h1>
            {unreadCount > 0 && <span className="notif-unread-pill">{unreadCount} unread</span>}
          </div>

          <div className="notif-page-actions">
            {unreadCount > 0 && (
              <button className="notif-action-btn" onClick={markAllAsRead} title="Mark all as read">
                <CheckCheck size={16} />
                <span>Mark all read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                className="notif-action-btn notif-action-btn--danger"
                onClick={clearAll}
                title="Clear all notifications"
              >
                <Trash2 size={16} />
                <span>Clear all</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter tabs */}
        <div className="notif-filters" role="tablist" aria-label="Filter notifications">
          {FILTER_TABS.map(tab => (
            <button
              key={tab.id}
              role="tab"
              className={`notif-filter-tab ${activeFilter === tab.id ? 'active' : ''}`}
              onClick={() => setActiveFilter(tab.id)}
              aria-selected={activeFilter === tab.id}
            >
              {tab.id === 'unread' && unreadCount > 0 && <Filter size={12} />}
              {tab.label}
              {tab.id === 'unread' && unreadCount > 0 && (
                <span className="notif-filter-count">{unreadCount}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Notification list */}
      <div className="notif-list">
        {filtered.length === 0 ? (
          <div className="notif-empty">
            <BellOff size={48} />
            <h3>No notifications</h3>
            <p>
              {activeFilter === 'all'
                ? "You're all caught up! Notifications from alerts, trades, and system events will appear here."
                : `No ${FILTER_TABS.find(t => t.id === activeFilter)?.label.toLowerCase() || ''} notifications.`}
            </p>
          </div>
        ) : (
          filtered.map(notification => {
            const { Icon, color, label } = getTypeConfig(notification.type)

            return (
              <div
                key={notification.id}
                className={`notif-card ${notification.read ? 'read' : 'unread'}`}
                onClick={() => handleNotificationClick(notification)}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleNotificationClick(notification)
                  }
                }}
              >
                <div className="notif-card-icon" style={{ color }}>
                  <Icon size={20} />
                </div>

                <div className="notif-card-body">
                  <div className="notif-card-header">
                    <span className="notif-card-type" style={{ color }}>
                      {label}
                    </span>
                    <span className="notif-card-time">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </div>
                  <div className="notif-card-title">{notification.title}</div>
                  <div className="notif-card-message">{notification.message}</div>
                </div>

                <div className="notif-card-actions">
                  {!notification.read && (
                    <button
                      className="notif-card-action-btn"
                      onClick={e => {
                        e.stopPropagation()
                        markAsRead(notification.id)
                      }}
                      title="Mark as read"
                      aria-label="Mark as read"
                    >
                      <Check size={14} />
                    </button>
                  )}
                  <button
                    className="notif-card-action-btn notif-card-action-btn--delete"
                    onClick={e => {
                      e.stopPropagation()
                      deleteNotification(notification.id)
                    }}
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {!notification.read && <div className="notif-unread-dot" />}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
