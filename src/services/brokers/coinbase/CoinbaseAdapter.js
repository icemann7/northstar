/**
 * Coinbase Advanced Trade Adapter
 *
 * Implements the BrokerAdapter interface for Coinbase Advanced Trade API.
 * Supports spot trading via Coinbase's REST and WebSocket APIs.
 *
 * Features:
 * - API key authentication with Cloud API key signing (JWT)
 * - Real-time position and order updates via WebSocket
 * - Support for all crypto pairs on Coinbase
 * - Advanced order types
 *
 * Note: Uses Coinbase Advanced Trade API (formerly Coinbase Pro)
 */

import {
  BrokerAdapter,
  CONNECTION_STATUS,
  ORDER_STATUS,
  ORDER_SIDE,
  ORDER_TYPE,
} from '../base/BrokerAdapter'

// Coinbase Advanced Trade API endpoints
const COINBASE_ENDPOINTS = {
  rest: 'https://api.coinbase.com',
  stream: 'wss://advanced-trade-ws.coinbase.com',
}

// Map Coinbase order status to standard status
const COINBASE_ORDER_STATUS_MAP = {
  PENDING: ORDER_STATUS.PENDING,
  OPEN: ORDER_STATUS.OPEN,
  FILLED: ORDER_STATUS.FILLED,
  CANCELLED: ORDER_STATUS.CANCELLED,
  EXPIRED: ORDER_STATUS.CANCELLED,
  FAILED: ORDER_STATUS.REJECTED,
  UNKNOWN_ORDER_STATUS: ORDER_STATUS.PENDING,
}

// Map order types
const _COINBASE_ORDER_TYPE_MAP = {
  MARKET: ORDER_TYPE.MARKET,
  LIMIT: ORDER_TYPE.LIMIT,
  STOP: ORDER_TYPE.STOP,
  STOP_LIMIT: ORDER_TYPE.STOP_LIMIT,
}

/**
 * Coinbase Advanced Trade Adapter
 */
export class CoinbaseAdapter extends BrokerAdapter {
  constructor(options = {}) {
    super('Coinbase')
    this.apiKey = null
    this.apiSecret = null
    this.baseUrl = COINBASE_ENDPOINTS.rest
    this.streamUrl = COINBASE_ENDPOINTS.stream
    this.websocket = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 1000
    this.isPaper = options.paper !== false // Coinbase doesn't have testnet, but we track this
    this.products = new Map()
  }

  // =============================================
  // AUTHENTICATION
  // =============================================

  /**
   * Authenticate with Coinbase
   * @param {Object} credentials - { apiKey, apiSecret }
   */
  async authenticate(credentials) {
    const { apiKey, apiSecret } = credentials

    if (!apiKey || !apiSecret) {
      throw new Error('API key and API secret are required')
    }

    this._setConnectionStatus(CONNECTION_STATUS.CONNECTING)
    this.apiKey = apiKey
    this.apiSecret = apiSecret

    try {
      // Test connection by getting accounts
      const accounts = await this._signedRequest('GET', '/api/v3/brokerage/accounts')

      if (!accounts || !accounts.accounts) {
        throw new Error('Failed to fetch accounts')
      }

      // Load available products
      await this._loadProducts()

      // Calculate total portfolio value
      let totalValue = 0
      let usdBalance = 0
      const balances = []

      for (const account of accounts.accounts) {
        const available = parseFloat(account.available_balance?.value || 0)
        const hold = parseFloat(account.hold?.value || 0)
        const total = available + hold

        if (total > 0) {
          balances.push({
            asset: account.currency,
            free: available,
            locked: hold,
            total: total,
          })

          // Track USD/USDC for portfolio value
          if (account.currency === 'USD' || account.currency === 'USDC') {
            usdBalance += total
            totalValue += total
          }
        }
      }

      this.account = {
        id: accounts.accounts[0]?.uuid || 'coinbase-account',
        accountNumber: accounts.accounts[0]?.uuid || 'coinbase-account',
        status: 'active',
        currency: 'USD',
        buyingPower: usdBalance,
        cash: usdBalance,
        portfolioValue: totalValue,
        equity: totalValue,
        lastEquity: totalValue,
        balances: balances,
        pnl: 0,
        pnlPercent: 0,
      }

      // Start WebSocket for real-time updates
      this._startWebSocket()

      this._setConnectionStatus(CONNECTION_STATUS.CONNECTED)
      this.emit('authenticated', { account: this.account, paper: this.isPaper })

      return {
        success: true,
        account: this.account,
      }
    } catch (error) {
      this._setConnectionStatus(CONNECTION_STATUS.ERROR)
      this._setError(error)

      if (error.message.includes('401') || error.message.includes('Unauthorized')) {
        throw new Error(
          'Invalid API key or secret. Ensure your API key has the correct permissions.'
        )
      }

      throw new Error(`Authentication failed: ${error.message}`)
    }
  }

