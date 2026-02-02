# Broker Adapters Architecture

## Overview

NORTHSTAR uses the Adapter Pattern to provide a unified interface for multiple broker integrations. This allows the application to support different brokers while maintaining consistent behavior.

## Class Hierarchy

```
                    ┌─────────────────┐
                    │  EventEmitter   │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  BrokerAdapter  │
                    │    (Abstract)   │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
┌───────▼───────┐   ┌────────▼────────┐  ┌───────▼───────┐
│ AlpacaAdapter │   │  IBKRAdapter   │  │BinanceAdapter │
└───────────────┘   └─────────────────┘  └───────────────┘
```

## Base Adapter Interface

The `BrokerAdapter` abstract class defines the contract all brokers must implement:

```javascript
// src/services/brokers/base/BrokerAdapter.js

class BrokerAdapter extends EventEmitter {
  // Authentication
  async authenticate(credentials) { /* abstract */ }
  async disconnect() { /* abstract */ }
  isConnected() { return this.connectionStatus === 'connected' }

  // Account
  async getAccount() { /* abstract */ }
  async getBuyingPower() { /* uses getAccount() */ }
  async getPortfolioValue() { /* uses getAccount() */ }

  // Positions
  async getPositions() { /* abstract */ }
  async getPosition(symbol) { /* abstract */ }

  // Orders
  async placeOrder(order) { /* abstract */ }
  async cancelOrder(orderId) { /* abstract */ }
  async getOrderHistory(options) { /* abstract */ }

  // Market Data (optional)
  async subscribeToUpdates(symbols) { /* abstract */ }
  async unsubscribeFromUpdates(symbols) { /* abstract */ }

  // Signal Translation
  translateSignal(signal, context) { /* implemented */ }
}
```

## Enums

```javascript
// Connection Status
CONNECTION_STATUS = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error'
}

// Order Status
ORDER_STATUS = {
  PENDING: 'pending',
  NEW: 'new',
  PARTIALLY_FILLED: 'partially_filled',
  FILLED: 'filled',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
  EXPIRED: 'expired'
}

// Order Side
ORDER_SIDE = {
  BUY: 'buy',
  SELL: 'sell'
}

// Order Type
ORDER_TYPE = {
  MARKET: 'market',
  LIMIT: 'limit',
  STOP: 'stop',
  STOP_LIMIT: 'stop_limit',
  TRAILING_STOP: 'trailing_stop'
}

// Time in Force
TIME_IN_FORCE = {
  DAY: 'day',
  GTC: 'gtc',  // Good 'til canceled
  IOC: 'ioc',  // Immediate or cancel
  FOK: 'fok'   // Fill or kill
}
```

## Alpaca Adapter

Location: `src/services/brokers/alpaca/AlpacaAdapter.js`

### Features
- Paper and live trading
- Real-time WebSocket streaming
- Fractional shares support
- Extended hours trading

### Authentication
```javascript
const alpaca = new AlpacaAdapter()
await alpaca.authenticate({
  apiKey: 'YOUR_API_KEY',
  secretKey: 'YOUR_SECRET_KEY',
  paper: true  // Use paper trading endpoint
})
```

### WebSocket Events
```javascript
alpaca.on('trade', (data) => {
  // Real-time trade data
  console.log(data.symbol, data.price, data.size)
})

alpaca.on('quote', (data) => {
  // Real-time quote data
  console.log(data.symbol, data.bid, data.ask)
})

alpaca.on('bar', (data) => {
  // Real-time bar data (minute aggregates)
  console.log(data.symbol, data.open, data.close)
})
```

## IBKR Adapter

Location: `src/services/brokers/ibkr/IBKRAdapter.js`

### Features
- Stocks, options, futures, forex
- Complex order types
- TWS Gateway integration

### Notes
- Requires TWS or IB Gateway running locally
- Client Portal API for web access

## Binance Adapter

Location: `src/services/brokers/binance/BinanceAdapter.js`

### Features
- Spot and margin trading
- WebSocket for market data
- Testnet support for paper trading

## Coinbase Adapter

Location: `src/services/brokers/coinbase/CoinbaseAdapter.js`

### Features
- Crypto trading
- Advanced Trade API
- Pro account support

## Signal Translation

The base adapter provides a `translateSignal` method that converts strategy signals into broker orders:

```javascript
// Strategy generates a signal
const signal = {
  action: 'buy',      // 'buy' | 'sell' | 'hold'
  size: 0.5,          // Fractional position size (50% of buying power)
  // OR
  size: 100,          // Fixed quantity
  type: 'market',     // Order type
  stopLoss: 0.02,     // Optional: 2% stop loss
  takeProfit: 0.05    // Optional: 5% take profit
}

// Context for translation
const context = {
  symbol: 'AAPL',
  currentPrice: 175.50,
  buyingPower: 10000,
  positionValue: 0
}

// Adapter translates to order
const order = adapter.translateSignal(signal, context)
// {
//   symbol: 'AAPL',
//   side: 'buy',
//   type: 'market',
//   qty: 28,  // (10000 * 0.5) / 175.50
//   time_in_force: 'day'
// }
```

## Event System

All adapters emit events for real-time updates:

```javascript
// Connection events
adapter.on('connected', () => {})
adapter.on('disconnected', (reason) => {})
adapter.on('reconnecting', (attempt) => {})
adapter.on('error', (error) => {})

// Account events
adapter.on('accountUpdate', (account) => {})
adapter.on('positionUpdate', (position) => {})

// Order events
adapter.on('orderUpdate', (order) => {})
adapter.on('orderFilled', (order) => {})
adapter.on('orderRejected', (order, reason) => {})

// Market data events
adapter.on('trade', (trade) => {})
adapter.on('quote', (quote) => {})
adapter.on('bar', (bar) => {})
```

## Error Handling

```javascript
try {
  await adapter.placeOrder(order)
} catch (error) {
  if (error.code === 'INSUFFICIENT_FUNDS') {
    // Handle insufficient buying power
  } else if (error.code === 'INVALID_ORDER') {
    // Handle invalid order parameters
  } else if (error.code === 'RATE_LIMITED') {
    // Handle rate limiting
  }
}
```

## Adding a New Broker

1. Create adapter file in `src/services/brokers/{broker}/`
2. Extend `BrokerAdapter` base class
3. Implement all abstract methods
4. Add broker-specific features
5. Export from `src/services/brokers/index.js`
6. Add tests in `{broker}Adapter.test.js`

```javascript
// src/services/brokers/newbroker/NewBrokerAdapter.js
import { BrokerAdapter, CONNECTION_STATUS } from '../base/BrokerAdapter'

export class NewBrokerAdapter extends BrokerAdapter {
  constructor() {
    super('NewBroker')
  }

  async authenticate(credentials) {
    // Implement authentication
  }

  async disconnect() {
    // Implement disconnect
  }

  async getAccount() {
    // Return normalized account data
  }

  async getPositions() {
    // Return normalized positions
  }

  async placeOrder(order) {
    // Submit order to broker
  }

  // ... implement other required methods
}
```

## Testing

Each adapter has a test file with mocked API responses:

```javascript
// AlpacaAdapter.test.js
describe('AlpacaAdapter', () => {
  it('should authenticate with valid credentials', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'account-123' })
    })

    await adapter.authenticate({
      apiKey: 'test-key',
      secretKey: 'test-secret',
      paper: true
    })

    expect(adapter.isConnected()).toBe(true)
  })
})
```
