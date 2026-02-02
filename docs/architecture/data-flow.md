# Data Flow Architecture

## Overview

This document describes how market data flows through NORTHSTAR from external APIs to the user interface.

## Data Sources

### Market Data Providers

```
┌─────────────────────────────────────────────────────────────┐
│                    EXTERNAL PROVIDERS                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │Alpha Vantage │  │Yahoo Finance │  │  Polygon.io  │      │
│  │   (Stocks)   │  │   (Stocks)   │  │(Stocks/Crypto)│     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                 │                 │               │
│  ┌──────┴───────┐  ┌──────┴───────┐  ┌──────┴───────┐      │
│  │  CoinGecko   │  │   Binance    │  │   Coinbase   │      │
│  │   (Crypto)   │  │   (Crypto)   │  │   (Crypto)   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Provider Priority

```javascript
// src/services/marketData/config.js
export const PROVIDER_PRIORITY = {
  stocks: ['alphaVantage', 'yahoo', 'polygon'],
  crypto: ['coingecko', 'binance', 'coinbase']
}
```

## Data Flow Stages

### 1. Request Initiation

```
UI Component
     │
     ▼
┌─────────────────┐
│  Market Lookup  │ ◀── Single entry point for all market data
│    Service      │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Feed Balancer  │ ◀── Load balancing and rate limiting
│                 │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Provider     │ ◀── Specific API implementation
│    Adapter      │
└─────────────────┘
```

### 2. Market Lookup Service

Location: `src/services/marketLookup.js`

```javascript
// Unified interface for market data
export async function fetchQuote(symbol, options = {}) {
  const provider = selectProvider(symbol, options)
  const cached = checkCache(symbol)

  if (cached && !isStale(cached)) {
    return cached
  }

  const quote = await provider.fetchQuote(symbol)
  updateCache(symbol, quote)

  return normalize(quote)
}

export async function searchSymbols(query) {
  // Cross-provider symbol search
}

export async function fetchHistorical(symbol, startDate, endDate) {
  // Historical OHLCV data
}
```

### 3. Provider Adapters

Location: `src/services/marketData/providers/`

Each provider implements a common interface:

```javascript
// Provider interface
{
  name: 'alphaVantage',

  async fetchQuote(symbol) {
    // Returns normalized quote
  },

  async fetchHistorical(symbol, start, end) {
    // Returns normalized OHLCV data
  },

  async search(query) {
    // Returns symbol search results
  }
}
```

### 4. Data Normalization

All providers return data in a normalized format:

```javascript
// Normalized quote
{
  symbol: 'AAPL',
  price: 175.50,
  change: 2.35,
  changePercent: 1.36,
  volume: 45678900,
  open: 173.15,
  high: 176.20,
  low: 172.80,
  previousClose: 173.15,
  timestamp: 1704067200000
}

// Normalized OHLCV
{
  date: '2024-01-01',
  open: 173.15,
  high: 176.20,
  low: 172.80,
  close: 175.50,
  volume: 45678900
}
```

## Caching Strategy

### Cache Layers

```
┌─────────────────────────────────────────────────┐
│                  CACHE LAYERS                   │
├─────────────────────────────────────────────────┤
│                                                 │
│  Layer 1: Memory Cache (TTL: 1 minute)          │
│  ┌─────────────────────────────────────┐        │
│  │ Real-time quotes, active symbols    │        │
│  └─────────────────────────────────────┘        │
│                    │                            │
│                    ▼                            │
│  Layer 2: Session Storage (TTL: 15 minutes)     │
│  ┌─────────────────────────────────────┐        │
│  │ Recent searches, intraday data      │        │
│  └─────────────────────────────────────┘        │
│                    │                            │
│                    ▼                            │
│  Layer 3: Local Storage (TTL: 24 hours)         │
│  ┌─────────────────────────────────────┐        │
│  │ Historical data, symbol metadata    │        │
│  └─────────────────────────────────────┘        │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Cache Key Format

```javascript
// Quote cache
`quote:${symbol}:${Date.now() / 60000 | 0}` // Minute-bucketed

// Historical cache
`historical:${symbol}:${startDate}:${endDate}`

// Search cache
`search:${query.toLowerCase()}`
```

## Real-Time Updates

### WebSocket Connections