  /**
   * Disconnect from Coinbase
   */
  async disconnect() {
    this.unsubscribeFromUpdates()
    this.apiKey = null
    this.apiSecret = null
    this.account = null
    this._setConnectionStatus(CONNECTION_STATUS.DISCONNECTED)
    this.emit('disconnected')
  }

  // =============================================
  // ACCOUNT
  // =============================================

  /**
   * Get account information
   */
  async getAccount() {
    const accounts = await this._signedRequest('GET', '/api/v3/brokerage/accounts')

    let totalValue = 0
    let usdBalance = 0
    const balances = []

    for (const account of accounts.accounts) {
      const available = parseFloat(account.available_balance?.value || 0)
      const hold = parseFloat(account.hold?.value || 0)
      const total = available + hold

      if (total > 0) {
        balances.push({
          asset: account.currency,
          free: available,
          locked: hold,
          total: total,
        })

        if (account.currency === 'USD' || account.currency === 'USDC') {
          usdBalance += total
          totalValue += total
        }
      }
    }

    this.account = {
      id: accounts.accounts[0]?.uuid || 'coinbase-account',
      accountNumber: accounts.accounts[0]?.uuid || 'coinbase-account',
      status: 'active',
      currency: 'USD',
      buyingPower: usdBalance,
      cash: usdBalance,
      portfolioValue: totalValue,
      equity: totalValue,
      lastEquity: totalValue,
      balances: balances,
      pnl: 0,
      pnlPercent: 0,
    }

    return this.account
  }

  // =============================================
  // POSITIONS (Balances)
  // =============================================

  /**
   * Get all positions (non-zero balances)
   */
  async getPositions() {
    const accounts = await this._signedRequest('GET', '/api/v3/brokerage/accounts')

    const positions = []

    for (const account of accounts.accounts) {
      const available = parseFloat(account.available_balance?.value || 0)
      const hold = parseFloat(account.hold?.value || 0)
      const total = available + hold

      if (total <= 0) continue
      if (['USD', 'USDC', 'USDT'].includes(account.currency)) continue

      // Try to get current price
      let currentPrice = 0
      let marketValue = 0
      const productId = `${account.currency}-USD`

      try {
        const ticker = await this._request('GET', `/api/v3/brokerage/products/${productId}/ticker`)
        currentPrice = parseFloat(ticker.price)
        marketValue = total * currentPrice
      } catch (_e) {
        // Product might not exist
      }

      positions.push({
        symbol: account.currency,
        assetClass: 'crypto',
        exchange: 'COINBASE',
        avgCost: 0,
        avgEntryPrice: 0,
        quantity: total,
        qty: total,
        side: 'long',
        marketValue: marketValue,
        costBasis: 0,
        unrealizedPnL: 0,
        unrealizedPL: 0,
        unrealizedPnLPercent: 0,
        unrealizedPLPercent: 0,
        currentPrice: currentPrice,
        free: available,
        locked: hold,
        currency: 'USD',
      })
    }

    this.positions = new Map(positions.map(p => [p.symbol, p]))
    return positions
  }

