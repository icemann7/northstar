/**
 * Base Broker Adapter Tests
 *
 * Tests for the abstract BrokerAdapter base class.
 * Tests connection status, signal translation, and utility methods.
 *
 * Target: 85% line coverage
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  BrokerAdapter,
  CONNECTION_STATUS,
  ORDER_STATUS,
  ORDER_SIDE,
  ORDER_TYPE,
  TIME_IN_FORCE,
} from './BrokerAdapter'

// Concrete implementation for testing
class TestBrokerAdapter extends BrokerAdapter {
  constructor() {
    super('TestBroker')
  }

  async authenticate(credentials) {
    if (credentials.valid) {
      this._setConnectionStatus(CONNECTION_STATUS.CONNECTED)
      return { success: true }
    }
    throw new Error('Invalid credentials')
  }

  async disconnect() {
    this._setConnectionStatus(CONNECTION_STATUS.DISCONNECTED)
  }

  async getAccount() {
    return {
      id: 'test-account',
      buyingPower: 50000,
      portfolioValue: 100000,
    }
  }

  async getPositions() {
    return [
      { symbol: 'AAPL', shares: 100 },
      { symbol: 'GOOGL', shares: 50 },
    ]
  }

  async closePosition(symbol) {
    return { success: true, symbol }
  }

  async closeAllPositions() {
    return [{ symbol: 'AAPL' }, { symbol: 'GOOGL' }]
  }

  async placeOrder(order) {
    return { id: 'order-123', ...order }
  }

  async getOrder(orderId) {
    return { id: orderId, status: ORDER_STATUS.FILLED }
  }

  async getOpenOrders() {
    return [{ id: 'order-1' }, { id: 'order-2' }]
  }

  async cancelOrder(_orderId) {
    return true
  }

  async cancelAllOrders() {
    return 2
  }

  async getQuote(symbol) {
    return { symbol, price: 150, bid: 149.9, ask: 150.1 }
  }

  subscribeToUpdates(options) {
    this._subscriptionOptions = options
  }

  unsubscribeFromUpdates() {
    this._subscriptionOptions = null
  }
}

describe('BrokerAdapter', () => {
  let adapter

  beforeEach(() => {
    adapter = new TestBrokerAdapter()
  })

  // =============================================
  // CONSTRUCTOR & INITIALIZATION
  // =============================================

  describe('constructor', () => {
    it('should initialize with broker name', () => {
      expect(adapter.name).toBe('TestBroker')
    })

    it('should start disconnected', () => {
      expect(adapter.connectionStatus).toBe(CONNECTION_STATUS.DISCONNECTED)
    })

    it('should default to paper trading', () => {
      expect(adapter.isPaper).toBe(true)
    })

    it('should initialize empty positions map', () => {
      expect(adapter.positions.size).toBe(0)
    })

    it('should initialize empty orders map', () => {
      expect(adapter.orders.size).toBe(0)
    })

    it('should have null last error', () => {
      expect(adapter.lastError).toBeNull()
    })
  })

  // =============================================
  // CONNECTION STATUS
  // =============================================

  describe('isConnected', () => {
    it('should return false when disconnected', () => {
      expect(adapter.isConnected()).toBe(false)
    })

    it('should return true when connected', async () => {
      await adapter.authenticate({ valid: true })
      expect(adapter.isConnected()).toBe(true)
    })

    it('should return false when connecting', () => {
      adapter._setConnectionStatus(CONNECTION_STATUS.CONNECTING)
      expect(adapter.isConnected()).toBe(false)
    })

    it('should return false when in error state', () => {
      adapter._setConnectionStatus(CONNECTION_STATUS.ERROR)
      expect(adapter.isConnected()).toBe(false)
    })

    it('should return false when reconnecting', () => {
      adapter._setConnectionStatus(CONNECTION_STATUS.RECONNECTING)
      expect(adapter.isConnected()).toBe(false)
    })
  })

  describe('_setConnectionStatus', () => {
    it('should update connection status', () => {
      adapter._setConnectionStatus(CONNECTION_STATUS.CONNECTING)
      expect(adapter.connectionStatus).toBe(CONNECTION_STATUS.CONNECTING)
    })

    it('should emit connectionStatusChanged event', () => {
      const listener = vi.fn()
      adapter.on('connectionStatusChanged', listener)

      adapter._setConnectionStatus(CONNECTION_STATUS.CONNECTED)

      expect(listener).toHaveBeenCalledWith({
        previousStatus: CONNECTION_STATUS.DISCONNECTED,
        status: CONNECTION_STATUS.CONNECTED,
      })
    })
  })

  describe('_setError', () => {
    it('should set last error', () => {
      const error = new Error('Test error')
      adapter._setError(error)
      expect(adapter.lastError).toBe(error)
    })

    it('should emit error event', () => {
      const listener = vi.fn()
      adapter.on('error', listener)

      const error = new Error('Test error')
      adapter._setError(error)

      expect(listener).toHaveBeenCalledWith(error)
    })
  })

  // =============================================
  // ACCOUNT METHODS
  // =============================================

  describe('getBuyingPower', () => {
    it('should return buying power from account', async () => {
      const buyingPower = await adapter.getBuyingPower()
      expect(buyingPower).toBe(50000)
    })

    it('should return 0 if account is null', async () => {
      const emptyAdapter = new (class extends BrokerAdapter {
        constructor() {
          super('Empty')
        }
        async getAccount() {
          return null
        }
      })()

      const buyingPower = await emptyAdapter.getBuyingPower()
      expect(buyingPower).toBe(0)
    })
  })

  describe('getPortfolioValue', () => {
    it('should return portfolio value from account', async () => {
      const value = await adapter.getPortfolioValue()
      expect(value).toBe(100000)
    })

    it('should return 0 if account is null', async () => {
      const emptyAdapter = new (class extends BrokerAdapter {
        constructor() {
          super('Empty')
        }
        async getAccount() {
          return null
        }
      })()

      const value = await emptyAdapter.getPortfolioValue()
      expect(value).toBe(0)
    })
  })

  // =============================================
  // POSITION METHODS
  // =============================================

  describe('getPosition', () => {
    it('should return position for symbol', async () => {
      const position = await adapter.getPosition('AAPL')
      expect(position.symbol).toBe('AAPL')
      expect(position.shares).toBe(100)
    })

    it('should return null for non-existent position', async () => {
      const position = await adapter.getPosition('MSFT')
      expect(position).toBeNull()
    })
  })

  // =============================================
  // MARKET DATA
  // =============================================

  describe('getQuotes', () => {
    it('should return quotes for multiple symbols', async () => {
      const quotes = await adapter.getQuotes(['AAPL', 'GOOGL'])

      expect(quotes.AAPL.symbol).toBe('AAPL')
      expect(quotes.GOOGL.symbol).toBe('GOOGL')
    })

    it('should handle errors for individual symbols', async () => {
      const errorAdapter = new (class extends BrokerAdapter {
        constructor() {
          super('Error')
        }
        async getQuote(symbol) {
          if (symbol === 'BAD') throw new Error('Invalid symbol')
          return { symbol, price: 100 }
        }
      })()

      const quotes = await errorAdapter.getQuotes(['AAPL', 'BAD'])

      expect(quotes.AAPL.symbol).toBe('AAPL')
      expect(quotes.BAD.error).toBe('Invalid symbol')
    })
  })

  // =============================================
  // SIGNAL TRANSLATION
  // =============================================

  describe('translateSignal', () => {
    const baseContext = {
      symbol: 'AAPL',
      currentPrice: 150,
      buyingPower: 15000,
      position: null,
    }

    describe('buy signals', () => {
      it('should translate buy signal with numeric size', () => {
        const signal = { action: 'buy', size: 10 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.symbol).toBe('AAPL')
        expect(order.side).toBe(ORDER_SIDE.BUY)
        expect(order.qty).toBe(10)
        expect(order.type).toBe(ORDER_TYPE.MARKET)
        expect(order.timeInForce).toBe(TIME_IN_FORCE.DAY)
      })

      it('should translate buy signal with percentage size', () => {
        const signal = { action: 'buy', size: '50%' }
        const order = adapter.translateSignal(signal, baseContext)

        // 50% of $15000 buying power at $150 = 50 shares
        expect(order.qty).toBe(50)
      })

      it('should translate buy signal with "all" size', () => {
        const signal = { action: 'buy', size: 'all' }
        const order = adapter.translateSignal(signal, baseContext)

        // All $15000 buying power at $150 = 100 shares
        expect(order.qty).toBe(100)
      })
    })

    describe('sell signals', () => {
      it('should translate sell signal with "all" size', () => {
        const signal = { action: 'sell', size: 'all' }
        const context = { ...baseContext, position: { shares: 50 } }
        const order = adapter.translateSignal(signal, context)

        expect(order.side).toBe(ORDER_SIDE.SELL)
        expect(order.qty).toBe(50)
      })

      it('should translate sell signal with numeric size', () => {
        const signal = { action: 'sell', size: 20 }
        const context = { ...baseContext, position: { shares: 50 } }
        const order = adapter.translateSignal(signal, context)

        expect(order.qty).toBe(20)
      })
    })

    describe('short signals', () => {
      it('should translate short signal', () => {
        const signal = { action: 'short', size: 10 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.side).toBe(ORDER_SIDE.SELL)
        expect(order.qty).toBe(10)
      })
    })

    describe('cover signals', () => {
      it('should translate cover signal', () => {
        const signal = { action: 'cover' }
        const context = { ...baseContext, position: { shares: -30 } }
        const order = adapter.translateSignal(signal, context)

        expect(order.side).toBe(ORDER_SIDE.BUY)
        expect(order.qty).toBe(30)
      })
    })

    describe('order types', () => {
      it('should translate limit order', () => {
        const signal = { action: 'buy', size: 10, type: 'limit', limitPrice: 145 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.type).toBe(ORDER_TYPE.LIMIT)
        expect(order.limitPrice).toBe(145)
      })

      it('should translate stop order', () => {
        const signal = { action: 'sell', size: 'all', type: 'stop', stopPrice: 140 }
        const context = { ...baseContext, position: { shares: 10 } }
        const order = adapter.translateSignal(signal, context)

        expect(order.type).toBe(ORDER_TYPE.STOP)
        expect(order.stopPrice).toBe(140)
      })

      it('should translate stop limit order', () => {
        const signal = {
          action: 'sell',
          size: 'all',
          type: 'stop_limit',
          stopPrice: 140,
          limitPrice: 139,
        }
        const context = { ...baseContext, position: { shares: 10 } }
        const order = adapter.translateSignal(signal, context)

        expect(order.type).toBe(ORDER_TYPE.STOP_LIMIT)
        expect(order.stopPrice).toBe(140)
        expect(order.limitPrice).toBe(139)
      })
    })

    describe('bracket orders', () => {
      it('should include stop loss', () => {
        const signal = { action: 'buy', size: 10, stopLoss: 140 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.stopLoss).toBe(140)
      })

      it('should include take profit', () => {
        const signal = { action: 'buy', size: 10, takeProfit: 160 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.takeProfit).toBe(160)
      })

      it('should include both stop loss and take profit', () => {
        const signal = { action: 'buy', size: 10, stopLoss: 140, takeProfit: 160 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order.stopLoss).toBe(140)
        expect(order.takeProfit).toBe(160)
      })
    })

    describe('edge cases', () => {
      it('should return null for unknown action', () => {
        const signal = { action: 'unknown', size: 10 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order).toBeNull()
      })

      it('should return null for zero quantity', () => {
        const signal = { action: 'buy', size: 0 }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order).toBeNull()
      })

      it('should return null for invalid size string', () => {
        const signal = { action: 'buy', size: 'invalid' }
        const order = adapter.translateSignal(signal, baseContext)

        expect(order).toBeNull()
      })
    })
  })

  describe('_calculateQuantity', () => {
    it('should floor numeric size', () => {
      const qty = adapter._calculateQuantity(10.7, {}, 'buy')
      expect(qty).toBe(10)
    })

    it('should calculate "all" for buy', () => {
      const context = { buyingPower: 1500, currentPrice: 100 }
      const qty = adapter._calculateQuantity('all', context, 'buy')
      expect(qty).toBe(15)
    })

    it('should calculate "all" for sell', () => {
      const context = { position: { shares: 25 } }
      const qty = adapter._calculateQuantity('all', context, 'sell')
      expect(qty).toBe(25)
    })

    it('should calculate "all" for cover', () => {
      const context = { position: { shares: -30 } }
      const qty = adapter._calculateQuantity('all', context, 'cover')
      expect(qty).toBe(30)
    })

    it('should calculate percentage', () => {
      const context = { buyingPower: 10000, currentPrice: 100 }
      const qty = adapter._calculateQuantity('25%', context, 'buy')
      expect(qty).toBe(25) // 25% of $10000 at $100 = 25 shares
    })

    it('should return 0 for invalid size', () => {
      const qty = adapter._calculateQuantity({}, {}, 'buy')
      expect(qty).toBe(0)
    })
  })

  // =============================================
  // BROKER INFO
  // =============================================

  describe('getBrokerInfo', () => {
    it('should return broker info', () => {
      const info = adapter.getBrokerInfo()

      expect(info.name).toBe('TestBroker')
      expect(info.isPaper).toBe(true)
      expect(info.connectionStatus).toBe(CONNECTION_STATUS.DISCONNECTED)
      expect(info.lastError).toBeNull()
    })

    it('should include last error if present', () => {
      const error = new Error('Test error')
      adapter._setError(error)

      const info = adapter.getBrokerInfo()
      expect(info.lastError).toBe(error)
    })
  })

  // =============================================
  // ABSTRACT METHOD ENFORCEMENT
  // =============================================

  describe('abstract methods', () => {
    class IncompleteAdapter extends BrokerAdapter {
      constructor() {
        super('Incomplete')
      }
    }

    let incomplete

    beforeEach(() => {
      incomplete = new IncompleteAdapter()
    })

    it('authenticate should throw', async () => {
      await expect(incomplete.authenticate({})).rejects.toThrow(
        'authenticate() must be implemented by subclass'
      )
    })

    it('disconnect should throw', async () => {
      await expect(incomplete.disconnect()).rejects.toThrow(
        'disconnect() must be implemented by subclass'
      )
    })

    it('getAccount should throw', async () => {
      await expect(incomplete.getAccount()).rejects.toThrow(
        'getAccount() must be implemented by subclass'
      )
    })

    it('getPositions should throw', async () => {
      await expect(incomplete.getPositions()).rejects.toThrow(
        'getPositions() must be implemented by subclass'
      )
    })

    it('closePosition should throw', async () => {
      await expect(incomplete.closePosition('AAPL')).rejects.toThrow(
        'closePosition() must be implemented by subclass'
      )
    })

    it('closeAllPositions should throw', async () => {
      await expect(incomplete.closeAllPositions()).rejects.toThrow(
        'closeAllPositions() must be implemented by subclass'
      )
    })

    it('placeOrder should throw', async () => {
      await expect(incomplete.placeOrder({})).rejects.toThrow(
        'placeOrder() must be implemented by subclass'
      )
    })

    it('getOrder should throw', async () => {
      await expect(incomplete.getOrder('id')).rejects.toThrow(
        'getOrder() must be implemented by subclass'
      )
    })

    it('getOpenOrders should throw', async () => {
      await expect(incomplete.getOpenOrders()).rejects.toThrow(
        'getOpenOrders() must be implemented by subclass'
      )
    })

    it('cancelOrder should throw', async () => {
      await expect(incomplete.cancelOrder('id')).rejects.toThrow(
        'cancelOrder() must be implemented by subclass'
      )
    })

    it('cancelAllOrders should throw', async () => {
      await expect(incomplete.cancelAllOrders()).rejects.toThrow(
        'cancelAllOrders() must be implemented by subclass'
      )
    })

    it('getQuote should throw', async () => {
      await expect(incomplete.getQuote('AAPL')).rejects.toThrow(
        'getQuote() must be implemented by subclass'
      )
    })

    it('subscribeToUpdates should throw', () => {
      expect(() => incomplete.subscribeToUpdates()).toThrow(
        'subscribeToUpdates() must be implemented by subclass'
      )
    })

    it('unsubscribeFromUpdates should throw', () => {
      expect(() => incomplete.unsubscribeFromUpdates()).toThrow(
        'unsubscribeFromUpdates() must be implemented by subclass'
      )
    })
  })

  // =============================================
  // ENUMS
  // =============================================

  describe('enums', () => {
    it('should export CONNECTION_STATUS', () => {
      expect(CONNECTION_STATUS.DISCONNECTED).toBe('disconnected')
      expect(CONNECTION_STATUS.CONNECTING).toBe('connecting')
      expect(CONNECTION_STATUS.CONNECTED).toBe('connected')
      expect(CONNECTION_STATUS.RECONNECTING).toBe('reconnecting')
      expect(CONNECTION_STATUS.ERROR).toBe('error')
    })

    it('should export ORDER_STATUS', () => {
      expect(ORDER_STATUS.PENDING).toBe('pending')
      expect(ORDER_STATUS.NEW).toBe('new')
      expect(ORDER_STATUS.PARTIALLY_FILLED).toBe('partially_filled')
      expect(ORDER_STATUS.FILLED).toBe('filled')
      expect(ORDER_STATUS.CANCELLED).toBe('cancelled')
      expect(ORDER_STATUS.REJECTED).toBe('rejected')
      expect(ORDER_STATUS.EXPIRED).toBe('expired')
    })

    it('should export ORDER_SIDE', () => {
      expect(ORDER_SIDE.BUY).toBe('buy')
      expect(ORDER_SIDE.SELL).toBe('sell')
    })

    it('should export ORDER_TYPE', () => {
      expect(ORDER_TYPE.MARKET).toBe('market')
      expect(ORDER_TYPE.LIMIT).toBe('limit')
      expect(ORDER_TYPE.STOP).toBe('stop')
      expect(ORDER_TYPE.STOP_LIMIT).toBe('stop_limit')
      expect(ORDER_TYPE.TRAILING_STOP).toBe('trailing_stop')
    })

    it('should export TIME_IN_FORCE', () => {
      expect(TIME_IN_FORCE.DAY).toBe('day')
      expect(TIME_IN_FORCE.GTC).toBe('gtc')
      expect(TIME_IN_FORCE.IOC).toBe('ioc')
      expect(TIME_IN_FORCE.FOK).toBe('fok')
    })
  })
})