```
┌─────────────────────────────────────────────────────────────┐
│                   REAL-TIME DATA FLOW                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  WebSocket Server              Client                       │
│       │                           │                         │
│       │◀── Connect ───────────────│                         │
│       │                           │                         │
│       │── Auth Response ─────────▶│                         │
│       │                           │                         │
│       │◀── Subscribe ['AAPL'] ────│                         │
│       │                           │                         │
│       │── Trade { AAPL, 175.50 }─▶│──▶ FeedContext         │
│       │                           │        │                │
│       │── Quote { AAPL, bid/ask }▶│──▶ UI Components       │
│       │                           │                         │
│       │── Bar { AAPL, OHLCV } ───▶│──▶ Charts              │
│       │                           │                         │
└─────────────────────────────────────────────────────────────┘
```

### Feed Context

Location: `src/contexts/FeedContext.jsx`

```javascript
const FeedContext = createContext()

export function FeedProvider({ children }) {
  const [quotes, setQuotes] = useState(new Map())
  const [subscriptions, setSubscriptions] = useState(new Set())
  const wsRef = useRef(null)

  const subscribe = useCallback((symbols) => {
    // Add to subscriptions and send to WebSocket
  }, [])

  const unsubscribe = useCallback((symbols) => {
    // Remove from subscriptions
  }, [])

  return (
    <FeedContext.Provider value={{ quotes, subscribe, unsubscribe }}>
      {children}
    </FeedContext.Provider>
  )
}
```

## Rate Limiting

### Feed Balancer

Location: `src/utils/feedBalancer.js`

```javascript
class FeedBalancer {
  constructor(options) {
    this.requestsPerSecond = options.rps || 5
    this.queue = []
    this.lastRequest = 0
  }

  async execute(fn) {
    const now = Date.now()
    const elapsed = now - this.lastRequest
    const minInterval = 1000 / this.requestsPerSecond

    if (elapsed < minInterval) {
      await delay(minInterval - elapsed)
    }

    this.lastRequest = Date.now()
    return fn()
  }
}
```

### Provider Rate Limits

| Provider      | Requests/min | Requests/day |
|---------------|--------------|--------------|
| Alpha Vantage | 5            | 500 (free)   |
| Yahoo Finance | 100          | Unlimited    |
| Polygon.io    | 5            | Unlimited    |
| CoinGecko     | 10           | Unlimited    |

## Error Handling

### Failover Strategy

```javascript
async function fetchWithFailover(symbol, providers) {
  for (const provider of providers) {
    try {
      return await provider.fetchQuote(symbol)
    } catch (error) {
      if (error.code === 'RATE_LIMITED') {
        // Try next provider
        continue
      }
      if (error.code === 'NOT_FOUND') {
        // Symbol doesn't exist on this provider
        continue
      }
      // Log but continue to next provider
      console.warn(`Provider ${provider.name} failed:`, error.message)
    }
  }

  throw new Error(`All providers failed for ${symbol}`)
}
```

### Error Types

```javascript
export const DATA_ERRORS = {
  RATE_LIMITED: 'rate_limited',
  NOT_FOUND: 'not_found',
  INVALID_SYMBOL: 'invalid_symbol',
  NETWORK_ERROR: 'network_error',
  PROVIDER_ERROR: 'provider_error',
  CACHE_MISS: 'cache_miss'
}
```

## Data Transformation Pipeline

```
Raw API Response
       │
       ▼
┌──────────────┐
│   Validate   │ ◀── Schema validation
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Transform   │ ◀── Field mapping
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Normalize   │ ◀── Type coercion, defaults
└──────┬───────┘
       │
       ▼
┌──────────────┐
│   Enrich     │ ◀── Calculated fields
└──────┬───────┘
       │
       ▼
Normalized Data
```

## Usage Examples

### Fetch Current Quote

```javascript
import { fetchQuote } from '../services/marketLookup'

const quote = await fetchQuote('AAPL')
console.log(quote.price, quote.change)
```

### Fetch Historical Data

```javascript
import { fetchHistorical } from '../services/marketLookup'

const data = await fetchHistorical('AAPL', '2023-01-01', '2024-01-01')
// Returns array of OHLCV bars
```

### Subscribe to Real-Time Updates

```javascript
import { useFeed } from '../contexts/FeedContext'

function PriceDisplay({ symbol }) {
  const { quotes, subscribe, unsubscribe } = useFeed()

  useEffect(() => {
    subscribe([symbol])
    return () => unsubscribe([symbol])
  }, [symbol])

  const quote = quotes.get(symbol)
  return <div>{quote?.price}</div>
}
```

## Monitoring

### Metrics Tracked

- Request count per provider
- Error rate per provider
- Average response time
- Cache hit rate
- WebSocket connection uptime

### Debug Mode

```javascript
// Enable debug logging
localStorage.setItem('northstar_debug_feed', 'true')

// Logs:
// [Feed] Fetching AAPL from alphaVantage
// [Feed] Cache hit for MSFT
// [Feed] Failover to yahoo for GOOGL
```
