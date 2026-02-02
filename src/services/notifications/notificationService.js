/**
 * Notification Service
 *
 * Manages application notifications including:
 * - Trade executions
 * - Price alerts
 * - Strategy signals
 * - Copy trading activity
 * - System messages
 */

/**
 * Notification types
 */
export const NOTIFICATION_TYPE = {
  TRADE_EXECUTED: 'trade_executed',
  ALERT_TRIGGERED: 'alert_triggered',
  STRATEGY_SIGNAL: 'strategy_signal',
  COPY_TRADE: 'copy_trade',
  SESSION_STATUS: 'session_status',
  SYSTEM: 'system',
  ERROR: 'error',
}

/**
 * Notification priority levels
 */
export const NOTIFICATION_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
}

/**
 * Notification channels
 */
export const NOTIFICATION_CHANNEL = {
  IN_APP: 'in_app',
  BROWSER_PUSH: 'browser_push',
  SOUND: 'sound',
}

const STORAGE_KEY = 'northstar_notifications'
const MAX_NOTIFICATIONS = 100

// Event listeners
const listeners = new Set()

/**
 * Load notifications from localStorage
 * @returns {Array} Array of notifications
 */
function loadNotifications() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

/**
 * Save notifications to localStorage
 * @param {Array} notifications
 */
function saveNotifications(notifications) {
  // Keep only the most recent notifications
  const trimmed = notifications.slice(-MAX_NOTIFICATIONS)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
}

/**
 * Notify all listeners of a change
 */
function notifyListeners() {
  const notifications = loadNotifications()
  listeners.forEach(callback => callback(notifications))
}

/**
 * Create a new notification
 * @param {object} notification - Notification details
 * @returns {object} Created notification
 */
export function createNotification({
  type,
  title,
  message,
  data = {},
  priority = NOTIFICATION_PRIORITY.MEDIUM,
  channels = [NOTIFICATION_CHANNEL.IN_APP],
}) {
  const notification = {
    id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    title,
    message,
    data,
    priority,
    channels,
    read: false,
    createdAt: new Date().toISOString(),
  }

  // Save to storage
  const notifications = loadNotifications()
  notifications.push(notification)
  saveNotifications(notifications)

  // Play sound if enabled
  if (channels.includes(NOTIFICATION_CHANNEL.SOUND)) {
    playNotificationSound(priority)
  }

  // Show browser notification if enabled
  if (channels.includes(NOTIFICATION_CHANNEL.BROWSER_PUSH)) {
    showBrowserNotification(notification)
  }

  // Notify listeners
  notifyListeners()

  return notification
}

/**
 * Get all notifications
 * @param {object} options - Filter options
 * @returns {Array} Array of notifications
 */
export function getNotifications(options = {}) {
  const { unreadOnly = false, type = null, limit = 50 } = options
  let notifications = loadNotifications()

  if (unreadOnly) {
    notifications = notifications.filter(n => !n.read)
  }

  if (type) {
    notifications = notifications.filter(n => n.type === type)
  }

  // Return most recent first
  return notifications.reverse().slice(0, limit)
}

/**
 * Get unread notification count
 * @returns {number}
 */
export function getUnreadCount() {
  const notifications = loadNotifications()
  return notifications.filter(n => !n.read).length
}

/**
 * Mark a notification as read
 * @param {string} notificationId
 */
export function markAsRead(notificationId) {
  const notifications = loadNotifications()
  const index = notifications.findIndex(n => n.id === notificationId)

  if (index >= 0) {
    notifications[index].read = true
    saveNotifications(notifications)
    notifyListeners()
  }
}

/**
 * Mark all notifications as read
 */
export function markAllAsRead() {
  const notifications = loadNotifications()
  notifications.forEach(n => {
    n.read = true
  })
  saveNotifications(notifications)
  notifyListeners()
}

/**
 * Delete a notification
 * @param {string} notificationId
 */
export function deleteNotification(notificationId) {
  const notifications = loadNotifications()
  const filtered = notifications.filter(n => n.id !== notificationId)
  saveNotifications(filtered)
  notifyListeners()
}

/**
 * Clear all notifications
 */
export function clearAllNotifications() {
  localStorage.removeItem(STORAGE_KEY)
  notifyListeners()
}

/**
 * Subscribe to notification changes
 * @param {Function} callback
 * @returns {Function} Unsubscribe function
 */
export function subscribe(callback) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

// =============================================
// NOTIFICATION HELPERS
// =============================================

/**
 * Notify about a trade execution
 */
export function notifyTradeExecuted({ symbol, side, quantity, price, pnl }) {
  const isProfitable = pnl > 0

  return createNotification({
    type: NOTIFICATION_TYPE.TRADE_EXECUTED,
    title: `Trade Executed: ${side.toUpperCase()} ${symbol}`,
    message: `${side === 'buy' ? 'Bought' : 'Sold'} ${quantity} shares at $${price.toFixed(2)}${pnl !== undefined ? `. P&L: ${isProfitable ? '+' : ''}$${pnl.toFixed(2)}` : ''}`,
    data: { symbol, side, quantity, price, pnl },
    priority: NOTIFICATION_PRIORITY.MEDIUM,
    channels: [NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.SOUND],
  })
}

