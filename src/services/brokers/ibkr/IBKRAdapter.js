/**
 * Interactive Brokers (IBKR) Adapter
 *
 * Implements the BrokerAdapter interface for Interactive Brokers.
 * Uses the Client Portal API for web-based trading access.
 *
 * Features:
 * - Client Portal Gateway authentication
 * - Real-time position and order updates
 * - Support for stocks, options, futures, forex
 * - Bracket and conditional orders
 *
 * Note: IBKR requires the Client Portal Gateway to be running locally.
 * Download from: https://www.interactivebrokers.com/en/index.php?f=5041
 */

import {
  BrokerAdapter,
  CONNECTION_STATUS,
  ORDER_STATUS,
  ORDER_SIDE,
  ORDER_TYPE,
  TIME_IN_FORCE,
} from '../base/BrokerAdapter'

// ORDER_STATUS is used in IBKR_ORDER_STATUS_MAP

// IBKR Client Portal API endpoints
const IBKR_ENDPOINTS = {
  // Client Portal Gateway runs locally by default
  gateway: 'https://localhost:5000',
  // Paper trading gateway (if configured separately)
  paperGateway: 'https://localhost:5000',
}

// Map IBKR order status to standard status
const IBKR_ORDER_STATUS_MAP = {
  Submitted: ORDER_STATUS.OPEN,
  Filled: ORDER_STATUS.FILLED,
  Cancelled: ORDER_STATUS.CANCELLED,
  Inactive: ORDER_STATUS.PENDING,
  PendingSubmit: ORDER_STATUS.PENDING,
  PendingCancel: ORDER_STATUS.PENDING,
  PreSubmitted: ORDER_STATUS.PENDING,
  ApiPending: ORDER_STATUS.PENDING,
  ApiCancelled: ORDER_STATUS.CANCELLED,
  Error: ORDER_STATUS.REJECTED,
}

// Map IBKR order types
const IBKR_ORDER_TYPE_MAP = {
  MKT: ORDER_TYPE.MARKET,
  LMT: ORDER_TYPE.LIMIT,
  STP: ORDER_TYPE.STOP,
  'STP LMT': ORDER_TYPE.STOP_LIMIT,
  MIT: ORDER_TYPE.MARKET, // Market if touched
}

/**
 * Interactive Brokers Adapter
 */
export class IBKRAdapter extends BrokerAdapter {
  constructor(options = {}) {
    super('Interactive Brokers')
    this.gatewayUrl = options.gatewayUrl || IBKR_ENDPOINTS.gateway
    this.isPaper = options.paper !== false // Default to paper trading
    this.accountId = null
    this.sessionId = null
    this.websocket = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 1000
    this.tickleInterval = null
    this.ssoToken = null
  }

  // =============================================
  // AUTHENTICATION
  // =============================================

  /**
   * Authenticate with IBKR Client Portal
   *
   * IBKR authentication is session-based:
   * 1. User logs into Client Portal Gateway manually
   * 2. Gateway issues a session that we validate
   *
   * @param {Object} credentials - { gatewayUrl?: string }
   */
  async authenticate(credentials = {}) {
    if (credentials.gatewayUrl) {
      this.gatewayUrl = credentials.gatewayUrl
    }

    this._setConnectionStatus(CONNECTION_STATUS.CONNECTING)

    try {
      // Check if gateway is running and authenticated
      const authStatus = await this._request('GET', '/v1/api/iserver/auth/status')

      if (!authStatus.authenticated) {
        // Try to re-authenticate the session
        await this._request('POST', '/v1/api/iserver/reauthenticate')

        // Check again
        const reAuthStatus = await this._request('GET', '/v1/api/iserver/auth/status')
        if (!reAuthStatus.authenticated) {
          throw new Error('Not authenticated. Please log in to the Client Portal Gateway.')
        }
      }

      // Get list of accounts
      const accounts = await this._request('GET', '/v1/api/iserver/accounts')

      if (!accounts.accounts || accounts.accounts.length === 0) {
        throw new Error('No accounts found')
      }

      // Use first account (or paper account if isPaper)
      const selectedAccount = this.isPaper
        ? accounts.accounts.find(a => a.includes('DU')) || accounts.accounts[0]
        : accounts.accounts.find(a => !a.includes('DU')) || accounts.accounts[0]

      this.accountId = selectedAccount
      this.sessionId = authStatus.session || Date.now().toString()

      // Get account info
      this.account = await this.getAccount()

      // Start session keepalive
      this._startTickle()

      this._setConnectionStatus(CONNECTION_STATUS.CONNECTED)
      this.emit('authenticated', { account: this.account, paper: this.isPaper })

      return {
        success: true,
        account: this.account,
      }
    } catch (error) {
      this._setConnectionStatus(CONNECTION_STATUS.ERROR)
      this._setError(error)

      if (error.message.includes('ECONNREFUSED') || error.message.includes('fetch')) {
        throw new Error(
          'Cannot connect to IBKR Gateway. Ensure Client Portal Gateway is running on ' +
            this.gatewayUrl
        )
      }

      throw new Error(`Authentication failed: ${error.message}`)
    }
  }