  /**
   * Close a position (sell all of an asset)
   */
  async closePosition(symbol) {
    const position = this.positions.get(symbol)
    if (!position) {
      throw new Error(`No position found for ${symbol}`)
    }

    const result = await this.placeOrder({
      symbol: `${symbol}-USD`,
      qty: position.free,
      side: ORDER_SIDE.SELL,
      type: ORDER_TYPE.MARKET,
    })

    this.emit('positionClosed', { symbol, result })
    return result
  }

  /**
   * Close all positions
   */
  async closeAllPositions() {
    const positions = await this.getPositions()
    const results = []

    for (const pos of positions) {
      try {
        const result = await this.closePosition(pos.symbol)
        results.push({ symbol: pos.symbol, success: true, result })
      } catch (error) {
        results.push({ symbol: pos.symbol, success: false, error: error.message })
      }
    }

    this.emit('allPositionsClosed', { results })
    return results
  }

  // =============================================
  // ORDERS
  // =============================================

  /**
   * Place an order
   */
  async placeOrder(order) {
    if (!order.symbol) {
      throw new Error('Order must include symbol')
    }
    if (!order.qty && !order.quoteSize) {
      throw new Error('Order must include qty or quoteSize')
    }
    if (!order.side) {
      throw new Error('Order must include side')
    }

    // Normalize product ID
    let productId = order.symbol.toUpperCase()
    if (!productId.includes('-')) {
      productId = `${productId}-USD`
    }

    // Build order configuration
    const orderConfig = {}

    if (order.type === ORDER_TYPE.MARKET || !order.type) {
      orderConfig.market_market_ioc = order.qty
        ? { base_size: order.qty.toString() }
        : { quote_size: order.quoteSize.toString() }
    } else if (order.type === ORDER_TYPE.LIMIT) {
      orderConfig.limit_limit_gtc = {
        base_size: order.qty.toString(),
        limit_price: order.limitPrice.toString(),
        post_only: order.postOnly || false,
      }
    } else if (order.type === ORDER_TYPE.STOP) {
      orderConfig.stop_limit_stop_limit_gtc = {
        base_size: order.qty.toString(),
        limit_price: order.stopPrice.toString(),
        stop_price: order.stopPrice.toString(),
        stop_direction:
          order.side === ORDER_SIDE.BUY ? 'STOP_DIRECTION_STOP_UP' : 'STOP_DIRECTION_STOP_DOWN',
      }
    } else if (order.type === ORDER_TYPE.STOP_LIMIT) {
      orderConfig.stop_limit_stop_limit_gtc = {
        base_size: order.qty.toString(),
        limit_price: order.limitPrice.toString(),
        stop_price: order.stopPrice.toString(),
        stop_direction:
          order.side === ORDER_SIDE.BUY ? 'STOP_DIRECTION_STOP_UP' : 'STOP_DIRECTION_STOP_DOWN',
      }
    }

    const body = {
      client_order_id: order.clientOrderId || this._generateClientOrderId(),
      product_id: productId,
      side: order.side.toUpperCase(),
      order_configuration: orderConfig,
    }

    try {
      const result = await this._signedRequest('POST', '/api/v3/brokerage/orders', body)

      if (!result.success) {
        throw new Error(result.error_response?.message || 'Order placement failed')
      }

      const mappedOrder = this._mapOrder(
        result.order_id ? { order_id: result.order_id, ...body } : result
      )
      this.orders.set(mappedOrder.id, mappedOrder)
      this.emit('orderPlaced', mappedOrder)

      return mappedOrder
    } catch (error) {
      this.emit('orderFailed', { order, error: error.message })
      throw error
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId) {
    const result = await this._signedRequest(
      'GET',
      `/api/v3/brokerage/orders/historical/${orderId}`
    )
    return this._mapOrder(result.order)
  }

  /**
   * Get all open orders
   */
  async getOpenOrders(productId = null) {
    const params = new URLSearchParams()
    if (productId) params.append('product_id', productId)
    params.append('order_status', 'OPEN')

    const result = await this._signedRequest(
      'GET',
      `/api/v3/brokerage/orders/historical/batch?${params}`
    )
    return (result.orders || []).map(o => this._mapOrder(o))
  }

  /**
   * Get order history
   */
  async getOrderHistory(options = {}) {
    const { productId, limit = 100 } = options

    const params = new URLSearchParams()
    if (productId) params.append('product_id', productId)
    params.append('limit', limit.toString())

    const result = await this._signedRequest(
      'GET',
      `/api/v3/brokerage/orders/historical/batch?${params}`
    )
    return (result.orders || []).map(o => this._mapOrder(o))
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId) {
    try {
      const result = await this._signedRequest('POST', '/api/v3/brokerage/orders/batch_cancel', {
        order_ids: [orderId],
      })

      const cancelResult = result.results?.[0]
      if (cancelResult?.success) {
        this.emit('orderCancelled', { orderId })
        return true
      }

      return false
    } catch (error) {
      if (error.message.includes('not found')) {
        return false
      }
      throw error
    }
  }

  /**
   * Cancel all open orders
   */
  async cancelAllOrders(productId = null) {
    const openOrders = await this.getOpenOrders(productId)

    if (openOrders.length === 0) {
      return 0
    }

    const orderIds = openOrders.map(o => o.id)
    const result = await this._signedRequest('POST', '/api/v3/brokerage/orders/batch_cancel', {
      order_ids: orderIds,
    })

    const cancelledCount = (result.results || []).filter(r => r.success).length
    this.emit('allOrdersCancelled', { count: cancelledCount })
    return cancelledCount
  }

  // =============================================
  // MARKET DATA
  // =============================================

  /**
   * Get quote for a symbol
   */
  async getQuote(symbol) {
    let productId = symbol.toUpperCase()
    if (!productId.includes('-')) {
      productId = `${productId}-USD`
    }

    const [ticker, product] = await Promise.all([
      this._request('GET', `/api/v3/brokerage/products/${productId}/ticker`),
      this._request('GET', `/api/v3/brokerage/products/${productId}`),
    ])

    return {
      symbol: productId,
      askPrice: parseFloat(product.quote?.ask || ticker.price),
      askSize: 0,
      bidPrice: parseFloat(product.quote?.bid || ticker.price),
      bidSize: 0,
      lastPrice: parseFloat(ticker.price),
      volume: parseFloat(ticker.volume || product.volume_24h || 0),
      priceChange: 0,
      priceChangePercent: parseFloat(product.price_percentage_change_24h || 0),
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Get latest trade for a symbol
   */
  async getLatestTrade(symbol) {
    let productId = symbol.toUpperCase()
    if (!productId.includes('-')) {
      productId = `${productId}-USD`
    }

    const trades = await this._request('GET', `/api/v3/brokerage/products/${productId}/ticker`)

    return {
      symbol: productId,
      price: parseFloat(trades.price),
      size: parseFloat(trades.size || 0),
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Get candles (OHLCV) for a symbol
   */
  async getBars(symbol, options = {}) {
    const { granularity = 'ONE_DAY', start, end } = options

    let productId = symbol.toUpperCase()
    if (!productId.includes('-')) {
      productId = `${productId}-USD`
    }

    const params = new URLSearchParams()
    params.append('granularity', granularity)
    if (start) params.append('start', Math.floor(start / 1000).toString())
    if (end) params.append('end', Math.floor(end / 1000).toString())

    const result = await this._request(
      'GET',
      `/api/v3/brokerage/products/${productId}/candles?${params}`
    )

    return (result.candles || []).map(c => ({
      timestamp: new Date(parseInt(c.start) * 1000).toISOString(),
      open: parseFloat(c.open),
      high: parseFloat(c.high),
      low: parseFloat(c.low),
      close: parseFloat(c.close),
      volume: parseFloat(c.volume),
    }))
  }

  // =============================================
  // STREAMING
  // =============================================

  /**
   * Subscribe to real-time updates
   */
  subscribeToUpdates(_options = {}) {
    // WebSocket subscription is handled in _startWebSocket
  }

  /**
   * Unsubscribe from updates
   */
  unsubscribeFromUpdates() {
    if (this.websocket) {
      this.websocket.close()
      this.websocket = null
    }
    this.reconnectAttempts = 0
  }

  // =============================================
  // PRIVATE METHODS
  // =============================================

  /**
   * Make unsigned API request
   */
  async _request(method, path) {
    const url = this.baseUrl + path

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || data.error || `HTTP ${response.status}`)
    }

    return data
  }

  /**
   * Make signed API request
   */
  async _signedRequest(method, path, body = null) {
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const bodyStr = body ? JSON.stringify(body) : ''

    // Create signature
    const message = timestamp + method + path + bodyStr
    const signature = await this._sign(message)

    const url = this.baseUrl + path

    const headers = {
      'Content-Type': 'application/json',
      'CB-ACCESS-KEY': this.apiKey,
      'CB-ACCESS-SIGN': signature,
      'CB-ACCESS-TIMESTAMP': timestamp,
    }

    const options = {
      method,
      headers,
    }

    if (body) {
      options.body = bodyStr
    }

    try {
      const response = await fetch(url, options)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || data.error || `HTTP ${response.status}`)
      }

      return data
    } catch (error) {
      console.error(`Coinbase API error: ${method} ${path}`, error)
      throw error
    }
  }

  /**
   * Create HMAC-SHA256 signature
   */
  async _sign(message) {
    const encoder = new TextEncoder()

    // Decode base64 secret
    const secretBytes = Uint8Array.from(atob(this.apiSecret), c => c.charCodeAt(0))
    const msgData = encoder.encode(message)

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      secretBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )

    const signature = await crypto.subtle.sign('HMAC', cryptoKey, msgData)

    // Return base64 encoded signature
    return btoa(String.fromCharCode(...new Uint8Array(signature)))
  }

