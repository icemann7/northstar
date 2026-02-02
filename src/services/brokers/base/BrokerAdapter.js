/**
 * Base Broker Adapter
 *
 * Abstract base class defining the interface for broker integrations.
 * All broker adapters must implement these methods.
 */

import { EventEmitter } from '../../EventEmitter'

/**
 * Connection status enum
 */
export const CONNECTION_STATUS = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error',
}

/**
 * Order status enum
 */
export const ORDER_STATUS = {
  PENDING: 'pending',
  NEW: 'new',
  PARTIALLY_FILLED: 'partially_filled',
  FILLED: 'filled',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
}

/**
 * Order side enum
 */
export const ORDER_SIDE = {
  BUY: 'buy',
  SELL: 'sell',
}

/**
 * Order type enum
 */
export const ORDER_TYPE = {
  MARKET: 'market',
  LIMIT: 'limit',
  STOP: 'stop',
  STOP_LIMIT: 'stop_limit',
  TRAILING_STOP: 'trailing_stop',
}

/**
 * Time in force enum
 */
export const TIME_IN_FORCE = {
  DAY: 'day',
  GTC: 'gtc',
  IOC: 'ioc',
  FOK: 'fok',
}

/**
 * Abstract Broker Adapter Class
 * Extend this class to create broker-specific implementations
 */
export class BrokerAdapter extends EventEmitter {
  constructor(name) {
    super()
    this.name = name
    this.connectionStatus = CONNECTION_STATUS.DISCONNECTED
    this.isPaper = true // Default to paper trading
    this.account = null
    this.positions = new Map()
    this.orders = new Map()
    this.lastError = null
  }

  // =============================================
  // AUTHENTICATION
  // =============================================

  /**
   * Authenticate with broker
   * @param {Object} credentials - API keys and secrets
   * @returns {Promise<Object>} Authentication result
   */
  async authenticate(_credentials) {
    throw new Error('authenticate() must be implemented by subclass')
  }

  /**
   * Disconnect from broker
   * @returns {Promise<void>}
   */
  async disconnect() {
    throw new Error('disconnect() must be implemented by subclass')
  }

  /**
   * Check if connected
   * @returns {boolean}
   */
  isConnected() {
    return this.connectionStatus === CONNECTION_STATUS.CONNECTED
  }

  // =============================================
  // ACCOUNT
  // =============================================

  /**
   * Get account information
   * @returns {Promise<Object>} Account data
   */
  async getAccount() {
    throw new Error('getAccount() must be implemented by subclass')
  }

  /**
   * Get account buying power
   * @returns {Promise<number>}
   */
  async getBuyingPower() {
    const account = await this.getAccount()
    return account?.buyingPower || 0
  }

  /**
   * Get portfolio value
   * @returns {Promise<number>}
   */
  async getPortfolioValue() {
    const account = await this.getAccount()
    return account?.portfolioValue || 0
  }

  // =============================================
  // POSITIONS
  // =============================================

  /**
   * Get all open positions
   * @returns {Promise<Array>} Array of positions
   */
  async getPositions() {
    throw new Error('getPositions() must be implemented by subclass')
  }

  /**
   * Get position for a specific symbol
   * @param {string} symbol - Asset symbol
   * @returns {Promise<Object|null>} Position or null
   */
  async getPosition(symbol) {
    const positions = await this.getPositions()
    return positions.find(p => p.symbol === symbol) || null
  }

  /**
   * Close a position
   * @param {string} symbol - Asset symbol
   * @returns {Promise<Object>} Order result
   */
  async closePosition(_symbol) {
    throw new Error('closePosition() must be implemented by subclass')
  }

  /**
   * Close all positions
   * @returns {Promise<Array>} Array of order results
   */
  async closeAllPositions() {
    throw new Error('closeAllPositions() must be implemented by subclass')
  }

  // =============================================
  // ORDERS
  // =============================================

  /**
   * Place an order
   * @param {Object} order - Order details
   * @returns {Promise<Object>} Order result
   */
  async placeOrder(_order) {
    throw new Error('placeOrder() must be implemented by subclass')
  }

  /**
   * Get an order by ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} Order details
   */
  async getOrder(_orderId) {
    throw new Error('getOrder() must be implemented by subclass')
  }

  /**
   * Get all open orders
   * @returns {Promise<Array>} Array of orders
   */
  async getOpenOrders() {
    throw new Error('getOpenOrders() must be implemented by subclass')
  }

  /**
   * Cancel an order
   * @param {string} orderId - Order ID
   * @returns {Promise<boolean>} Success status
   */
  async cancelOrder(_orderId) {
    throw new Error('cancelOrder() must be implemented by subclass')
  }

  /**
   * Cancel all open orders
   * @returns {Promise<number>} Number of cancelled orders
   */
  async cancelAllOrders() {
    throw new Error('cancelAllOrders() must be implemented by subclass')
  }