  /**
   * Disconnect from IBKR
   */
  async disconnect() {
    this._stopTickle()
    this.unsubscribeFromUpdates()

    try {
      // Logout from session
      await this._request('POST', '/v1/api/logout')
    } catch (_e) {
      // Ignore logout errors
    }

    this.accountId = null
    this.sessionId = null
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
    if (!this.accountId) {
      throw new Error('Not authenticated')
    }

    // Get account summary
    const summary = await this._request('GET', `/v1/api/portfolio/${this.accountId}/summary`)

    // Get account ledger for more details
    let ledger = {}
    try {
      ledger = await this._request('GET', `/v1/api/portfolio/${this.accountId}/ledger`)
    } catch (_e) {
      // Ledger might not be available for all account types
    }

    const baseCurrency = Object.keys(ledger)[0] || 'USD'
    const ledgerData = ledger[baseCurrency] || {}

    this.account = {
      id: this.accountId,
      accountNumber: this.accountId,
      status: 'active',
      currency: baseCurrency,
      buyingPower: this._parseValue(summary.buyingpower?.amount) || 0,
      cash:
        this._parseValue(ledgerData.cashbalance) ||
        this._parseValue(summary.totalcashvalue?.amount) ||
        0,
      portfolioValue: this._parseValue(summary.netliquidation?.amount) || 0,
      equity: this._parseValue(summary.netliquidation?.amount) || 0,
      lastEquity: this._parseValue(summary.netliquidation?.amount) || 0,
      dayTradeCount: 0, // IBKR doesn't expose this directly
      tradingBlocked: false,
      accountBlocked: false,
      patternDayTrader: false,
      multiplier: '1',
      shortingEnabled: true,
      longMarketValue: this._parseValue(summary.grosspositionvalue?.amount) || 0,
      shortMarketValue: 0,
      maintenanceMargin: this._parseValue(summary.maintmarginreq?.amount) || 0,
      initialMargin: this._parseValue(summary.initmarginreq?.amount) || 0,
      unrealizedPnl: this._parseValue(ledgerData.unrealizedpnl) || 0,
      realizedPnl: this._parseValue(ledgerData.realizedpnl) || 0,
      pnl:
        (this._parseValue(ledgerData.unrealizedpnl) || 0) +
        (this._parseValue(ledgerData.realizedpnl) || 0),
      pnlPercent: 0, // Calculate if needed
    }

    return this.account
  }

  // =============================================
  // POSITIONS
  // =============================================

