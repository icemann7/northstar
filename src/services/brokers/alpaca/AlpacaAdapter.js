/**
 * Alpaca Broker Adapter
 *
 * Implements the BrokerAdapter interface for Alpaca Markets.
 * Supports both paper and live trading via Alpaca's REST API.
 *
 * Features:
 * - OAuth and API key authentication
 * - Real-time position and order updates via WebSocket
 * - Support for stocks and crypto
 * - Bracket orders with stop loss and take profit
 */

import {
  BrokerAdapter,
  CONNECTION_STATUS,
  ORDER_SIDE,
  ORDER_TYPE,
  TIME_IN_FORCE,
} from '../base/BrokerAdapter'

// Alpaca API endpoints
const ALPACA_ENDPOINTS = {
  paper: {
    rest: 'https://paper-api.alpaca.markets',
    data: 'https://data.alpaca.markets',
    stream: 'wss://paper-api.alpaca.markets/stream',
  },
  live: {
    rest: 'https://api.alpaca.markets',
    data: 'https://data.alpaca.markets',
    stream: 'wss://api.alpaca.markets/stream',
  },
}

/**
 * Alpaca Broker Adapter
 */
export class AlpacaAdapter extends BrokerAdapter {
  constructor(options = {}) {
    super('Alpaca')
    this.apiKey = null
    this.secretKey = null
    this.isPaper = options.paper ?? true // Default to paper trading
    this.baseUrl = null
    this.dataUrl = null
    this.streamUrl = null
    this.websocket = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 1000
    this.subscribedSymbols = new Set()
  }

  // =============================================
  // AUTHENTICATION
  // =============================================

  /**
   * Authenticate with Alpaca
   * @param {Object} credentials - { apiKey, secretKey, paper: boolean }
   */
  async authenticate(credentials) {
    const { apiKey, secretKey, paper = true } = credentials

    if (!apiKey || !secretKey) {
      throw new Error('API key and secret key are required')
    }

    this._setConnectionStatus(CONNECTION_STATUS.CONNECTING)
    this.isPaper = paper

    const endpoints = paper ? ALPACA_ENDPOINTS.paper : ALPACA_ENDPOINTS.live
    this.baseUrl = endpoints.rest
    this.dataUrl = endpoints.data
    this.streamUrl = endpoints.stream
    this.apiKey = apiKey
    this.secretKey = secretKey

    try {
      // Verify credentials by fetching account
      const account = await this._request('GET', '/v2/account')

      this.account = {
        id: account.id,
        accountNumber: account.account_number,
        status: account.status,
        currency: account.currency,
        buyingPower: parseFloat(account.buying_power),
        cash: parseFloat(account.cash),
        portfolioValue: parseFloat(account.portfolio_value),
        equity: parseFloat(account.equity),
        lastEquity: parseFloat(account.last_equity),
        dayTradeCount: account.daytrade_count,
        tradingBlocked: account.trading_blocked,
        accountBlocked: account.account_blocked,
        patternDayTrader: account.pattern_day_trader,
      }

      this._setConnectionStatus(CONNECTION_STATUS.CONNECTED)
      this.emit('authenticated', { account: this.account, paper })

      return {
        success: true,
        account: this.account,
      }
    } catch (error) {
      this._setConnectionStatus(CONNECTION_STATUS.ERROR)
      this._setError(error)
      throw new Error(`Authentication failed: ${error.message}`)
    }
  }

