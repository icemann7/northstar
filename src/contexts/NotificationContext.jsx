/**
 * Notification Context
 *
 * Provides notification state and actions to the application.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  subscribe,
  requestNotificationPermission,
  notifyTradeExecuted,
  notifyAlertTriggered,
  notifyStrategySignal,
  notifyCopyTrade,
  notifySessionStatus,
  notifySystem,
  notifyError,
  NOTIFICATION_TYPE,
  NOTIFICATION_PRIORITY,
} from '../services/notifications/notificationService'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [permissionGranted, setPermissionGranted] = useState(false)

  // Load initial notifications
  useEffect(() => {
    setNotifications(getNotifications())
    setUnreadCount(getUnreadCount())

    // Check notification permission
    if ('Notification' in window) {
      setPermissionGranted(Notification.permission === 'granted')
    }

    // Subscribe to notification changes
    const unsubscribe = subscribe(updatedNotifications => {
      setNotifications(updatedNotifications.reverse().slice(0, 50))
      setUnreadCount(updatedNotifications.filter(n => !n.read).length)
    })

    return () => unsubscribe()
  }, [])

  // Request browser notification permission
  const requestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission()
    setPermissionGranted(granted)
    return granted
  }, [])

  // Mark notification as read
  const handleMarkAsRead = useCallback(notificationId => {
    markAsRead(notificationId)
  }, [])

  // Mark all as read
  const handleMarkAllAsRead = useCallback(() => {
    markAllAsRead()
  }, [])

  // Delete notification
  const handleDelete = useCallback(notificationId => {
    deleteNotification(notificationId)
  }, [])

  // Clear all
  const handleClearAll = useCallback(() => {
    clearAllNotifications()
  }, [])

  // Notification creators
  const notify = {
    trade: notifyTradeExecuted,
    alert: notifyAlertTriggered,
    strategy: notifyStrategySignal,
    copyTrade: notifyCopyTrade,
    session: notifySessionStatus,
    system: notifySystem,
    error: notifyError,
  }

  const value = {
    notifications,
    unreadCount,
    permissionGranted,
    requestPermission,
    markAsRead: handleMarkAsRead,
    markAllAsRead: handleMarkAllAsRead,
    deleteNotification: handleDelete,
    clearAll: handleClearAll,
    notify,
    NOTIFICATION_TYPE,
    NOTIFICATION_PRIORITY,
  }

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider')
  }
  return context
}

/**
 * Send a browser notification (OS-level).
 * Standalone utility — does not require React context.
 */
export function sendBrowserNotification(title, body, options = {}) {
  if (!('Notification' in window)) return

  const show = () => {
    const notification = new Notification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: 'northstar-backtest',
      ...options,
    })
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
    // Auto-close after 8 seconds
    setTimeout(() => notification.close(), 8000)
  }

  if (Notification.permission === 'granted') {
    show()
  } else if (Notification.permission === 'default') {
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') show()
    })
  }
}

export default NotificationContext