  /**
   * Get all positions
   */
  async getPositions() {
    if (!this.accountId) {
      throw new Error('Not authenticated')
    }

    const positions = await this._request('GET', `/v1/api/portfolio/${this.accountId}/positions/0`)

    if (!Array.isArray(positions)) {
      return []
    }

    const mapped = positions.map(pos => ({
      symbol: pos.contractDesc || pos.ticker || pos.symbol,
      conid: pos.conid,
      assetClass: pos.assetClass,
      exchange: pos.listingExchange,
      avgEntryPrice: this._parseValue(pos.avgCost) || 0,
      avgCost: this._parseValue(pos.avgCost) || 0,
      qty: pos.position || 0,
      quantity: pos.position || 0,
      side: pos.position > 0 ? 'long' : 'short',
      marketValue: this._parseValue(pos.mktValue) || 0,
      costBasis: Math.abs(pos.position) * (this._parseValue(pos.avgCost) || 0),
      unrealizedPnL: this._parseValue(pos.unrealizedPnl) || 0,
      unrealizedPL: this._parseValue(pos.unrealizedPnl) || 0,
      unrealizedPnLPercent: this._parseValue(pos.unrealizedPnlPercent) || 0,
      unrealizedPLPercent: this._parseValue(pos.unrealizedPnlPercent) || 0,
      currentPrice: this._parseValue(pos.mktPrice) || 0,
      realizedPnl: this._parseValue(pos.realizedPnl) || 0,
      currency: pos.currency || 'USD',
    }))

    this.positions = new Map(mapped.map(p => [p.symbol, p]))
    return mapped
  }

