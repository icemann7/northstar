/**
 * Alert Engine Service
 * Manages price alerts, indicator alerts, and notification delivery
 */

import { EventEmitter } from '../EventEmitter.js'
import { fetchQuotes, ASSET_TYPES } from '../marketData'
import {
  playNotificationSound as playAudioSound,
  playTestSound as playAudioTestSound,
} from '../../utils/audio'
import { createLogger } from '../../utils/logger'
import { notifyAlertTriggered } from '../notifications/notificationService'

const log = createLogger('AlertEngine')

// Alert types
export const ALERT_TYPES = {
  PRICE_ABOVE: 'price_above',
  PRICE_BELOW: 'price_below',
  PRICE_CROSS_ABOVE: 'price_cross_above',
  PRICE_CROSS_BELOW: 'price_cross_below',
  PERCENT_CHANGE: 'percent_change',
  INDICATOR_VALUE: 'indicator_value',
  INDICATOR_CROSS: 'indicator_cross',
  VOLUME_SPIKE: 'volume_spike',
}

// Alert status
export const ALERT_STATUS = {
  ACTIVE: 'active',
  TRIGGERED: 'triggered',
  EXPIRED: 'expired',
  DISABLED: 'disabled',
}

// Alert priorities
export const ALERT_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
}

// Notification channels
export const NOTIFICATION_CHANNELS = {
  IN_APP: 'in_app',
  BROWSER: 'browser',
  SOUND: 'sound',
}

const STORAGE_KEY = 'northstar_alerts'
const TRIGGERED_KEY = 'northstar_triggered_alerts'

/**
 * Alert Engine - manages alerts and notifications
 */
export class AlertEngine extends EventEmitter {
  constructor() {
    super()
    this.alerts = new Map()
    this.triggeredAlerts = []
    this.priceCache = new Map()
    this.pollingInterval = null
    this.isRunning = false
    this.checkInterval = 60000 // Check every minute

    // Sound for notifications
    this.notificationSound = null

    this.loadAlerts()
  }

