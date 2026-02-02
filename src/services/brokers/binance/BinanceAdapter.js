/**
 * Binance Crypto Exchange Adapter
 *
 * Implements the BrokerAdapter interface for Binance.
 * Supports spot trading via Binance's REST and WebSocket APIs.
 *
 * Features:
 * - API key authentication with HMAC-SHA256 signing
 * - Real-time position and order updates via WebSocket
 * - Support for all crypto pairs on Binance
 * - Spot and margin trading (spot only in this implementation)
 *
 * Note: Binance.US users should use the appropriate endpoint.
 */

import {
  BrokerAdapter,
  CONNECTION_STATUS,
  ORDER_STATUS,
  ORDER_SIDE,
  ORDER_TYPE,
  TIME_IN_FORCE,
} from '../base/BrokerAdapter'

// Binance API endpoints
const BINANCE_ENDPOINTS = {
  // Main Binance (international)
  main: {
    rest: 'https://api.binance.com',
    stream: 'wss://stream.binance.com:9443/ws',
  },
  // Binance.US (US users)
  us: {
    rest: 'https://api.binance.us',
    stream: 'wss://stream.binance.us:9443/ws',
  },
  // Testnet (paper trading)
  testnet: {
    rest: 'https://testnet.binance.vision',
    stream: 'wss://testnet.binance.vision/ws',
  },
}

// Map Binance order status to standard status
const BINANCE_ORDER_STATUS_MAP = {
  NEW: ORDER_STATUS.OPEN,
  PARTIALLY_FILLED: ORDER_STATUS.PARTIAL,
  FILLED: ORDER_STATUS.FILLED,
  CANCELED: ORDER_STATUS.CANCELLED,
  PENDING_CANCEL: ORDER_STATUS.PENDING,
  REJECTED: ORDER_STATUS.REJECTED,
  EXPIRED: ORDER_STATUS.CANCELLED,
}

// Map order types
const BINANCE_ORDER_TYPE_MAP = {
  MARKET: ORDER_TYPE.MARKET,
  LIMIT: ORDER_TYPE.LIMIT,
  STOP_LOSS: ORDER_TYPE.STOP,
  STOP_LOSS_LIMIT: ORDER_TYPE.STOP_LIMIT,
  TAKE_PROFIT: ORDER_TYPE.LIMIT,
  TAKE_PROFIT_LIMIT: ORDER_TYPE.STOP_LIMIT,
}

/**
 * Binance Crypto Exchange Adapter
 */
export class BinanceAdapter extends BrokerAdapter {
  constructor(options = {}) {
    super('Binance')
    this.apiKey = null
    this.secretKey = null
    this.baseUrl = null
    this.streamUrl = null
    this.websocket = null
    this.listenKey = null
    this.listenKeyInterval = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 1000
    this.isPaper = options.paper !== false // Default to testnet/paper
    this.isUS = options.us === true // Use Binance.US
    this.exchangeInfo = null
  }

  // =============================================
  // AUTHENTICATION
  // =============================================