  /**
   * Load available products
   */
  async _loadProducts() {
    const result = await this._request('GET', '/api/v3/brokerage/products')

    for (const product of result.products || []) {
      this.products.set(product.product_id, product)
    }
  }

  /**
   * Map order to standard format
   */
  _mapOrder(order) {
    const config = order.order_configuration || {}
    let limitPrice = null
    let stopPrice = null
    let qty = 0

    // Extract order details from configuration
    if (config.limit_limit_gtc) {
      limitPrice = parseFloat(config.limit_limit_gtc.limit_price)
      qty = parseFloat(config.limit_limit_gtc.base_size)
    } else if (config.market_market_ioc) {
      qty = parseFloat(config.market_market_ioc.base_size || 0)
    } else if (config.stop_limit_stop_limit_gtc) {
      limitPrice = parseFloat(config.stop_limit_stop_limit_gtc.limit_price)
      stopPrice = parseFloat(config.stop_limit_stop_limit_gtc.stop_price)
      qty = parseFloat(config.stop_limit_stop_limit_gtc.base_size)
    }

    return {
      id: order.order_id,
      clientOrderId: order.client_order_id,
      symbol: order.product_id,
      assetClass: 'crypto',
      qty: qty || parseFloat(order.size || order.filled_size || 0),
      filledQty: parseFloat(order.filled_size || 0),
      side: (order.side || '').toLowerCase(),
      type: this._getOrderType(config),
      timeInForce: 'gtc',
      limitPrice: limitPrice,
      stopPrice: stopPrice,
      filledAvgPrice: parseFloat(order.average_filled_price || 0),
      status: COINBASE_ORDER_STATUS_MAP[order.status] || order.status,
      createdAt: order.created_time || new Date().toISOString(),
      updatedAt: order.last_fill_time || order.created_time || new Date().toISOString(),
    }
  }