  /**
   * Disconnect from Alpaca
   */
  async disconnect() {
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
    const account = await this._request('GET', '/v2/account')

    this.account = {
      id: account.id,
      accountNumber: account.account_number,
      status: account.status,
      currency: account.currency,
      buyingPower: parseFloat(account.buying_power),
      cash: parseFloat(account.cash),
      portfolioValue: parseFloat(account.portfolio_value),
      equity: parseFloat(account.equity),
      lastEquity: parseFloat(account.last_equity),
      dayTradeCount: account.daytrade_count,
      tradingBlocked: account.trading_blocked,
      accountBlocked: account.account_blocked,
      patternDayTrader: account.pattern_day_trader,
      multiplier: account.multiplier,
      shortingEnabled: account.shorting_enabled,
      longMarketValue: parseFloat(account.long_market_value),
      shortMarketValue: parseFloat(account.short_market_value),
      maintenanceMargin: parseFloat(account.maintenance_margin),
      initialMargin: parseFloat(account.initial_margin),
      pendingTransferIn: parseFloat(account.pending_transfer_in || 0),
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
    const positions = await this._request('GET', '/v2/positions')

    const mapped = positions.map(pos => ({
      symbol: pos.symbol,
      assetId: pos.asset_id,
      assetClass: pos.asset_class,
      exchange: pos.exchange,
      avgEntryPrice: parseFloat(pos.avg_entry_price),
      qty: parseFloat(pos.qty),
      side: parseFloat(pos.qty) > 0 ? 'long' : 'short',
      marketValue: parseFloat(pos.market_value),
      costBasis: parseFloat(pos.cost_basis),
      unrealizedPL: parseFloat(pos.unrealized_pl),
      unrealizedPLPercent: parseFloat(pos.unrealized_plpc) * 100,
      unrealizedIntradayPL: parseFloat(pos.unrealized_intraday_pl),
      unrealizedIntradayPLPercent: parseFloat(pos.unrealized_intraday_plpc) * 100,
      currentPrice: parseFloat(pos.current_price),
      lastdayPrice: parseFloat(pos.lastday_price),
      changeToday: parseFloat(pos.change_today),
    }))

    this.positions = new Map(mapped.map(p => [p.symbol, p]))
    return mapped
  }

  /**
   * Close a specific position
   */
  async closePosition(symbol) {
    try {
      const result = await this._request('DELETE', `/v2/positions/${symbol}`)
      this.emit('positionClosed', { symbol, result })
      return result
    } catch (error) {
      if (error.message.includes('no position')) {
        return { success: true, message: 'No position to close' }
      }
      throw error
    }
  }

  /**
   * Close all positions
   */
  async closeAllPositions() {
    const results = await this._request('DELETE', '/v2/positions')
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
    if (!order.symbol || !order.qty || !order.side) {
      throw new Error('Order must include symbol, qty, and side')
    }

    // Build Alpaca order body
    const orderBody = {
      symbol: order.symbol.toUpperCase(),
      qty: String(Math.abs(order.qty)),
      side: order.side,
      type: order.type || 'market',
      time_in_force: order.timeInForce || 'day',
    }

    // Add limit price if needed
    if (order.type === 'limit' || order.type === 'stop_limit') {
      if (!order.limitPrice) {
        throw new Error('Limit price required for limit orders')
      }
      orderBody.limit_price = String(order.limitPrice)
    }

    // Add stop price if needed
    if (order.type === 'stop' || order.type === 'stop_limit') {
      if (!order.stopPrice) {
        throw new Error('Stop price required for stop orders')
      }
      orderBody.stop_price = String(order.stopPrice)
    }

    // Handle bracket orders (stop loss and take profit)
    if (order.stopLoss || order.takeProfit) {
      orderBody.order_class = 'bracket'

      if (order.takeProfit) {
        orderBody.take_profit = {
          limit_price: String(order.takeProfit),
        }
      }

      if (order.stopLoss) {
        orderBody.stop_loss = {
          stop_price: String(order.stopLoss),
        }
      }
    }

    // Extended hours
    if (order.extendedHours) {
      orderBody.extended_hours = true
    }

    // Client order ID
    if (order.clientOrderId) {
      orderBody.client_order_id = order.clientOrderId
    }

    try {
      const result = await this._request('POST', '/v2/orders', orderBody)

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
  async getOrder(orderId) {
    const order = await this._request('GET', `/v2/orders/${orderId}`)
    return this._mapOrder(order)
  }

  /**
   * Get all open orders
   */
  async getOpenOrders() {
    const orders = await this._request('GET', '/v2/orders?status=open')
    return orders.map(o => this._mapOrder(o))
  }

  /**
   * Get order history
   */
  async getOrderHistory(options = {}) {
    const { status = 'all', limit = 100, after, until } = options
    let url = `/v2/orders?status=${status}&limit=${limit}`
    if (after) url += `&after=${after}`
    if (until) url += `&until=${until}`

    const orders = await this._request('GET', url)
    return orders.map(o => this._mapOrder(o))
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId) {
    try {
      await this._request('DELETE', `/v2/orders/${orderId}`)
      this.emit('orderCancelled', { orderId })
      return true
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
  async cancelAllOrders() {
    const result = await this._request('DELETE', '/v2/orders')
    this.emit('allOrdersCancelled', { count: result.length })
    return result.length
  }

  // =============================================
  // MARKET DATA
  // =============================================

  /**
   * Get quote for a symbol
   */
  async getQuote(symbol) {
    const quote = await this._request(
      'GET',
      `/v2/stocks/${symbol.toUpperCase()}/quotes/latest`,
      null,
      this.dataUrl
    )

    return {
      symbol: quote.symbol,
      askPrice: parseFloat(quote.quote.ap),
      askSize: quote.quote.as,
      bidPrice: parseFloat(quote.quote.bp),
      bidSize: quote.quote.bs,
      timestamp: quote.quote.t,
    }
  }

  /**
   * Get latest trade for a symbol
   */
  async getLatestTrade(symbol) {
    const trade = await this._request(
      'GET',
      `/v2/stocks/${symbol.toUpperCase()}/trades/latest`,
      null,
      this.dataUrl
    )

    return {
      symbol: trade.symbol,
      price: parseFloat(trade.trade.p),
      size: trade.trade.s,
      exchange: trade.trade.x,
      timestamp: trade.trade.t,
    }
  }

  /**
   * Get bars (OHLCV) for a symbol
   */
  async getBars(symbol, options = {}) {
    const { timeframe = '1Day', start, end, limit = 100 } = options

    let url = `/v2/stocks/${symbol.toUpperCase()}/bars?timeframe=${timeframe}&limit=${limit}`
    if (start) url += `&start=${start}`
    if (end) url += `&end=${end}`

    const response = await this._request('GET', url, null, this.dataUrl)

    return response.bars.map(bar => ({
      timestamp: bar.t,
      open: parseFloat(bar.o),
      high: parseFloat(bar.h),
      low: parseFloat(bar.l),
      close: parseFloat(bar.c),
      volume: bar.v,
      vwap: parseFloat(bar.vw),
    }))
  }

  // =============================================
  // STREAMING
  // =============================================

  /**
   * Subscribe to real-time updates
   * @param {Object} options - Subscription options
   * @param {boolean} options.trades - Subscribe to trade updates (default: true)
   * @param {boolean} options.quotes - Subscribe to quote updates
   * @param {boolean} options.bars - Subscribe to bar/OHLCV updates
   * @param {Array<string>} options.symbols - Symbols to subscribe to for quotes/bars
   */
  subscribeToUpdates(options = {}) {
    if (this.websocket) {
      this.unsubscribeFromUpdates()
    }

    const { trades = true, quotes = false, bars = false, symbols = [] } = options

    // Store subscription options for reconnection
    this._subscriptionOptions = options

    try {
      this.websocket = new WebSocket(this.streamUrl)

      this.websocket.onopen = () => {
        // Authenticate
        this.websocket.send(
          JSON.stringify({
            action: 'auth',
            key: this.apiKey,
            secret: this.secretKey,
          })
        )
      }

      this.websocket.onmessage = event => {
        const messages = JSON.parse(event.data)

        for (const msg of messages) {
          switch (msg.T) {
            case 'success':
              if (msg.msg === 'authenticated') {
                this.emit('streamConnected')

                // Build streams array based on options
                const streams = []

                // Trade updates (order status changes)
                if (trades) {
                  streams.push('trade_updates')
                }

                // Quote updates for specific symbols
                if (quotes && symbols.length > 0) {
                  symbols.forEach(symbol => {
                    streams.push(`Q.${symbol.toUpperCase()}`)
                    this.subscribedSymbols.add(symbol.toUpperCase())
                  })
                }

                // Bar/OHLCV updates for specific symbols
                if (bars && symbols.length > 0) {
                  symbols.forEach(symbol => {
                    streams.push(`AM.${symbol.toUpperCase()}`) // Minute bars
                    this.subscribedSymbols.add(symbol.toUpperCase())
                  })
                }

                // Subscribe to streams
                if (streams.length > 0) {
                  this.websocket.send(
                    JSON.stringify({
                      action: 'listen',
                      data: {
                        streams,
                      },
                    })
                  )
                }
              }
              break

            case 'trade_update':
              this._handleTradeUpdate(msg)
              break

            case 'q': // Quote update
              this._handleQuoteUpdate(msg)
              break

            case 'b': // Bar update
              this._handleBarUpdate(msg)
              break

            case 'error':
              this._setError(new Error(msg.msg))
              break
          }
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
   * Handle quote update from WebSocket
   */
  _handleQuoteUpdate(msg) {
    const quote = {
      symbol: msg.S,
      bidPrice: parseFloat(msg.bp),
      bidSize: msg.bs,
      askPrice: parseFloat(msg.ap),
      askSize: msg.as,
      timestamp: msg.t,
    }
    this.emit('quoteUpdate', quote)
  }

  /**
   * Handle bar update from WebSocket
   */
  _handleBarUpdate(msg) {
    const bar = {
      symbol: msg.S,
      open: parseFloat(msg.o),
      high: parseFloat(msg.h),
      low: parseFloat(msg.l),
      close: parseFloat(msg.c),
      volume: msg.v,
      timestamp: msg.t,
    }
    this.emit('barUpdate', bar)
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
   * Make API request
   */
  async _request(method, path, body = null, baseUrl = null) {
    const url = (baseUrl || this.baseUrl) + path

    const headers = {
      'APCA-API-KEY-ID': this.apiKey,
      'APCA-API-SECRET-KEY': this.secretKey,
      'Content-Type': 'application/json',
    }

    const options = {
      method,
      headers,
    }

    if (body) {
      options.body = JSON.stringify(body)
    }

    try {
      const response = await fetch(url, options)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || data.error || `HTTP ${response.status}`)
      }

      return data
    } catch (error) {
      console.error(`Alpaca API error: ${method} ${path}`, error)
      throw error
    }
  }

  /**
   * Map Alpaca order to standard format
   */
  _mapOrder(order) {
    return {
      id: order.id,
      clientOrderId: order.client_order_id,
      symbol: order.symbol,
      assetClass: order.asset_class,
      qty: parseFloat(order.qty),
      filledQty: parseFloat(order.filled_qty),
      side: order.side,
      type: order.type,
      timeInForce: order.time_in_force,
      limitPrice: order.limit_price ? parseFloat(order.limit_price) : null,
      stopPrice: order.stop_price ? parseFloat(order.stop_price) : null,
      filledAvgPrice: order.filled_avg_price ? parseFloat(order.filled_avg_price) : null,
      status: order.status,
      extendedHours: order.extended_hours,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      submittedAt: order.submitted_at,
      filledAt: order.filled_at,
      expiredAt: order.expired_at,
      cancelledAt: order.cancelled_at,
      failedAt: order.failed_at,
      orderClass: order.order_class,
      legs: order.legs?.map(leg => this._mapOrder(leg)),
    }
  }

  /**
   * Handle trade update from WebSocket
   */
  _handleTradeUpdate(msg) {
    const order = msg.order
    const event = msg.event

    const mappedOrder = this._mapOrder(order)
    this.orders.set(mappedOrder.id, mappedOrder)

    switch (event) {
      case 'new':
        this.emit('orderNew', mappedOrder)
        break
      case 'fill':
        this.emit('orderFilled', mappedOrder)
        break
      case 'partial_fill':
        this.emit('orderPartialFill', mappedOrder)
        break
      case 'canceled':
        this.emit('orderCanceled', mappedOrder)
        break
      case 'expired':
        this.emit('orderExpired', mappedOrder)
        break
      case 'rejected':
        this.emit('orderRejected', mappedOrder)
        break
      case 'done_for_day':
        this.emit('orderDoneForDay', mappedOrder)
        break
      default:
        this.emit('orderUpdate', { event, order: mappedOrder })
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
   * Buy shares of a stock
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
   * Sell shares of a stock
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
    const clock = await this._request('GET', '/v2/clock')
    return clock.is_open
  }

  /**
   * Get market hours
   */
  async getMarketHours() {
    const clock = await this._request('GET', '/v2/clock')
    return {
      isOpen: clock.is_open,
      nextOpen: clock.next_open,
      nextClose: clock.next_close,
      timestamp: clock.timestamp,
    }
  }
}

export default AlpacaAdapter