  /**
   * Authenticate with Binance
   * @param {Object} credentials - { apiKey, secretKey, paper?: boolean, us?: boolean }
   */
  async authenticate(credentials) {
    const { apiKey, secretKey, paper = true, us = false } = credentials

    if (!apiKey || !secretKey) {
      throw new Error('API key and secret key are required')
    }

    this._setConnectionStatus(CONNECTION_STATUS.CONNECTING)
    this.apiKey = apiKey
    this.secretKey = secretKey
    this.isPaper = paper
    this.isUS = us

    // Select appropriate endpoints
    let endpoints
    if (paper) {
      endpoints = BINANCE_ENDPOINTS.testnet
    } else if (us) {
      endpoints = BINANCE_ENDPOINTS.us
    } else {
      endpoints = BINANCE_ENDPOINTS.main
    }

    this.baseUrl = endpoints.rest
    this.streamUrl = endpoints.stream

    try {
      // Test connection and verify credentials
      const accountInfo = await this._signedRequest('GET', '/api/v3/account')

      // Store exchange info for symbol validation
      await this._loadExchangeInfo()

      // Calculate account value
      const balances = accountInfo.balances.filter(
        b => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0
      )

      // Get USDT value of account (simplified)
      let totalValue = 0
      const usdtBalance = accountInfo.balances.find(b => b.asset === 'USDT')
      if (usdtBalance) {
        totalValue = parseFloat(usdtBalance.free) + parseFloat(usdtBalance.locked)
      }

      this.account = {
        id: accountInfo.uid?.toString() || 'binance-account',
        accountNumber: accountInfo.uid?.toString() || 'binance-account',
        status: accountInfo.canTrade ? 'active' : 'restricted',
        currency: 'USDT',
        buyingPower: parseFloat(usdtBalance?.free || 0),
        cash: parseFloat(usdtBalance?.free || 0) + parseFloat(usdtBalance?.locked || 0),
        portfolioValue: totalValue,
        equity: totalValue,
        lastEquity: totalValue,
        canTrade: accountInfo.canTrade,
        canWithdraw: accountInfo.canWithdraw,
        canDeposit: accountInfo.canDeposit,
        updateTime: accountInfo.updateTime,
        accountType: accountInfo.accountType,
        balances: balances.map(b => ({
          asset: b.asset,
          free: parseFloat(b.free),
          locked: parseFloat(b.locked),
        })),
      }

      // Start user data stream for real-time updates
      await this._startUserDataStream()

      this._setConnectionStatus(CONNECTION_STATUS.CONNECTED)
      this.emit('authenticated', { account: this.account, paper: this.isPaper })

      return {
        success: true,
        account: this.account,
      }
    } catch (error) {
      this._setConnectionStatus(CONNECTION_STATUS.ERROR)
      this._setError(error)

      if (error.message.includes('-2015')) {
        throw new Error(
          'Invalid API key or permissions. Ensure your API key has spot trading enabled.'
        )
      }

      throw new Error(`Authentication failed: ${error.message}`)
    }
  }

  /**
   * Disconnect from Binance
   */
  async disconnect() {
    await this._stopUserDataStream()
    this.unsubscribeFromUpdates()
    this.apiKey = null
    this.secretKey = null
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
    const accountInfo = await this._signedRequest('GET', '/api/v3/account')

    const balances = accountInfo.balances.filter(
      b => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0
    )

    // Get USDT value
    const usdtBalance = accountInfo.balances.find(b => b.asset === 'USDT')
    const totalUSDT = parseFloat(usdtBalance?.free || 0) + parseFloat(usdtBalance?.locked || 0)

    this.account = {
      id: accountInfo.uid?.toString() || 'binance-account',
      accountNumber: accountInfo.uid?.toString() || 'binance-account',
      status: accountInfo.canTrade ? 'active' : 'restricted',
      currency: 'USDT',
      buyingPower: parseFloat(usdtBalance?.free || 0),
      cash: totalUSDT,
      portfolioValue: totalUSDT,
      equity: totalUSDT,
      lastEquity: totalUSDT,
      canTrade: accountInfo.canTrade,
      canWithdraw: accountInfo.canWithdraw,
      canDeposit: accountInfo.canDeposit,
      updateTime: accountInfo.updateTime,
      accountType: accountInfo.accountType,
      balances: balances.map(b => ({
        asset: b.asset,
        free: parseFloat(b.free),
        locked: parseFloat(b.locked),
      })),
      pnl: 0,
      pnlPercent: 0,
    }

    return this.account
  }

  // =============================================
  // POSITIONS (Balances for spot trading)
  // =============================================