/**
 * Notify about a price alert
 */
export function notifyAlertTriggered({ symbol, alertType, targetPrice, currentPrice }) {
  return createNotification({
    type: NOTIFICATION_TYPE.ALERT_TRIGGERED,
    title: `Alert: ${symbol}`,
    message: `${symbol} has ${alertType === 'above' ? 'risen above' : 'fallen below'} $${targetPrice.toFixed(2)} (Current: $${currentPrice.toFixed(2)})`,
    data: { symbol, alertType, targetPrice, currentPrice },
    priority: NOTIFICATION_PRIORITY.HIGH,
    channels: [
      NOTIFICATION_CHANNEL.IN_APP,
      NOTIFICATION_CHANNEL.BROWSER_PUSH,
      NOTIFICATION_CHANNEL.SOUND,
    ],
  })
}

/**
 * Notify about a strategy signal
 */
export function notifyStrategySignal({ strategyName, symbol, signal, reason }) {
  return createNotification({
    type: NOTIFICATION_TYPE.STRATEGY_SIGNAL,
    title: `${strategyName}: ${signal.toUpperCase()} ${symbol}`,
    message: reason || `Strategy suggests to ${signal} ${symbol}`,
    data: { strategyName, symbol, signal, reason },
    priority: NOTIFICATION_PRIORITY.MEDIUM,
    channels: [NOTIFICATION_CHANNEL.IN_APP],
  })
}

/**
 * Notify about a copy trade
 */
export function notifyCopyTrade({ strategyName, symbol, side, quantity, price }) {
  return createNotification({
    type: NOTIFICATION_TYPE.COPY_TRADE,
    title: `Copy Trade: ${side.toUpperCase()} ${symbol}`,
    message: `Copied ${strategyName}: ${side} ${quantity} ${symbol} at $${price.toFixed(2)}`,
    data: { strategyName, symbol, side, quantity, price },
    priority: NOTIFICATION_PRIORITY.MEDIUM,
    channels: [NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.SOUND],
  })
}

/**
 * Notify about session status change
 */
export function notifySessionStatus({ sessionName, status, message }) {
  const titles = {
    started: 'Session Started',
    paused: 'Session Paused',
    stopped: 'Session Stopped',
    error: 'Session Error',
  }

  return createNotification({
    type: NOTIFICATION_TYPE.SESSION_STATUS,
    title: `${titles[status] || 'Session Update'}: ${sessionName}`,
    message: message || `Paper trading session "${sessionName}" is now ${status}`,
    data: { sessionName, status },
    priority: status === 'error' ? NOTIFICATION_PRIORITY.HIGH : NOTIFICATION_PRIORITY.LOW,
    channels: [NOTIFICATION_CHANNEL.IN_APP],
  })
}

/**
 * Notify about a system event
 */
export function notifySystem({ title, message, priority = NOTIFICATION_PRIORITY.LOW }) {
  return createNotification({
    type: NOTIFICATION_TYPE.SYSTEM,
    title,
    message,
    priority,
    channels: [NOTIFICATION_CHANNEL.IN_APP],
  })
}

/**
 * Notify about an error
 */
export function notifyError({ title, message }) {
  return createNotification({
    type: NOTIFICATION_TYPE.ERROR,
    title: title || 'Error',
    message,
    priority: NOTIFICATION_PRIORITY.HIGH,
    channels: [NOTIFICATION_CHANNEL.IN_APP],
  })
}

// =============================================
// BROWSER NOTIFICATIONS
// =============================================

/**
 * Request browser notification permission
 * @returns {Promise<boolean>}
 */
export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.warn('Browser does not support notifications')
    return false
  }

  if (Notification.permission === 'granted') {
    return true
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission()
    return permission === 'granted'
  }

  return false
}

/**
 * Show a browser notification
 */
function showBrowserNotification(notification) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  const browserNotif = new Notification(notification.title, {
    body: notification.message,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-72.png',
    tag: notification.id,
    requireInteraction: notification.priority === NOTIFICATION_PRIORITY.URGENT,
  })

  browserNotif.onclick = () => {
    window.focus()
    browserNotif.close()
    markAsRead(notification.id)
  }

  // Auto-close after 5 seconds for non-urgent notifications
  if (notification.priority !== NOTIFICATION_PRIORITY.URGENT) {
    setTimeout(() => browserNotif.close(), 5000)
  }
}

// =============================================
// SOUND NOTIFICATIONS
// =============================================

/**
 * Play notification sound
 */
function playNotificationSound(priority) {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)

    // Different sounds for different priorities
    if (priority === NOTIFICATION_PRIORITY.URGENT || priority === NOTIFICATION_PRIORITY.HIGH) {
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime)
      oscillator.type = 'sine'
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
    } else {
      oscillator.frequency.setValueAtTime(440, audioContext.currentTime)
      oscillator.type = 'sine'
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime)
    }

    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3)

    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + 0.3)
  } catch {
    // Audio not available, silently fail
  }
}