  /**
   * Close a specific position
   */
  async closePosition(symbol) {
    const position = this.positions.get(symbol)
    if (!position) {
      throw new Error(`No position found for ${symbol}`)
    }

    // Place a market order to close
    const side = position.side === 'long' ? ORDER_SIDE.SELL : ORDER_SIDE.BUY
    const qty = Math.abs(position.quantity)

    const result = await this.placeOrder({
      symbol,
      conid: position.conid,
      qty,
      side,
      type: ORDER_TYPE.MARKET,
      timeInForce: TIME_IN_FORCE.DAY,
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
    if (!this.accountId) {
      throw new Error('Not authenticated')
    }

    // Validate order
    if (!order.symbol && !order.conid) {
      throw new Error('Order must include symbol or conid')
    }
    if (!order.qty) {
      throw new Error('Order must include qty')
    }
    if (!order.side) {
      throw new Error('Order must include side')
    }

    // If we don't have conid, look it up
    let conid = order.conid
    if (!conid) {
      const contractInfo = await this._lookupContract(order.symbol)
      conid = contractInfo.conid
    }

    // Build IBKR order body
    const orderBody = {
      acctId: this.accountId,
      conid: conid,
      orderType: this._mapOrderType(order.type || ORDER_TYPE.MARKET),
      side: order.side.toUpperCase(),
      quantity: Math.abs(order.qty),
      tif: this._mapTimeInForce(order.timeInForce || TIME_IN_FORCE.DAY),
    }

    // Add limit price if needed
    if (order.type === ORDER_TYPE.LIMIT || order.type === ORDER_TYPE.STOP_LIMIT) {
      if (!order.limitPrice) {
        throw new Error('Limit price required for limit orders')
      }
      orderBody.price = order.limitPrice
    }

    // Add stop price if needed (auxPrice in IBKR)
    if (order.type === ORDER_TYPE.STOP || order.type === ORDER_TYPE.STOP_LIMIT) {
      if (!order.stopPrice) {
        throw new Error('Stop price required for stop orders')
      }
      orderBody.auxPrice = order.stopPrice
    }

    // Bracket orders
    if (order.stopLoss || order.takeProfit) {
      // IBKR uses order parent/child relationships for brackets
      // This is a simplified implementation
      orderBody.isBracket = true
      if (order.takeProfit) {
        orderBody.takeProfitPrice = order.takeProfit
      }
      if (order.stopLoss) {
        orderBody.stopLossPrice = order.stopLoss
      }
    }

    // Client order ID
    if (order.clientOrderId) {
      orderBody.cOID = order.clientOrderId
    }

    try {
      // Place order via IBKR API
      const result = await this._request(
        'POST',
        `/v1/api/iserver/account/${this.accountId}/orders`,
        { orders: [orderBody] }
      )

      // IBKR may require order confirmation
      if (result && result[0] && result[0].id) {
        // Order submitted - may need confirmation
        const orderId = result[0].id

        // Check if confirmation needed
        if (result[0].message && result[0].message.includes('confirm')) {
          // Auto-confirm for now (in production, might want user confirmation)
          const confirmResult = await this._request('POST', `/v1/api/iserver/reply/${orderId}`, {
            confirmed: true,
          })

          if (confirmResult && confirmResult[0]) {
            const mappedOrder = this._mapOrder(confirmResult[0], order.symbol)
            this.orders.set(mappedOrder.id, mappedOrder)
            this.emit('orderPlaced', mappedOrder)
            return mappedOrder
          }
        }

        const mappedOrder = this._mapOrder(result[0], order.symbol)
        this.orders.set(mappedOrder.id, mappedOrder)
        this.emit('orderPlaced', mappedOrder)
        return mappedOrder
      }

      throw new Error('Order placement failed: ' + JSON.stringify(result))
    } catch (error) {
      this.emit('orderFailed', { order, error: error.message })
      throw error
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId) {
    const orders = await this._request('GET', '/v1/api/iserver/account/orders')
    const order = orders.orders?.find(o => o.orderId === orderId)

    if (!order) {
      throw new Error(`Order ${orderId} not found`)
    }

    return this._mapOrder(order)
  }

  /**
   * Get all open orders
   */
  async getOpenOrders() {
    const result = await this._request('GET', '/v1/api/iserver/account/orders')

    if (!result || !result.orders) {
      return []
    }

    return result.orders
      .filter(o => !['Filled', 'Cancelled', 'Error'].includes(o.status))
      .map(o => this._mapOrder(o))
  }

  /**
   * Get order history
   */
  async getOrderHistory(options = {}) {
    const { limit = 100 } = options

    const result = await this._request('GET', '/v1/api/iserver/account/orders')

    if (!result || !result.orders) {
      return []
    }

    return result.orders.slice(0, limit).map(o => this._mapOrder(o))
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId) {
    try {
      await this._request('DELETE', `/v1/api/iserver/account/${this.accountId}/order/${orderId}`)
      this.emit('orderCancelled', { orderId })
      return true
    } catch (error) {
      if (error.message.includes('not found') || error.message.includes('does not exist')) {
        return false
      }
      throw error
    }
  }

  /**
   * Cancel all open orders
   */
  async cancelAllOrders() {
    const openOrders = await this.getOpenOrders()
    let cancelledCount = 0

    for (const order of openOrders) {
      try {
        await this.cancelOrder(order.id)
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
    const contractInfo = await this._lookupContract(symbol)

    const snapshot = await this._request(
      'GET',
      `/v1/api/iserver/marketdata/snapshot?conids=${contractInfo.conid}&fields=31,84,85,86,87,88`
    )

    if (!snapshot || !snapshot[0]) {
      throw new Error(`No quote data for ${symbol}`)
    }

    const data = snapshot[0]

    return {
      symbol: symbol,
      conid: contractInfo.conid,
      askPrice: this._parseValue(data['84']), // Ask price
      askSize: this._parseValue(data['85']), // Ask size
      bidPrice: this._parseValue(data['86']), // Bid price
      bidSize: this._parseValue(data['87']), // Bid size
      lastPrice: this._parseValue(data['31']), // Last price
      volume: this._parseValue(data['88']), // Volume
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Get latest trade for a symbol
   */
  async getLatestTrade(symbol) {
    const quote = await this.getQuote(symbol)

    return {
      symbol: symbol,
      price: quote.lastPrice,
      size: 0, // IBKR doesn't provide last trade size in snapshot
      timestamp: quote.timestamp,
    }
  }

  /**
   * Get bars (OHLCV) for a symbol
   */
  async getBars(symbol, options = {}) {
    const { timeframe = '1d', period = '1M' } = options

    const contractInfo = await this._lookupContract(symbol)

    const response = await this._request(
      'GET',
      `/v1/api/iserver/marketdata/history?conid=${contractInfo.conid}&period=${period}&bar=${timeframe}`
    )

    if (!response || !response.data) {
      return []
    }

    return response.data.map(bar => ({
      timestamp: new Date(bar.t).toISOString(),
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v,
    }))
  }

  // =============================================
  // STREAMING
  // =============================================

  /**
   * Subscribe to real-time updates via WebSocket
   */
  subscribeToUpdates(_options = {}) {
    if (this.websocket) {
      this.unsubscribeFromUpdates()
    }

    try {
      // IBKR uses wss for WebSocket
      const wsUrl = this.gatewayUrl.replace('https://', 'wss://') + '/v1/api/ws'
      this.websocket = new WebSocket(wsUrl)

      this.websocket.onopen = () => {
        this.emit('streamConnected')

        // Subscribe to order updates
        this.websocket.send(
          JSON.stringify({
            smd: true, // Subscribe to market data
            orders: true, // Subscribe to order updates
          })
        )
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
   * Make API request to IBKR Gateway
   */
  async _request(method, path, body = null) {
    const url = this.gatewayUrl + path

    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
      // IBKR Gateway uses self-signed certs
      // In browser, user must accept the certificate
    }

    if (body) {
      options.body = JSON.stringify(body)
    }

    try {
      const response = await fetch(url, options)

      // Handle no-content responses
      if (response.status === 204) {
        return { success: true }
      }

      const text = await response.text()
      let data
      try {
        data = JSON.parse(text)
      } catch (_e) {
        data = { message: text }
      }

      if (!response.ok) {
        throw new Error(data.error || data.message || `HTTP ${response.status}`)
      }

      return data
    } catch (error) {
      console.error(`IBKR API error: ${method} ${path}`, error)
      throw error
    }
  }

  /**
   * Look up contract ID for a symbol
   */
  async _lookupContract(symbol) {
    // Search for the stock
    const results = await this._request(
      'GET',
      `/v1/api/iserver/secdef/search?symbol=${encodeURIComponent(symbol)}`
    )

    if (!results || results.length === 0) {
      throw new Error(`Symbol ${symbol} not found`)
    }

    // Find stock (STK) first, then other types
    const stock = results.find(r => r.secType === 'STK')
    const contract = stock || results[0]

    // Get full contract details if needed
    if (!contract.conid) {
      const sections = contract.sections || []
      const stk = sections.find(s => s.secType === 'STK')
      if (stk) {
        return { conid: stk.conid, ...stk }
      }
    }

    return contract
  }

  /**
   * Map IBKR order to standard format
   */
  _mapOrder(order, symbolHint = null) {
    return {
      id: order.orderId || order.id,
      clientOrderId: order.cOID,
      symbol: order.ticker || order.symbol || symbolHint,
      conid: order.conid,
      assetClass: order.secType || 'STK',
      qty: this._parseValue(order.totalQuantity) || this._parseValue(order.quantity) || 0,
      filledQty: this._parseValue(order.filledQuantity) || 0,
      side: (order.side || '').toLowerCase(),
      type: IBKR_ORDER_TYPE_MAP[order.orderType] || order.orderType,
      timeInForce: order.timeInForce || order.tif,
      limitPrice: this._parseValue(order.price) || null,
      stopPrice: this._parseValue(order.auxPrice) || this._parseValue(order.stopPrice) || null,
      filledAvgPrice: this._parseValue(order.avgPrice) || null,
      status: IBKR_ORDER_STATUS_MAP[order.status] || order.status,
      createdAt: order.lastExecutionTime || new Date().toISOString(),
      updatedAt: order.lastExecutionTime || new Date().toISOString(),
    }
  }

  /**
   * Map order type to IBKR format
   */
  _mapOrderType(type) {
    const typeMap = {
      [ORDER_TYPE.MARKET]: 'MKT',
      [ORDER_TYPE.LIMIT]: 'LMT',
      [ORDER_TYPE.STOP]: 'STP',
      [ORDER_TYPE.STOP_LIMIT]: 'STP LMT',
    }
    return typeMap[type] || 'MKT'
  }

  /**
   * Map time in force to IBKR format
   */
  _mapTimeInForce(tif) {
    const tifMap = {
      [TIME_IN_FORCE.DAY]: 'DAY',
      [TIME_IN_FORCE.GTC]: 'GTC',
      [TIME_IN_FORCE.IOC]: 'IOC',
      [TIME_IN_FORCE.FOK]: 'FOK',
    }
    return tifMap[tif] || 'DAY'
  }

  /**
   * Parse value (handle strings, numbers, null)
   */
  _parseValue(value) {
    if (value === null || value === undefined || value === '') {
      return null
    }
    const parsed = parseFloat(value)
    return isNaN(parsed) ? null : parsed
  }

  /**
   * Handle WebSocket message
   */
  _handleWebSocketMessage(data) {
    // Order update
    if (data.orders) {
      for (const order of data.orders) {
        const mappedOrder = this._mapOrder(order)
        this.orders.set(mappedOrder.id, mappedOrder)

        const status = IBKR_ORDER_STATUS_MAP[order.status]
        if (status === ORDER_STATUS.FILLED) {
          this.emit('orderFilled', mappedOrder)
        } else if (status === ORDER_STATUS.CANCELLED) {
          this.emit('orderCanceled', mappedOrder)
        } else {
          this.emit('orderUpdate', mappedOrder)
        }
      }
    }

    // Position update
    if (data.positions) {
      for (const pos of data.positions) {
        const mapped = {
          symbol: pos.contractDesc || pos.ticker,
          quantity: pos.position,
          unrealizedPnL: pos.unrealizedPnl,
          currentPrice: pos.mktPrice,
        }
        this.positions.set(mapped.symbol, { ...this.positions.get(mapped.symbol), ...mapped })
        this.emit('positionUpdate', mapped)
      }
    }
  }

  /**
   * Start session keepalive (tickle)
   */
  _startTickle() {
    this._stopTickle()

    // IBKR session needs periodic tickle to stay alive
    this.tickleInterval = setInterval(async () => {
      try {
        await this._request('POST', '/v1/api/tickle')
      } catch (_e) {
        // Ignore tickle errors
      }
    }, 60000) // Every minute
  }

  /**
   * Stop session keepalive
   */
  _stopTickle() {
    if (this.tickleInterval) {
      clearInterval(this.tickleInterval)
      this.tickleInterval = null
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
   * Buy shares
   */
  async buy(symbol, qty, options = {}) {
    return this.placeOrder({
      symbol,
      qty,
      side: ORDER_SIDE.BUY,
      type: options.type || ORDER_TYPE.MARKET,
      timeInForce: options.timeInForce || TIME_IN_FORCE.DAY,
      ...options,
    })
  }

  /**
   * Sell shares
   */
  async sell(symbol, qty, options = {}) {
    return this.placeOrder({
      symbol,
      qty,
      side: ORDER_SIDE.SELL,
      type: options.type || ORDER_TYPE.MARKET,
      timeInForce: options.timeInForce || TIME_IN_FORCE.DAY,
      ...options,
    })
  }

  /**
   * Check if market is open
   */
  async isMarketOpen() {
    try {
      const hours = await this.getMarketHours()
      return hours.isOpen
    } catch (_e) {
      return false
    }
  }

  /**
   * Get market hours
   */
  async getMarketHours() {
    try {
      // IBKR provides trading schedule via /trsrv endpoint
      const schedule = await this._request(
        'GET',
        '/v1/api/trsrv/secdef/schedule?assetClass=STK&symbol=AAPL'
      )

      const now = new Date()
      const tradingHours = schedule?.schedules?.[0]?.tradingSchedule

      // Parse trading hours
      let isOpen = false
      if (tradingHours) {
        // Format: "20240101:0930-20240101:1600"
        // Simplified check
        const hour = now.getHours()
        const minute = now.getMinutes()
        const day = now.getDay()

        // US market hours (simplified)
        if (day >= 1 && day <= 5) {
          // Monday-Friday
          const marketMinutes = hour * 60 + minute
          isOpen = marketMinutes >= 570 && marketMinutes < 960 // 9:30-16:00 EST
        }
      }

      return {
        isOpen,
        timestamp: now.toISOString(),
      }
    } catch (_e) {
      return {
        isOpen: false,
        timestamp: new Date().toISOString(),
      }
    }
  }
}

export default IBKRAdapter