  /**
   * Get all positions (non-zero balances)
   */
  async getPositions() {
    const accountInfo = await this._signedRequest('GET', '/api/v3/account')

    const positions = []

    for (const balance of accountInfo.balances) {
      const free = parseFloat(balance.free)
      const locked = parseFloat(balance.locked)
      const total = free + locked

      if (total <= 0) continue
      if (balance.asset === 'USDT' || balance.asset === 'USD' || balance.asset === 'BUSD') continue

      // Try to get current price
      let currentPrice = 0
      let marketValue = 0
      try {
        const ticker = await this._request(
          'GET',
          `/api/v3/ticker/price?symbol=${balance.asset}USDT`
        )
        currentPrice = parseFloat(ticker.price)
        marketValue = total * currentPrice
      } catch (_e) {
        // Symbol might not have USDT pair
      }

      positions.push({
        symbol: balance.asset,
        assetClass: 'crypto',
        exchange: 'BINANCE',
        avgCost: 0, // Binance doesn't track cost basis
        avgEntryPrice: 0,
        quantity: total,
        qty: total,
        side: 'long', // Spot is always long
        marketValue: marketValue,
        costBasis: 0,
        unrealizedPnL: 0, // Would need cost basis to calculate
        unrealizedPL: 0,
        unrealizedPnLPercent: 0,
        unrealizedPLPercent: 0,
        currentPrice: currentPrice,
        free: free,
        locked: locked,
        currency: 'USDT',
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

    // Sell all free balance at market
    const result = await this.placeOrder({
      symbol: `${symbol}USDT`,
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
    // Validate order
    if (!order.symbol) {
      throw new Error('Order must include symbol')
    }
    if (!order.qty && !order.quoteOrderQty) {
      throw new Error('Order must include qty or quoteOrderQty')
    }
    if (!order.side) {
      throw new Error('Order must include side')
    }

    // Normalize symbol (ensure it has quote asset)
    let symbol = order.symbol.toUpperCase()
    if (!symbol.endsWith('USDT') && !symbol.endsWith('BTC') && !symbol.endsWith('ETH')) {
      symbol = symbol + 'USDT'
    }

    // Build Binance order params
    const params = {
      symbol: symbol,
      side: order.side.toUpperCase(),
      type: this._mapOrderType(order.type || ORDER_TYPE.MARKET),
    }

    // Quantity
    if (order.qty) {
      params.quantity = this._formatQuantity(symbol, order.qty)
    } else if (order.quoteOrderQty) {
      params.quoteOrderQty = order.quoteOrderQty.toString()
    }

    // Time in force (required for limit orders)
    if (
      params.type === 'LIMIT' ||
      params.type === 'STOP_LOSS_LIMIT' ||
      params.type === 'TAKE_PROFIT_LIMIT'
    ) {
      params.timeInForce = this._mapTimeInForce(order.timeInForce || TIME_IN_FORCE.GTC)
    }

    // Limit price
    if (order.type === ORDER_TYPE.LIMIT || order.type === ORDER_TYPE.STOP_LIMIT) {
      if (!order.limitPrice) {
        throw new Error('Limit price required for limit orders')
      }
      params.price = this._formatPrice(symbol, order.limitPrice)
    }

    // Stop price
    if (order.type === ORDER_TYPE.STOP || order.type === ORDER_TYPE.STOP_LIMIT) {
      if (!order.stopPrice) {
        throw new Error('Stop price required for stop orders')
      }
      params.stopPrice = this._formatPrice(symbol, order.stopPrice)
    }

    // Client order ID
    if (order.clientOrderId) {
      params.newClientOrderId = order.clientOrderId
    }

    try {
      const result = await this._signedRequest('POST', '/api/v3/order', params)

      const mappedOrder = this._mapOrder(result)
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
  async getOrder(orderId, symbol) {
    if (!symbol) {
      throw new Error('Symbol is required to get order on Binance')
    }

    const order = await this._signedRequest('GET', '/api/v3/order', {
      symbol: symbol.toUpperCase(),
      orderId: orderId,
    })

    return this._mapOrder(order)
  }

  /**
   * Get all open orders
   */
  async getOpenOrders(symbol = null) {
    const params = symbol ? { symbol: symbol.toUpperCase() } : {}
    const orders = await this._signedRequest('GET', '/api/v3/openOrders', params)

    return orders.map(o => this._mapOrder(o))
  }

  /**
   * Get order history
   */
  async getOrderHistory(options = {}) {
    const { symbol, limit = 100 } = options

    if (!symbol) {
      // Binance requires symbol for order history
      // Get orders for common pairs
      const allOrders = []
      const commonPairs = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT']

      for (const pair of commonPairs) {
        try {
          const orders = await this._signedRequest('GET', '/api/v3/allOrders', {
            symbol: pair,
            limit: Math.floor(limit / commonPairs.length),
          })
          allOrders.push(...orders.map(o => this._mapOrder(o)))
        } catch (_e) {
          // Symbol might not exist
        }
      }

      return allOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    }

    const orders = await this._signedRequest('GET', '/api/v3/allOrders', {
      symbol: symbol.toUpperCase(),
      limit,
    })

    return orders.map(o => this._mapOrder(o))
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId, symbol) {
    if (!symbol) {
      throw new Error('Symbol is required to cancel order on Binance')
    }

    try {
      await this._signedRequest('DELETE', '/api/v3/order', {
        symbol: symbol.toUpperCase(),
        orderId: orderId,
      })
      this.emit('orderCancelled', { orderId, symbol })
      return true
    } catch (error) {
      if (error.message.includes('-2011')) {
        return false // Order not found
      }
      throw error
    }
  }

  /**
   * Cancel all open orders for a symbol
   */
  async cancelAllOrders(symbol = null) {
    if (symbol) {
      await this._signedRequest('DELETE', '/api/v3/openOrders', {
        symbol: symbol.toUpperCase(),
      })
      this.emit('allOrdersCancelled', { symbol })
      return true
    }

    // Cancel all orders for all symbols
    const openOrders = await this.getOpenOrders()
    let cancelledCount = 0

    for (const order of openOrders) {
      try {
        await this.cancelOrder(order.id, order.symbol)
        cancelledCount++
      } catch (e) {
        console.error(`Failed to cancel order ${order.id}:`, e)
      }
    }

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
    // Normalize symbol
    let pair = symbol.toUpperCase()
    if (!pair.endsWith('USDT') && !pair.endsWith('BTC')) {
      pair = pair + 'USDT'
    }

    const [ticker, bookTicker] = await Promise.all([
      this._request('GET', `/api/v3/ticker/24hr?symbol=${pair}`),
      this._request('GET', `/api/v3/ticker/bookTicker?symbol=${pair}`),
    ])

    return {
      symbol: pair,
      askPrice: parseFloat(bookTicker.askPrice),
      askSize: parseFloat(bookTicker.askQty),
      bidPrice: parseFloat(bookTicker.bidPrice),
      bidSize: parseFloat(bookTicker.bidQty),
      lastPrice: parseFloat(ticker.lastPrice),
      volume: parseFloat(ticker.volume),
      quoteVolume: parseFloat(ticker.quoteVolume),
      priceChange: parseFloat(ticker.priceChange),
      priceChangePercent: parseFloat(ticker.priceChangePercent),
      high: parseFloat(ticker.highPrice),
      low: parseFloat(ticker.lowPrice),
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Get latest trade for a symbol
   */
  async getLatestTrade(symbol) {
    let pair = symbol.toUpperCase()
    if (!pair.endsWith('USDT') && !pair.endsWith('BTC')) {
      pair = pair + 'USDT'
    }

    const trades = await this._request('GET', `/api/v3/trades?symbol=${pair}&limit=1`)

    if (!trades || trades.length === 0) {
      throw new Error(`No trades found for ${pair}`)
    }

    const trade = trades[0]
    return {
      symbol: pair,
      price: parseFloat(trade.price),
      size: parseFloat(trade.qty),
      time: trade.time,
      timestamp: new Date(trade.time).toISOString(),
    }
  }

  /**
   * Get klines (OHLCV) for a symbol
   */
  async getBars(symbol, options = {}) {
    const { interval = '1d', limit = 100, startTime, endTime } = options

    let pair = symbol.toUpperCase()
    if (!pair.endsWith('USDT') && !pair.endsWith('BTC')) {
      pair = pair + 'USDT'
    }

    const params = new URLSearchParams({
      symbol: pair,
      interval: interval,
      limit: limit.toString(),
    })

    if (startTime) params.append('startTime', startTime.toString())
    if (endTime) params.append('endTime', endTime.toString())

    const klines = await this._request('GET', `/api/v3/klines?${params}`)

    return klines.map(k => ({
      timestamp: new Date(k[0]).toISOString(),
      open: parseFloat(k[1]),
      high: parseFloat(k[2]),
      low: parseFloat(k[3]),
      close: parseFloat(k[4]),
      volume: parseFloat(k[5]),
      closeTime: new Date(k[6]).toISOString(),
      quoteVolume: parseFloat(k[7]),
      trades: k[8],
    }))
  }

  // =============================================
  // STREAMING
  // =============================================

  /**
   * Subscribe to real-time updates
   */
  subscribeToUpdates(_options = {}) {
    if (this.websocket) {
      this.unsubscribeFromUpdates()
    }

    if (!this.listenKey) {
      console.warn('No listen key available. Call authenticate() first.')
      return
    }

    try {
      this.websocket = new WebSocket(`${this.streamUrl}/${this.listenKey}`)

      this.websocket.onopen = () => {
        this.emit('streamConnected')
        this.reconnectAttempts = 0
      }

      this.websocket.onmessage = event => {
        try {
          const data = JSON.parse(event.data)
          this._handleStreamMessage(data)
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
  async _request(method, path, body = null) {
    const url = this.baseUrl + path

    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    }

    if (this.apiKey) {
      options.headers['X-MBX-APIKEY'] = this.apiKey
    }

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body)
    }

    try {
      const response = await fetch(url, options)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.msg || data.message || `HTTP ${response.status}`)
      }

      return data
    } catch (error) {
      console.error(`Binance API error: ${method} ${path}`, error)
      throw error
    }
  }

  /**
   * Make signed API request (requires authentication)
   */
  async _signedRequest(method, path, params = {}) {
    if (!this.apiKey || !this.secretKey) {
      throw new Error('Not authenticated')
    }

    // Add timestamp
    params.timestamp = Date.now()

    // Create query string
    const queryString = Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&')

    // Sign the request
    const signature = await this._sign(queryString)
    const signedQuery = `${queryString}&signature=${signature}`

    const url =
      method === 'GET' || method === 'DELETE'
        ? `${this.baseUrl}${path}?${signedQuery}`
        : `${this.baseUrl}${path}?${signedQuery}`

    const options = {
      method,
      headers: {
        'X-MBX-APIKEY': this.apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }

    try {
      const response = await fetch(url, options)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.msg || data.message || `HTTP ${response.status}`)
      }

      return data
    } catch (error) {
      console.error(`Binance signed API error: ${method} ${path}`, error)
      throw error
    }
  }

  /**
   * Create HMAC-SHA256 signature
   */
  async _sign(message) {
    const encoder = new TextEncoder()
    const keyData = encoder.encode(this.secretKey)
    const msgData = encoder.encode(message)

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )

    const signature = await crypto.subtle.sign('HMAC', cryptoKey, msgData)
    return Array.from(new Uint8Array(signature))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }

  /**
   * Load exchange info for symbol formatting
   */
  async _loadExchangeInfo() {
    this.exchangeInfo = await this._request('GET', '/api/v3/exchangeInfo')
  }

  /**
   * Get symbol info from exchange info
   */
  _getSymbolInfo(symbol) {
    if (!this.exchangeInfo) return null
    return this.exchangeInfo.symbols.find(s => s.symbol === symbol)
  }

  /**
   * Format quantity according to symbol's lot size filter
   */
  _formatQuantity(symbol, qty) {
    const symbolInfo = this._getSymbolInfo(symbol)
    if (!symbolInfo) return qty.toString()

    const lotSizeFilter = symbolInfo.filters.find(f => f.filterType === 'LOT_SIZE')
    if (!lotSizeFilter) return qty.toString()

    const stepSize = parseFloat(lotSizeFilter.stepSize)
    const precision = Math.round(-Math.log10(stepSize))

    return parseFloat(qty).toFixed(Math.max(0, precision))
  }

  /**
   * Format price according to symbol's price filter
   */
  _formatPrice(symbol, price) {
    const symbolInfo = this._getSymbolInfo(symbol)
    if (!symbolInfo) return price.toString()

    const priceFilter = symbolInfo.filters.find(f => f.filterType === 'PRICE_FILTER')
    if (!priceFilter) return price.toString()

    const tickSize = parseFloat(priceFilter.tickSize)
    const precision = Math.round(-Math.log10(tickSize))

    return parseFloat(price).toFixed(Math.max(0, precision))
  }

  /**
   * Map order to standard format
   */
  _mapOrder(order) {
    return {
      id: order.orderId?.toString(),
      clientOrderId: order.clientOrderId,
      symbol: order.symbol,
      assetClass: 'crypto',
      qty: parseFloat(order.origQty),
      filledQty: parseFloat(order.executedQty),
      side: order.side?.toLowerCase(),
      type: BINANCE_ORDER_TYPE_MAP[order.type] || order.type,
      timeInForce: order.timeInForce,
      limitPrice: order.price ? parseFloat(order.price) : null,
      stopPrice: order.stopPrice ? parseFloat(order.stopPrice) : null,
      filledAvgPrice: order.avgPrice ? parseFloat(order.avgPrice) : null,
      status: BINANCE_ORDER_STATUS_MAP[order.status] || order.status,
      createdAt: order.time ? new Date(order.time).toISOString() : new Date().toISOString(),
      updatedAt: order.updateTime
        ? new Date(order.updateTime).toISOString()
        : new Date().toISOString(),
    }
  }

  /**
   * Map order type to Binance format
   */
  _mapOrderType(type) {
    const typeMap = {
      [ORDER_TYPE.MARKET]: 'MARKET',
      [ORDER_TYPE.LIMIT]: 'LIMIT',
      [ORDER_TYPE.STOP]: 'STOP_LOSS',
      [ORDER_TYPE.STOP_LIMIT]: 'STOP_LOSS_LIMIT',
    }
    return typeMap[type] || 'MARKET'
  }

  /**
   * Map time in force to Binance format
   */
  _mapTimeInForce(tif) {
    const tifMap = {
      [TIME_IN_FORCE.DAY]: 'GTC', // Binance doesn't have DAY
      [TIME_IN_FORCE.GTC]: 'GTC',
      [TIME_IN_FORCE.IOC]: 'IOC',
      [TIME_IN_FORCE.FOK]: 'FOK',
    }
    return tifMap[tif] || 'GTC'
  }

  /**
   * Start user data stream
   */
  async _startUserDataStream() {
    try {
      // Get listen key
      const result = await this._request('POST', '/api/v3/userDataStream')
      this.listenKey = result.listenKey

      // Keep-alive every 30 minutes
      this.listenKeyInterval = setInterval(
        async () => {
          try {
            await this._request('PUT', `/api/v3/userDataStream?listenKey=${this.listenKey}`)
          } catch (e) {
            console.error('Failed to refresh listen key:', e)
          }
        },
        30 * 60 * 1000
      )

      // Start WebSocket
      this.subscribeToUpdates()
    } catch (error) {
      console.error('Failed to start user data stream:', error)
    }
  }

  /**
   * Stop user data stream
   */
  async _stopUserDataStream() {
    if (this.listenKeyInterval) {
      clearInterval(this.listenKeyInterval)
      this.listenKeyInterval = null
    }

    if (this.listenKey) {
      try {
        await this._request('DELETE', `/api/v3/userDataStream?listenKey=${this.listenKey}`)
      } catch (_e) {
        // Ignore errors
      }
      this.listenKey = null
    }
  }

  /**
   * Handle WebSocket stream message
   */
  _handleStreamMessage(data) {
    const eventType = data.e

    switch (eventType) {
      case 'executionReport': {
        // Order update
        const order = {
          orderId: data.i,
          clientOrderId: data.c,
          symbol: data.s,
          side: data.S,
          type: data.o,
          timeInForce: data.f,
          origQty: data.q,
          price: data.p,
          executedQty: data.z,
          status: data.X,
          time: data.T,
          updateTime: data.E,
        }
        const mappedOrder = this._mapOrder(order)
        this.orders.set(mappedOrder.id, mappedOrder)

        if (data.X === 'FILLED') {
          this.emit('orderFilled', mappedOrder)
        } else if (data.X === 'CANCELED') {
          this.emit('orderCanceled', mappedOrder)
        } else if (data.X === 'NEW') {
          this.emit('orderNew', mappedOrder)
        } else {
          this.emit('orderUpdate', mappedOrder)
        }
        break
      }

      case 'outboundAccountPosition': {
        // Account balance update
        const balances = data.B.map(b => ({
          asset: b.a,
          free: parseFloat(b.f),
          locked: parseFloat(b.l),
        }))
        this.emit('accountUpdate', { balances })
        break
      }

      case 'balanceUpdate':
        // Balance update
        this.emit('balanceUpdate', {
          asset: data.a,
          delta: parseFloat(data.d),
          clearTime: data.T,
        })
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
      this.subscribeToUpdates()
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
   * Get server time
   */
  async getServerTime() {
    const result = await this._request('GET', '/api/v3/time')
    return new Date(result.serverTime)
  }

  /**
   * Check if exchange is operational
   */
  async isMarketOpen() {
    // Crypto markets are 24/7
    return true
  }

  /**
   * Get all tradeable symbols
   */
  async getSymbols() {
    if (!this.exchangeInfo) {
      await this._loadExchangeInfo()
    }

    return this.exchangeInfo.symbols
      .filter(s => s.status === 'TRADING')
      .map(s => ({
        symbol: s.symbol,
        baseAsset: s.baseAsset,
        quoteAsset: s.quoteAsset,
        status: s.status,
      }))
  }
}

export default BinanceAdapter