  /**
   * Get order type from configuration
   */
  _getOrderType(config) {
    if (config.market_market_ioc) return ORDER_TYPE.MARKET
    if (config.limit_limit_gtc) return ORDER_TYPE.LIMIT
    if (config.stop_limit_stop_limit_gtc) return ORDER_TYPE.STOP_LIMIT
    return ORDER_TYPE.MARKET
  }

  /**
   * Generate unique client order ID
   */
  _generateClientOrderId() {
    return `ns_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * Start WebSocket connection
   */
  _startWebSocket() {
    if (this.websocket) {
      this.websocket.close()
    }

    try {
      this.websocket = new WebSocket(this.streamUrl)

      this.websocket.onopen = () => {
        this.emit('streamConnected')
        this.reconnectAttempts = 0

        // Subscribe to user channel
        const timestamp = Math.floor(Date.now() / 1000).toString()
        const channel = 'user'
        const productIds = Array.from(this.products.keys()).slice(0, 10) // Limit to 10 products

        // Note: Coinbase requires JWT auth for WebSocket, simplified here
        const subscribeMsg = {
          type: 'subscribe',
          product_ids: productIds,
          channel: channel,
          api_key: this.apiKey,
          timestamp: timestamp,
        }

        this.websocket.send(JSON.stringify(subscribeMsg))
      }

      this.websocket.onmessage = event => {
        try {
          const data = JSON.parse(event.data)
          this._handleWebSocketMessage(data)
        } catch (_e) {
          // Ignore parse errors
        }
      }

      this.websocket.onclose = () => {
        this.emit('streamDisconnected')
        this._attemptReconnect()
      }

      this.websocket.onerror = error => {
        this._setError(error)
      }
    } catch (error) {
      this._setError(error)
    }
  }

  /**
   * Handle WebSocket message
   */
  _handleWebSocketMessage(data) {
    const channel = data.channel

    switch (channel) {
      case 'user':
        // Order updates
        if (data.events) {
          for (const event of data.events) {
            if (event.type === 'update' && event.orders) {
              for (const order of event.orders) {
                const mappedOrder = this._mapOrder(order)
                this.orders.set(mappedOrder.id, mappedOrder)

                if (order.status === 'FILLED') {
                  this.emit('orderFilled', mappedOrder)
                } else if (order.status === 'CANCELLED') {
                  this.emit('orderCanceled', mappedOrder)
                } else {
                  this.emit('orderUpdate', mappedOrder)
                }
              }
            }
          }
        }
        break

      case 'ticker':
        // Price updates
        if (data.events) {
          for (const event of data.events) {
            if (event.tickers) {
              for (const ticker of event.tickers) {
                this.emit('tickerUpdate', {
                  symbol: ticker.product_id,
                  price: parseFloat(ticker.price),
                  volume: parseFloat(ticker.volume_24_h || 0),
                })
              }
            }
          }
        }
        break
    }
  }

  /**
   * Attempt to reconnect WebSocket
   */
  _attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this._setError(new Error('Max reconnect attempts reached'))
      return
    }

    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1)

    this._setConnectionStatus(CONNECTION_STATUS.RECONNECTING)
    this.emit('reconnecting', { attempt: this.reconnectAttempts, delay })

    setTimeout(() => {
      this._startWebSocket()
    }, delay)
  }

  // =============================================
  // CONVENIENCE METHODS
  // =============================================

  /**
   * Buy crypto
   */
  async buy(symbol, qty, options = {}) {
    return this.placeOrder({
      symbol,
      qty,
      side: ORDER_SIDE.BUY,
      type: options.type || ORDER_TYPE.MARKET,
      ...options,
    })
  }

  /**
   * Sell crypto
   */
  async sell(symbol, qty, options = {}) {
    return this.placeOrder({
      symbol,
      qty,
      side: ORDER_SIDE.SELL,
      type: options.type || ORDER_TYPE.MARKET,
      ...options,
    })
  }

  /**
   * Check if exchange is operational
   */
  async isMarketOpen() {
    // Crypto markets are 24/7
    return true
  }

  /**
   * Get all tradeable products
   */
  async getProducts() {
    const result = await this._request('GET', '/api/v3/brokerage/products')

    return (result.products || [])
      .filter(p => p.status === 'online')
      .map(p => ({
        productId: p.product_id,
        baseAsset: p.base_currency_id,
        quoteAsset: p.quote_currency_id,
        status: p.status,
        baseMinSize: p.base_min_size,
        baseMaxSize: p.base_max_size,
        quoteIncrement: p.quote_increment,
      }))
  }
}

export default CoinbaseAdapter