  /**
   * Load alerts from localStorage
   */
  loadAlerts() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        parsed.forEach(alert => {
          this.alerts.set(alert.id, alert)
        })
      }

      const triggered = localStorage.getItem(TRIGGERED_KEY)
      if (triggered) {
        this.triggeredAlerts = JSON.parse(triggered)
      }
    } catch (error) {
      log.error('Failed to load alerts:', error)
    }
  }

  /**
   * Save alerts to localStorage
   */
  saveAlerts() {
    try {
      const alertsArray = Array.from(this.alerts.values())
      localStorage.setItem(STORAGE_KEY, JSON.stringify(alertsArray))
      localStorage.setItem(TRIGGERED_KEY, JSON.stringify(this.triggeredAlerts.slice(-100))) // Keep last 100
    } catch (error) {
      log.error('Failed to save alerts:', error)
    }
  }

  /**
   * Create a new alert
   * @param {Object} alertConfig - Alert configuration
   * @returns {Object} Created alert
   */
  createAlert(alertConfig) {
    const alert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      status: ALERT_STATUS.ACTIVE,
      triggeredCount: 0,
      lastTriggered: null,
      ...alertConfig,
      // Ensure required fields
      symbol: alertConfig.symbol?.toUpperCase(),
      type: alertConfig.type || ALERT_TYPES.PRICE_ABOVE,
      priority: alertConfig.priority || ALERT_PRIORITY.MEDIUM,
      channels: alertConfig.channels || [
        NOTIFICATION_CHANNELS.IN_APP,
        NOTIFICATION_CHANNELS.BROWSER,
      ],
      repeat: alertConfig.repeat || false,
      expiresAt: alertConfig.expiresAt || null,
    }

    // Validate alert
    this.validateAlert(alert)

    this.alerts.set(alert.id, alert)
    this.saveAlerts()
    this.emit('alert_created', alert)

    return alert
  }

  /**
   * Validate alert configuration
   * @param {Object} alert - Alert to validate
   */
  validateAlert(alert) {
    if (!alert.symbol) {
      throw new Error('Alert must have a symbol')
    }

    if (!alert.type || !Object.values(ALERT_TYPES).includes(alert.type)) {
      throw new Error('Invalid alert type')
    }

    // Type-specific validation
    switch (alert.type) {
      case ALERT_TYPES.PRICE_ABOVE:
      case ALERT_TYPES.PRICE_BELOW:
      case ALERT_TYPES.PRICE_CROSS_ABOVE:
      case ALERT_TYPES.PRICE_CROSS_BELOW:
        if (typeof alert.targetPrice !== 'number' || alert.targetPrice <= 0) {
          throw new Error('Price alerts require a valid target price')
        }
        break

      case ALERT_TYPES.PERCENT_CHANGE:
        if (typeof alert.percentChange !== 'number') {
          throw new Error('Percent change alerts require a valid percentage')
        }
        break

      case ALERT_TYPES.INDICATOR_VALUE:
        if (!alert.indicator || typeof alert.targetValue !== 'number') {
          throw new Error('Indicator value alerts require indicator and target value')
        }
        break

      case ALERT_TYPES.INDICATOR_CROSS:
        if (!alert.indicator1 || !alert.indicator2) {
          throw new Error('Indicator cross alerts require two indicators')
        }
        break

      case ALERT_TYPES.VOLUME_SPIKE:
        if (typeof alert.multiplier !== 'number' || alert.multiplier <= 1) {
          throw new Error('Volume spike alerts require multiplier > 1')
        }
        break
    }
  }

  /**
   * Update an existing alert
   * @param {string} alertId - Alert ID
   * @param {Object} updates - Fields to update
   * @returns {Object} Updated alert
   */
  updateAlert(alertId, updates) {
    const alert = this.alerts.get(alertId)
    if (!alert) {
      throw new Error('Alert not found')
    }

    const updated = { ...alert, ...updates, updatedAt: new Date().toISOString() }
    this.validateAlert(updated)

    this.alerts.set(alertId, updated)
    this.saveAlerts()
    this.emit('alert_updated', updated)

    return updated
  }

  /**
   * Delete an alert
   * @param {string} alertId - Alert ID
   */
  deleteAlert(alertId) {
    const alert = this.alerts.get(alertId)
    if (!alert) {
      throw new Error('Alert not found')
    }

    this.alerts.delete(alertId)
    this.saveAlerts()
    this.emit('alert_deleted', alert)
  }

  /**
   * Get all alerts
   * @param {Object} filters - Optional filters
   * @returns {Array} Filtered alerts
   */
  getAlerts(filters = {}) {
    let alerts = Array.from(this.alerts.values())

    if (filters.symbol) {
      alerts = alerts.filter(a => a.symbol === filters.symbol.toUpperCase())
    }

    if (filters.status) {
      alerts = alerts.filter(a => a.status === filters.status)
    }

    if (filters.type) {
      alerts = alerts.filter(a => a.type === filters.type)
    }

    return alerts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }

  /**
   * Get triggered alerts history
   * @param {number} limit - Maximum number to return
   * @returns {Array} Triggered alerts
   */
  getTriggeredAlerts(limit = 50) {
    return this.triggeredAlerts.slice(-limit).reverse()
  }

  /**
   * Clear triggered alerts history
   */
  clearTriggeredAlerts() {
    this.triggeredAlerts = []
    this.saveAlerts()
    this.emit('triggered_alerts_cleared')
  }

  /**
   * Start the alert monitoring
   */
  start() {
    if (this.isRunning) return

    this.isRunning = true
    this.checkAlerts() // Initial check
    this.pollingInterval = setInterval(() => this.checkAlerts(), this.checkInterval)
    this.emit('engine_started')

    // Request browser notification permission
    this.requestNotificationPermission()
  }

  /**
   * Stop the alert monitoring
   */
  stop() {
    if (!this.isRunning) return

    this.isRunning = false
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval)
      this.pollingInterval = null
    }
    this.emit('engine_stopped')
  }

  /**
   * Request browser notification permission
   */
  async requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission()
      } catch (error) {
        log.warn('Failed to request notification permission:', error)
      }
    }
  }

  /**
   * Check all active alerts against current prices
   */
  async checkAlerts() {
    const activeAlerts = this.getAlerts({ status: ALERT_STATUS.ACTIVE })
    if (activeAlerts.length === 0) return

    // Get unique symbols
    const symbols = [...new Set(activeAlerts.map(a => a.symbol))]

    // Fetch current prices
    const prices = await this.fetchPrices(symbols)

    // Check each alert
    for (const alert of activeAlerts) {
      try {
        // Check expiration
        if (alert.expiresAt && new Date(alert.expiresAt) < new Date()) {
          this.expireAlert(alert)
          continue
        }

        const priceData = prices.get(alert.symbol)
        if (!priceData) continue

        const triggered = this.evaluateAlert(alert, priceData)
        if (triggered) {
          this.triggerAlert(alert, priceData)
        }
      } catch (error) {
        log.error(`Error checking alert ${alert.id}:`, error)
      }
    }

    // Update price cache for cross alerts
    prices.forEach((data, symbol) => {
      this.priceCache.set(symbol, data)
    })
  }

  /**
   * Fetch current prices for symbols using the provider system
   * @param {Array} symbols - Symbols to fetch
   * @returns {Map} Symbol to price data map
   */
  async fetchPrices(symbols) {
    const prices = new Map()

    try {
      // Use the centralized provider system with rate limiting and fallbacks
      const quotes = await fetchQuotes(symbols, ASSET_TYPES.STOCK)

      for (const [symbol, quote] of Object.entries(quotes)) {
        prices.set(symbol, {
          price: quote.price,
          previousClose: quote.prevClose,
          change: quote.change,
          changePercent: quote.changePercent,
          volume: quote.volume,
          averageVolume: quote.averageVolume,
          high: quote.high,
          low: quote.low,
          open: quote.open,
        })
      }
    } catch (error) {
      log.error('Failed to fetch prices:', error)
    }

    return prices
  }

  /**
   * Evaluate if an alert should be triggered
   * @param {Object} alert - Alert to evaluate
   * @param {Object} priceData - Current price data
   * @returns {boolean} Whether alert should trigger
   */
  evaluateAlert(alert, priceData) {
    const currentPrice = priceData.price
    const previousData = this.priceCache.get(alert.symbol)

    switch (alert.type) {
      case ALERT_TYPES.PRICE_ABOVE:
        return currentPrice >= alert.targetPrice

      case ALERT_TYPES.PRICE_BELOW:
        return currentPrice <= alert.targetPrice

      case ALERT_TYPES.PRICE_CROSS_ABOVE:
        if (!previousData) return false
        return previousData.price < alert.targetPrice && currentPrice >= alert.targetPrice

      case ALERT_TYPES.PRICE_CROSS_BELOW:
        if (!previousData) return false
        return previousData.price > alert.targetPrice && currentPrice <= alert.targetPrice

      case ALERT_TYPES.PERCENT_CHANGE: {
        const changePercent = Math.abs(priceData.changePercent)
        if (alert.direction === 'up') {
          return priceData.changePercent >= alert.percentChange
        } else if (alert.direction === 'down') {
          return priceData.changePercent <= -alert.percentChange
        }
        return changePercent >= Math.abs(alert.percentChange)
      }

      case ALERT_TYPES.VOLUME_SPIKE:
        if (!priceData.volume || !priceData.averageVolume) return false
        return priceData.volume >= priceData.averageVolume * alert.multiplier

      // Indicator alerts would need indicator calculation service
      case ALERT_TYPES.INDICATOR_VALUE:
      case ALERT_TYPES.INDICATOR_CROSS:
        // Not implemented in basic version - would need historical data + indicator calc
        return false

      default:
        return false
    }
  }

  /**
   * Trigger an alert
   * @param {Object} alert - Alert that was triggered
   * @param {Object} priceData - Price data at trigger time
   */
  triggerAlert(alert, priceData) {
    const triggeredAt = new Date().toISOString()

    // Update alert
    alert.triggeredCount++
    alert.lastTriggered = triggeredAt

    if (!alert.repeat) {
      alert.status = ALERT_STATUS.TRIGGERED
    }

    this.alerts.set(alert.id, alert)

    // Add to triggered history
    const triggerRecord = {
      alertId: alert.id,
      symbol: alert.symbol,
      type: alert.type,
      name: alert.name,
      message: this.formatTriggerMessage(alert, priceData),
      triggeredAt,
      priceData: { ...priceData },
    }
    this.triggeredAlerts.push(triggerRecord)

    this.saveAlerts()

    // Send notifications
    this.sendNotifications(alert, triggerRecord)

    // Emit event
    this.emit('alert_triggered', { alert, triggerRecord })
  }

  /**
   * Format trigger message
   * @param {Object} alert - Triggered alert
   * @param {Object} priceData - Price data
   * @returns {string} Formatted message
   */
  formatTriggerMessage(alert, priceData) {
    const price = priceData.price.toFixed(2)

    switch (alert.type) {
      case ALERT_TYPES.PRICE_ABOVE:
        return `${alert.symbol} is now above $${alert.targetPrice} (Current: $${price})`
      case ALERT_TYPES.PRICE_BELOW:
        return `${alert.symbol} is now below $${alert.targetPrice} (Current: $${price})`
      case ALERT_TYPES.PRICE_CROSS_ABOVE:
        return `${alert.symbol} crossed above $${alert.targetPrice} (Current: $${price})`
      case ALERT_TYPES.PRICE_CROSS_BELOW:
        return `${alert.symbol} crossed below $${alert.targetPrice} (Current: $${price})`
      case ALERT_TYPES.PERCENT_CHANGE:
        return `${alert.symbol} moved ${priceData.changePercent.toFixed(2)}% (Current: $${price})`
      case ALERT_TYPES.VOLUME_SPIKE: {
        const ratio = (priceData.volume / priceData.averageVolume).toFixed(1)
        return `${alert.symbol} volume spike: ${ratio}x average volume`
      }
      default:
        return `Alert triggered for ${alert.symbol}`
    }
  }

  /**
   * Send notifications through configured channels
   * @param {Object} alert - Triggered alert
   * @param {Object} triggerRecord - Trigger details
   */
  sendNotifications(alert, triggerRecord) {
    const channels = alert.channels || [NOTIFICATION_CHANNELS.IN_APP]

    // In-app notification (always sent via event)
    this.emit('notification', {
      type: 'alert',
      priority: alert.priority,
      title: alert.name || `${alert.symbol} Alert`,
      message: triggerRecord.message,
      timestamp: triggerRecord.triggeredAt,
      data: triggerRecord,
    })

    // Persist to NotificationService so the Notifications page can display it
    try {
      notifyAlertTriggered({
        symbol: alert.symbol,
        alertType: alert.type.includes('above') ? 'above' : 'below',
        targetPrice: alert.targetValue,
        currentPrice: triggerRecord.currentValue,
      })
    } catch (_err) {
      log.warn('Failed to persist alert notification:', _err)
    }

    // Browser notification
    if (
      channels.includes(NOTIFICATION_CHANNELS.BROWSER) &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(alert.name || `${alert.symbol} Alert`, {
          body: triggerRecord.message,
          icon: '/favicon.ico',
          tag: alert.id,
          requireInteraction: alert.priority === ALERT_PRIORITY.URGENT,
        })
      } catch (error) {
        log.warn('Failed to show browser notification:', error)
      }
    }

    // Sound notification
    if (channels.includes(NOTIFICATION_CHANNELS.SOUND)) {
      playAudioSound(alert.priority)
    }
  }

  /**
   * Expire an alert
   * @param {Object} alert - Alert to expire
   */
  expireAlert(alert) {
    alert.status = ALERT_STATUS.EXPIRED
    this.alerts.set(alert.id, alert)
    this.saveAlerts()
    this.emit('alert_expired', alert)
  }

  /**
   * Set alert status (internal helper to reduce duplication)
   * @param {string} alertId - Alert ID
   * @param {string} newStatus - New status to set
   * @param {string} eventName - Event to emit
   * @returns {Object} Updated alert
   * @private
   */
  _setAlertStatus(alertId, newStatus, eventName) {
    const alert = this.alerts.get(alertId)
    if (!alert) throw new Error('Alert not found')

    alert.status = newStatus
    this.alerts.set(alertId, alert)
    this.saveAlerts()
    this.emit(eventName, alert)
    return alert
  }

  /**
   * Enable a disabled alert
   * @param {string} alertId - Alert ID
   */
  enableAlert(alertId) {
    return this._setAlertStatus(alertId, ALERT_STATUS.ACTIVE, 'alert_enabled')
  }

  /**
   * Disable an alert
   * @param {string} alertId - Alert ID
   */
  disableAlert(alertId) {
    return this._setAlertStatus(alertId, ALERT_STATUS.DISABLED, 'alert_disabled')
  }

  /**
   * Get statistics about alerts
   * @returns {Object} Alert statistics
   */
  getStats() {
    const alerts = Array.from(this.alerts.values())

    // Count alerts by status using reduce instead of multiple filters
    const byStatus = alerts.reduce((acc, alert) => {
      acc[alert.status] = (acc[alert.status] || 0) + 1
      return acc
    }, {})

    return {
      total: alerts.length,
      active: byStatus[ALERT_STATUS.ACTIVE] || 0,
      triggered: byStatus[ALERT_STATUS.TRIGGERED] || 0,
      expired: byStatus[ALERT_STATUS.EXPIRED] || 0,
      disabled: byStatus[ALERT_STATUS.DISABLED] || 0,
      totalTriggered: this.triggeredAlerts.length,
      byType: Object.values(ALERT_TYPES).reduce((acc, type) => {
        acc[type] = alerts.filter(a => a.type === type).length
        return acc
      }, {}),
      bySymbol: alerts.reduce((acc, a) => {
        acc[a.symbol] = (acc[a.symbol] || 0) + 1
        return acc
      }, {}),
    }
  }
}

// Singleton instance
let alertEngineInstance = null

/**
 * Get the shared AlertEngine instance
 * @returns {AlertEngine} Alert engine instance
 */
export function getAlertEngine() {
  if (!alertEngineInstance) {
    alertEngineInstance = new AlertEngine()
  }
  return alertEngineInstance
}

/**
 * Play alert sound for testing purposes
 * @param {string} priority - Alert priority (low, medium, high, urgent)
 */
export function playTestSound(priority = ALERT_PRIORITY.MEDIUM) {
  playAudioTestSound(priority)
}
