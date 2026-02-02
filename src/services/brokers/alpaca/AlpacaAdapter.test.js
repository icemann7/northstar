/**
 * Alpaca Adapter Tests
 *
 * Comprehensive test coverage for the AlpacaAdapter class.
 * Tests authentication, account management, positions, orders,
 * market data, and WebSocket streaming.
 *
 * Target: 85% line coverage
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AlpacaAdapter } from './AlpacaAdapter'
import {
  CONNECTION_STATUS,
  ORDER_SIDE as _ORDER_SIDE,
  ORDER_TYPE as _ORDER_TYPE,
  TIME_IN_FORCE as _TIME_IN_FORCE,
} from '../base/BrokerAdapter'

// Mock fetch
const mockFetch = vi.fn()
global.fetch = mockFetch

// Mock WebSocket - simplified for testing
class MockWebSocket {
  constructor(url) {
    this.url = url
    this.readyState = MockWebSocket.OPEN // Start as open for simplicity
    this.onopen = null
    this.onmessage = null
    this.onclose = null
    this.onerror = null
    MockWebSocket.instances.push(this)
    MockWebSocket.lastInstance = this
  }

  send(data) {
    MockWebSocket.lastMessage = JSON.parse(data)
  }

  close() {
    this.readyState = MockWebSocket.CLOSED
    if (this.onclose) this.onclose()
  }

  // Helper for tests to trigger onopen
  triggerOpen() {
    this.readyState = MockWebSocket.OPEN
    if (this.onopen) this.onopen()
  }

  // Helper for tests to simulate messages
  simulateMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) })
    }
  }
}

MockWebSocket.CONNECTING = 0
MockWebSocket.OPEN = 1
MockWebSocket.CLOSING = 2
MockWebSocket.CLOSED = 3
MockWebSocket.instances = []
MockWebSocket.lastMessage = null
MockWebSocket.lastInstance = null

global.WebSocket = MockWebSocket

describe('AlpacaAdapter', () => {
  let adapter

  beforeEach(() => {
    adapter = new AlpacaAdapter()
    mockFetch.mockReset()
    MockWebSocket.instances = []
    MockWebSocket.lastMessage = null
  })

  afterEach(() => {
    adapter.unsubscribeFromUpdates()
  })

  // =============================================
  // CONSTRUCTOR
  // =============================================

  describe('constructor', () => {
    it('should initialize with Alpaca name', () => {
      expect(adapter.name).toBe('Alpaca')
    })

    it('should default to paper trading', () => {
      expect(adapter.isPaper).toBe(true)
    })

    it('should accept paper option', () => {
      const liveAdapter = new AlpacaAdapter({ paper: false })
      expect(liveAdapter.isPaper).toBe(false)
    })

    it('should initialize WebSocket settings', () => {
      expect(adapter.websocket).toBeNull()
      expect(adapter.reconnectAttempts).toBe(0)
      expect(adapter.maxReconnectAttempts).toBe(5)
      expect(adapter.reconnectDelay).toBe(1000)
    })

    it('should initialize empty subscribed symbols', () => {
      expect(adapter.subscribedSymbols.size).toBe(0)
    })
  })

  // =============================================
  // AUTHENTICATION
  // =============================================

  describe('authenticate', () => {
    const mockAccount = {
      id: 'account-123',
      account_number: 'PA123456',
      status: 'ACTIVE',
      currency: 'USD',
      buying_power: '50000.00',
      cash: '25000.00',
      portfolio_value: '75000.00',
      equity: '75000.00',
      last_equity: '74000.00',
      daytrade_count: 2,
      trading_blocked: false,
      account_blocked: false,
      pattern_day_trader: false,
    }

    it('should authenticate with valid credentials', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      const result = await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
        paper: true,
      })

      expect(result.success).toBe(true)
      expect(result.account.id).toBe('account-123')
      expect(adapter.isConnected()).toBe(true)
    })

    it('should throw error without API key', async () => {
      await expect(adapter.authenticate({ secretKey: 'secret' })).rejects.toThrow(
        'API key and secret key are required'
      )
    })

    it('should throw error without secret key', async () => {
      await expect(adapter.authenticate({ apiKey: 'key' })).rejects.toThrow(
        'API key and secret key are required'
      )
    })

    it('should use paper endpoints by default', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
      })

      expect(mockFetch).toHaveBeenCalledWith(
        'https://paper-api.alpaca.markets/v2/account',
        expect.any(Object)
      )
    })

    it('should use live endpoints when paper=false', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
        paper: false,
      })

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.alpaca.markets/v2/account',
        expect.any(Object)
      )
    })

    it('should parse account data correctly', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
      })

      expect(adapter.account.buyingPower).toBe(50000)
      expect(adapter.account.cash).toBe(25000)
      expect(adapter.account.portfolioValue).toBe(75000)
      expect(adapter.account.equity).toBe(75000)
    })

    it('should emit authenticated event', async () => {
      const listener = vi.fn()
      adapter.on('authenticated', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
      })

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          account: expect.any(Object),
          paper: true,
        })
      )
    })

    it('should handle authentication failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'Invalid credentials' }),
      })

      await expect(
        adapter.authenticate({
          apiKey: 'bad-key',
          secretKey: 'bad-secret',
        })
      ).rejects.toThrow('Authentication failed')

      expect(adapter.connectionStatus).toBe(CONNECTION_STATUS.ERROR)
    })
  })

  describe('disconnect', () => {
    it('should clear credentials and disconnect', async () => {
      // First authenticate
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'test',
            buying_power: '1000',
            cash: '1000',
            portfolio_value: '1000',
            equity: '1000',
            last_equity: '1000',
          }),
      })

      await adapter.authenticate({
        apiKey: 'test-key',
        secretKey: 'test-secret',
      })

      await adapter.disconnect()

      expect(adapter.apiKey).toBeNull()
      expect(adapter.secretKey).toBeNull()
      expect(adapter.account).toBeNull()
      expect(adapter.connectionStatus).toBe(CONNECTION_STATUS.DISCONNECTED)
    })

    it('should emit disconnected event', async () => {
      const listener = vi.fn()
      adapter.on('disconnected', listener)

      await adapter.disconnect()

      expect(listener).toHaveBeenCalled()
    })
  })

  // =============================================
  // ACCOUNT
  // =============================================

  describe('getAccount', () => {
    const mockAccount = {
      id: 'account-123',
      account_number: 'PA123456',
      status: 'ACTIVE',
      currency: 'USD',
      buying_power: '50000.00',
      cash: '25000.00',
      portfolio_value: '75000.00',
      equity: '75000.00',
      last_equity: '74000.00',
      daytrade_count: 2,
      trading_blocked: false,
      account_blocked: false,
      pattern_day_trader: false,
      multiplier: '4',
      shorting_enabled: true,
      long_market_value: '50000.00',
      short_market_value: '0.00',
      maintenance_margin: '25000.00',
      initial_margin: '25000.00',
      pending_transfer_in: '0.00',
    }

    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should fetch and parse account data', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAccount),
      })

      const account = await adapter.getAccount()

      expect(account.id).toBe('account-123')
      expect(account.buyingPower).toBe(50000)
      expect(account.shortingEnabled).toBe(true)
      expect(account.multiplier).toBe('4')
    })
  })

  // =============================================
  // POSITIONS
  // =============================================

  describe('getPositions', () => {
    const mockPositions = [
      {
        symbol: 'AAPL',
        asset_id: 'asset-1',
        asset_class: 'us_equity',
        exchange: 'NASDAQ',
        avg_entry_price: '150.00',
        qty: '100',
        market_value: '17500.00',
        cost_basis: '15000.00',
        unrealized_pl: '2500.00',
        unrealized_plpc: '0.1667',
        unrealized_intraday_pl: '500.00',
        unrealized_intraday_plpc: '0.0294',
        current_price: '175.00',
        lastday_price: '170.00',
        change_today: '0.0294',
      },
    ]

    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should fetch and map positions', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPositions),
      })

      const positions = await adapter.getPositions()

      expect(positions.length).toBe(1)
      expect(positions[0].symbol).toBe('AAPL')
      expect(positions[0].qty).toBe(100)
      expect(positions[0].avgEntryPrice).toBe(150)
      expect(positions[0].side).toBe('long')
      expect(positions[0].unrealizedPLPercent).toBeCloseTo(16.67)
    })

    it('should update internal positions map', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockPositions),
      })

      await adapter.getPositions()

      expect(adapter.positions.has('AAPL')).toBe(true)
    })
  })

  describe('closePosition', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should close position successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ symbol: 'AAPL' }),
      })

      const result = await adapter.closePosition('AAPL')

      expect(result.symbol).toBe('AAPL')
      expect(mockFetch).toHaveBeenCalledWith(
        'https://paper-api.alpaca.markets/v2/positions/AAPL',
        expect.objectContaining({ method: 'DELETE' })
      )
    })

    it('should emit positionClosed event', async () => {
      const listener = vi.fn()
      adapter.on('positionClosed', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ symbol: 'AAPL' }),
      })

      await adapter.closePosition('AAPL')

      expect(listener).toHaveBeenCalled()
    })

    it('should handle no position gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'no position' }),
      })

      const result = await adapter.closePosition('MSFT')

      expect(result.success).toBe(true)
      expect(result.message).toBe('No position to close')
    })
  })

  describe('closeAllPositions', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should close all positions', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([{ symbol: 'AAPL' }, { symbol: 'GOOGL' }]),
      })

      const results = await adapter.closeAllPositions()

      expect(results.length).toBe(2)
    })

    it('should emit allPositionsClosed event', async () => {
      const listener = vi.fn()
      adapter.on('allPositionsClosed', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      })

      await adapter.closeAllPositions()

      expect(listener).toHaveBeenCalled()
    })
  })

  // =============================================
  // ORDERS
  // =============================================

  describe('placeOrder', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should place market order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'market',
            time_in_force: 'day',
            status: 'new',
          }),
      })

      const order = await adapter.placeOrder({
        symbol: 'AAPL',
        qty: 10,
        side: 'buy',
        type: 'market',
      })

      expect(order.id).toBe('order-123')
      expect(order.symbol).toBe('AAPL')
      expect(order.qty).toBe(10)
    })

    it('should throw error without required fields', async () => {
      await expect(adapter.placeOrder({ symbol: 'AAPL' })).rejects.toThrow(
        'Order must include symbol, qty, and side'
      )
    })

    it('should place limit order with limit price', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'limit',
            limit_price: '150.00',
            time_in_force: 'gtc',
            status: 'new',
          }),
      })

      const order = await adapter.placeOrder({
        symbol: 'AAPL',
        qty: 10,
        side: 'buy',
        type: 'limit',
        limitPrice: 150,
        timeInForce: 'gtc',
      })

      expect(order.type).toBe('limit')
      expect(order.limitPrice).toBe(150)
    })

    it('should throw error for limit order without limit price', async () => {
      await expect(
        adapter.placeOrder({
          symbol: 'AAPL',
          qty: 10,
          side: 'buy',
          type: 'limit',
        })
      ).rejects.toThrow('Limit price required for limit orders')
    })

    it('should place stop order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'sell',
            type: 'stop',
            stop_price: '140.00',
            time_in_force: 'day',
            status: 'new',
          }),
      })

      const order = await adapter.placeOrder({
        symbol: 'AAPL',
        qty: 10,
        side: 'sell',
        type: 'stop',
        stopPrice: 140,
      })

      expect(order.type).toBe('stop')
      expect(order.stopPrice).toBe(140)
    })

    it('should throw error for stop order without stop price', async () => {
      await expect(
        adapter.placeOrder({
          symbol: 'AAPL',
          qty: 10,
          side: 'sell',
          type: 'stop',
        })
      ).rejects.toThrow('Stop price required for stop orders')
    })

    it('should place bracket order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'market',
            time_in_force: 'day',
            status: 'new',
            order_class: 'bracket',
          }),
      })

      await adapter.placeOrder({
        symbol: 'AAPL',
        qty: 10,
        side: 'buy',
        type: 'market',
        stopLoss: 140,
        takeProfit: 160,
      })

      const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(sentBody.order_class).toBe('bracket')
      expect(sentBody.stop_loss.stop_price).toBe('140')
      expect(sentBody.take_profit.limit_price).toBe('160')
    })

    it('should emit orderPlaced event', async () => {
      const listener = vi.fn()
      adapter.on('orderPlaced', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'market',
            time_in_force: 'day',
            status: 'new',
          }),
      })

      await adapter.placeOrder({
        symbol: 'AAPL',
        qty: 10,
        side: 'buy',
      })

      expect(listener).toHaveBeenCalled()
    })

    it('should emit orderFailed on error', async () => {
      const listener = vi.fn()
      adapter.on('orderFailed', listener)

      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'Insufficient funds' }),
      })

      await expect(
        adapter.placeOrder({
          symbol: 'AAPL',
          qty: 10,
          side: 'buy',
        })
      ).rejects.toThrow()

      expect(listener).toHaveBeenCalled()
    })
  })

  describe('cancelOrder', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should cancel order successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      })

      const result = await adapter.cancelOrder('order-123')

      expect(result).toBe(true)
    })

    it('should emit orderCancelled event', async () => {
      const listener = vi.fn()
      adapter.on('orderCancelled', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      })

      await adapter.cancelOrder('order-123')

      expect(listener).toHaveBeenCalledWith({ orderId: 'order-123' })
    })

    it('should return false for not found order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'Order not found' }),
      })

      const result = await adapter.cancelOrder('bad-order')

      expect(result).toBe(false)
    })
  })

  describe('cancelAllOrders', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should cancel all orders and return count', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([{}, {}, {}]),
      })

      const count = await adapter.cancelAllOrders()

      expect(count).toBe(3)
    })

    it('should emit allOrdersCancelled event', async () => {
      const listener = vi.fn()
      adapter.on('allOrdersCancelled', listener)

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([{}, {}]),
      })

      await adapter.cancelAllOrders()

      expect(listener).toHaveBeenCalledWith({ count: 2 })
    })
  })

  // =============================================
  // MARKET DATA
  // =============================================

  describe('getQuote', () => {
    beforeEach(() => {
      adapter.dataUrl = 'https://data.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should fetch quote data', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            symbol: 'AAPL',
            quote: {
              ap: '175.50',
              as: 100,
              bp: '175.40',
              bs: 200,
              t: '2024-01-15T10:00:00Z',
            },
          }),
      })

      const quote = await adapter.getQuote('AAPL')

      expect(quote.symbol).toBe('AAPL')
      expect(quote.askPrice).toBe(175.5)
      expect(quote.bidPrice).toBe(175.4)
    })
  })

  describe('getLatestTrade', () => {
    beforeEach(() => {
      adapter.dataUrl = 'https://data.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should fetch latest trade', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            symbol: 'AAPL',
            trade: {
              p: '175.45',
              s: 100,
              x: 'V',
              t: '2024-01-15T10:00:00Z',
            },
          }),
      })

      const trade = await adapter.getLatestTrade('AAPL')

      expect(trade.symbol).toBe('AAPL')
      expect(trade.price).toBe(175.45)
      expect(trade.size).toBe(100)
    })
  })

  describe('getBars', () => {
    beforeEach(() => {
      adapter.dataUrl = 'https://data.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should fetch bars data', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            bars: [
              {
                t: '2024-01-15T10:00:00Z',
                o: '174.00',
                h: '176.00',
                l: '173.50',
                c: '175.50',
                v: 1000000,
                vw: '175.00',
              },
            ],
          }),
      })

      const bars = await adapter.getBars('AAPL', { timeframe: '1Day' })

      expect(bars.length).toBe(1)
      expect(bars[0].open).toBe(174)
      expect(bars[0].close).toBe(175.5)
      expect(bars[0].volume).toBe(1000000)
    })
  })

  // =============================================
  // CONVENIENCE METHODS
  // =============================================

  describe('buy', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should place buy order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'market',
            time_in_force: 'day',
            status: 'new',
          }),
      })

      const order = await adapter.buy('AAPL', 10)

      expect(order.side).toBe('buy')
      expect(order.qty).toBe(10)
    })

    it('should accept options', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'buy',
            type: 'limit',
            limit_price: '150.00',
            time_in_force: 'gtc',
            status: 'new',
          }),
      })

      const order = await adapter.buy('AAPL', 10, {
        type: 'limit',
        limitPrice: 150,
        timeInForce: 'gtc',
      })

      expect(order.type).toBe('limit')
    })
  })

  describe('sell', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should place sell order', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'sell',
            type: 'market',
            time_in_force: 'day',
            status: 'new',
          }),
      })

      const order = await adapter.sell('AAPL', 10)

      expect(order.side).toBe('sell')
    })
  })

  describe('isMarketOpen', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should return market open status', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            is_open: true,
            next_open: '2024-01-16T14:30:00Z',
            next_close: '2024-01-15T21:00:00Z',
          }),
      })

      const isOpen = await adapter.isMarketOpen()

      expect(isOpen).toBe(true)
    })
  })

  describe('getMarketHours', () => {
    beforeEach(() => {
      adapter.baseUrl = 'https://paper-api.alpaca.markets'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should return market hours', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            is_open: true,
            next_open: '2024-01-16T14:30:00Z',
            next_close: '2024-01-15T21:00:00Z',
            timestamp: '2024-01-15T15:00:00Z',
          }),
      })

      const hours = await adapter.getMarketHours()

      expect(hours.isOpen).toBe(true)
      expect(hours.nextOpen).toBe('2024-01-16T14:30:00Z')
      expect(hours.nextClose).toBe('2024-01-15T21:00:00Z')
    })
  })

  // =============================================
  // ORDER MAPPING
  // =============================================

  describe('_mapOrder', () => {
    it('should map Alpaca order to standard format', () => {
      const alpacaOrder = {
        id: 'order-123',
        client_order_id: 'client-123',
        symbol: 'AAPL',
        asset_class: 'us_equity',
        qty: '10',
        filled_qty: '5',
        side: 'buy',
        type: 'limit',
        time_in_force: 'day',
        limit_price: '150.00',
        stop_price: null,
        filled_avg_price: '149.50',
        status: 'partially_filled',
        extended_hours: false,
        created_at: '2024-01-15T10:00:00Z',
        updated_at: '2024-01-15T10:05:00Z',
        submitted_at: '2024-01-15T10:00:00Z',
        filled_at: null,
        expired_at: null,
        cancelled_at: null,
        failed_at: null,
        order_class: 'simple',
        legs: null,
      }

      const mapped = adapter._mapOrder(alpacaOrder)

      expect(mapped.id).toBe('order-123')
      expect(mapped.qty).toBe(10)
      expect(mapped.filledQty).toBe(5)
      expect(mapped.limitPrice).toBe(150)
      expect(mapped.filledAvgPrice).toBe(149.5)
      expect(mapped.stopPrice).toBeNull()
    })

    it('should map order with legs', () => {
      const alpacaOrder = {
        id: 'bracket-123',
        symbol: 'AAPL',
        qty: '10',
        filled_qty: '0',
        side: 'buy',
        type: 'market',
        time_in_force: 'day',
        status: 'new',
        order_class: 'bracket',
        legs: [
          {
            id: 'leg-1',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'sell',
            type: 'limit',
            limit_price: '160.00',
            status: 'pending',
          },
          {
            id: 'leg-2',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '0',
            side: 'sell',
            type: 'stop',
            stop_price: '140.00',
            status: 'pending',
          },
        ],
      }

      const mapped = adapter._mapOrder(alpacaOrder)

      expect(mapped.orderClass).toBe('bracket')
      expect(mapped.legs.length).toBe(2)
      expect(mapped.legs[0].limitPrice).toBe(160)
      expect(mapped.legs[1].stopPrice).toBe(140)
    })
  })

  // =============================================
  // WEBSOCKET STREAMING
  // =============================================

  describe('subscribeToUpdates', () => {
    beforeEach(() => {
      adapter.streamUrl = 'wss://paper-api.alpaca.markets/stream'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should create WebSocket connection', () => {
      adapter.subscribeToUpdates({ trades: true })

      expect(MockWebSocket.lastInstance).toBeDefined()
      expect(MockWebSocket.lastInstance.url).toBe('wss://paper-api.alpaca.markets/stream')
    })

    it('should authenticate on connection', () => {
      adapter.subscribeToUpdates({ trades: true })

      // Manually trigger onopen
      const ws = MockWebSocket.lastInstance
      ws.triggerOpen()

      expect(MockWebSocket.lastMessage).toBeDefined()
      expect(MockWebSocket.lastMessage.action).toBe('auth')
      expect(MockWebSocket.lastMessage.key).toBe('test-key')
      expect(MockWebSocket.lastMessage.secret).toBe('test-secret')
    })

    it('should close existing connection before creating new one', () => {
      adapter.subscribeToUpdates({ trades: true })
      const firstWs = MockWebSocket.lastInstance

      adapter.subscribeToUpdates({ trades: true })

      expect(firstWs.readyState).toBe(MockWebSocket.CLOSED)
    })
  })

  describe('unsubscribeFromUpdates', () => {
    beforeEach(() => {
      adapter.streamUrl = 'wss://paper-api.alpaca.markets/stream'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should close WebSocket and clear reference', () => {
      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.instances[0]

      adapter.unsubscribeFromUpdates()

      expect(ws.readyState).toBe(WebSocket.CLOSED)
      expect(adapter.websocket).toBeNull()
    })

    it('should reset reconnect attempts', () => {
      adapter.reconnectAttempts = 3
      adapter.unsubscribeFromUpdates()

      expect(adapter.reconnectAttempts).toBe(0)
    })
  })

  describe('WebSocket message handling', () => {
    beforeEach(() => {
      adapter.streamUrl = 'wss://paper-api.alpaca.markets/stream'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
    })

    it('should emit streamConnected on successful auth', () => {
      const listener = vi.fn()
      adapter.on('streamConnected', listener)

      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      ws.simulateMessage([{ T: 'success', msg: 'authenticated' }])

      expect(listener).toHaveBeenCalled()
    })

    it('should handle trade updates', () => {
      const listener = vi.fn()
      adapter.on('orderFilled', listener)

      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      ws.simulateMessage([
        {
          T: 'trade_update',
          event: 'fill',
          order: {
            id: 'order-123',
            symbol: 'AAPL',
            qty: '10',
            filled_qty: '10',
            side: 'buy',
            type: 'market',
            status: 'filled',
          },
        },
      ])

      expect(listener).toHaveBeenCalled()
    })

    it('should handle quote updates', () => {
      const listener = vi.fn()
      adapter.on('quoteUpdate', listener)

      adapter.subscribeToUpdates({ quotes: true, symbols: ['AAPL'] })
      const ws = MockWebSocket.lastInstance

      ws.simulateMessage([
        {
          T: 'q',
          S: 'AAPL',
          bp: 175.4,
          bs: 100,
          ap: 175.5,
          as: 200,
          t: '2024-01-15T10:00:00Z',
        },
      ])

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: 'AAPL',
          bidPrice: 175.4,
          askPrice: 175.5,
        })
      )
    })

    it('should handle bar updates', () => {
      const listener = vi.fn()
      adapter.on('barUpdate', listener)

      adapter.subscribeToUpdates({ bars: true, symbols: ['AAPL'] })
      const ws = MockWebSocket.lastInstance

      ws.simulateMessage([
        {
          T: 'b',
          S: 'AAPL',
          o: 174,
          h: 176,
          l: 173.5,
          c: 175.5,
          v: 1000000,
          t: '2024-01-15T10:00:00Z',
        },
      ])

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: 'AAPL',
          open: 174,
          close: 175.5,
        })
      )
    })

    it('should handle WebSocket errors', () => {
      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      ws.simulateMessage([{ T: 'error', msg: 'Authentication failed' }])

      expect(adapter.lastError).toBeDefined()
    })
  })

  describe('reconnection', () => {
    beforeEach(() => {
      adapter.streamUrl = 'wss://paper-api.alpaca.markets/stream'
      adapter.apiKey = 'test-key'
      adapter.secretKey = 'test-secret'
      MockWebSocket.instances = []
    })

    it('should emit reconnecting event on disconnect', () => {
      const listener = vi.fn()
      adapter.on('reconnecting', listener)

      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      // Simulate disconnect
      ws.close()

      // The reconnecting event is emitted synchronously before setTimeout
      expect(listener).toHaveBeenCalledWith({
        attempt: 1,
        delay: 1000,
      })
    })

    it('should increment reconnect attempts on disconnect', () => {
      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      expect(adapter.reconnectAttempts).toBe(0)

      ws.close()

      expect(adapter.reconnectAttempts).toBe(1)
    })

    it('should set status to RECONNECTING', () => {
      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      ws.close()

      expect(adapter.connectionStatus).toBe(CONNECTION_STATUS.RECONNECTING)
    })

    it('should set error after max reconnect attempts', () => {
      adapter.maxReconnectAttempts = 0 // Already at max

      adapter.subscribeToUpdates({ trades: true })
      const ws = MockWebSocket.lastInstance

      ws.close()

      expect(adapter.lastError).toBeDefined()
      expect(adapter.lastError.message).toContain('Max reconnect attempts')
    })

    it('should calculate exponential backoff delay', () => {
      const listener = vi.fn()
      adapter.on('reconnecting', listener)

      adapter.subscribeToUpdates({ trades: true })
      MockWebSocket.lastInstance.close()

      // First attempt: 1000 * 2^0 = 1000ms
      expect(listener).toHaveBeenCalledWith({
        attempt: 1,
        delay: 1000,
      })
    })
  })
})