  // =============================================
  // MARKET DATA
  // =============================================

  /**
   * Get current quote for a symbol
   * @param {string} symbol - Asset symbol
   * @returns {Promise<Object>} Quote data
   */
  async getQuote(_symbol) {
    throw new Error('getQuote() must be implemented by subclass')
  }

  /**
   * Get quotes for multiple symbols
   * @param {Array<string>} symbols - Array of symbols
   * @returns {Promise<Object>} Map of symbol to quote
   */
  async getQuotes(symbols) {
    const quotes = {}
    await Promise.all(
      symbols.map(async symbol => {
        try {
          quotes[symbol] = await this.getQuote(symbol)
        } catch (error) {
          quotes[symbol] = { error: error.message }
        }
      })
    )
    return quotes
  }

  // =============================================
  // STREAMING
  // =============================================

  /**
   * Subscribe to real-time updates
   * @param {Object} options - Subscription options
   */
  subscribeToUpdates(_options = {}) {
    throw new Error('subscribeToUpdates() must be implemented by subclass')
  }

  /**
   * Unsubscribe from updates
   */
  unsubscribeFromUpdates() {
    throw new Error('unsubscribeFromUpdates() must be implemented by subclass')
  }

  // =============================================
  // SIGNAL TRANSLATION
  // =============================================

  /**
   * Translate NORTHSTAR signal to broker order
   * @param {Object} signal - NORTHSTAR trading signal
   * @param {Object} context - Additional context
   * @returns {Object} Broker order
   */
  translateSignal(signal, context = {}) {
    const { symbol, currentPrice: _currentPrice, position } = context

    // Map action to side
    let side
    let qty

    switch (signal.action) {
      case 'buy':
        side = ORDER_SIDE.BUY
        qty = this._calculateQuantity(signal.size, context, 'buy')
        break

      case 'sell':
        side = ORDER_SIDE.SELL
        qty =
          signal.size === 'all'
            ? position?.shares || 0
            : this._calculateQuantity(signal.size, context, 'sell')
        break

      case 'short':
        side = ORDER_SIDE.SELL
        qty = this._calculateQuantity(signal.size, context, 'short')
        break

      case 'cover':
        side = ORDER_SIDE.BUY
        qty = Math.abs(position?.shares || 0)
        break

      default:
        return null
    }

    if (qty <= 0) return null

    // Build order
    const order = {
      symbol,
      side,
      qty,
      type: ORDER_TYPE.MARKET,
      timeInForce: TIME_IN_FORCE.DAY,
    }

    // Handle order types
    if (signal.type === 'limit' && signal.limitPrice) {
      order.type = ORDER_TYPE.LIMIT
      order.limitPrice = signal.limitPrice
    } else if (signal.type === 'stop' && signal.stopPrice) {
      order.type = ORDER_TYPE.STOP
      order.stopPrice = signal.stopPrice
    } else if (signal.type === 'stop_limit') {
      order.type = ORDER_TYPE.STOP_LIMIT
      order.stopPrice = signal.stopPrice
      order.limitPrice = signal.limitPrice
    }

    // Add stop loss as a separate order (bracket order)
    if (signal.stopLoss) {
      order.stopLoss = signal.stopLoss
    }

    // Add take profit as a separate order (bracket order)
    if (signal.takeProfit) {
      order.takeProfit = signal.takeProfit
    }

    return order
  }

  /**
   * Calculate order quantity based on size specification
   * @private
   */
  _calculateQuantity(size, context, action) {
    const { currentPrice, buyingPower, position } = context

    if (typeof size === 'number') {
      return Math.floor(size)
    }

    if (size === 'all') {
      if (action === 'sell' || action === 'cover') {
        return Math.abs(position?.shares || 0)
      }
      return Math.floor(buyingPower / currentPrice)
    }

    if (typeof size === 'string' && size.endsWith('%')) {
      const percent = parseFloat(size) / 100
      const amount = buyingPower * percent
      return Math.floor(amount / currentPrice)
    }

    return 0
  }

  // =============================================
  // UTILITY
  // =============================================

  /**
   * Set connection status and emit event
   * @protected
   */
  _setConnectionStatus(status) {
    const previousStatus = this.connectionStatus
    this.connectionStatus = status
    this.emit('connectionStatusChanged', { previousStatus, status })
  }

  /**
   * Set error and emit event
   * @protected
   */
  _setError(error) {
    this.lastError = error
    this.emit('error', error)
  }

  /**
   * Get broker info
   */
  getBrokerInfo() {
    return {
      name: this.name,
      isPaper: this.isPaper,
      connectionStatus: this.connectionStatus,
      lastError: this.lastError,
    }
  }
}

export default BrokerAdapter
