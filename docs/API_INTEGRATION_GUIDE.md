# Options Data API Integration Guide

This guide provides detailed instructions for integrating real-time options data into NORTHSTAR Terminal.

## Overview

NORTHSTAR Terminal integrates with real-time market data providers. Mock/dummy data has been removed from most components—when no data is available, the app displays "--" or an empty state rather than simulated values. For options data specifically, you can configure one of the following providers:

1. **Polygon.io** - Recommended for US stocks and options
2. **Tradier** - Alternative with free delayed data tier
3. **Interactive Brokers** - For existing IBKR account holders

## Recommended Data Providers

### 1. Polygon.io (Recommended for Stocks)

**Pricing:** $29/month (Starter) to $199/month (Business)
**Coverage:** US stocks, options, indices

#### Setup Steps

1. Create an account at https://polygon.io
2. Generate API key from dashboard
3. Store key in `.env` as `VITE_POLYGON_API_KEY`

#### Options Chain Endpoint

```javascript
// GET https://api.polygon.io/v3/reference/options/contracts
// Query params: underlying_ticker, expiration_date, contract_type

const fetchOptionsChain = async (symbol, expiration) => {
  const response = await fetch(
    `https://api.polygon.io/v3/reference/options/contracts?` +
    `underlying_ticker=${symbol}&expiration_date=${expiration}&apiKey=${API_KEY}`
  )
  return response.json()
}
```

#### Options Quote Endpoint

```javascript
// GET https://api.polygon.io/v3/quotes/{optionsTicker}
const fetchOptionQuote = async (optionsTicker) => {
  const response = await fetch(
    `https://api.polygon.io/v3/quotes/${optionsTicker}?apiKey=${API_KEY}`
  )
  return response.json()
}
```

#### Options Snapshot (Real-time)

```javascript
// GET https://api.polygon.io/v3/snapshot/options/{underlyingAsset}
const fetchOptionsSnapshot = async (symbol) => {
  const response = await fetch(
    `https://api.polygon.io/v3/snapshot/options/${symbol}?apiKey=${API_KEY}`
  )
  return response.json()
}
```

#### Rate Limits

| Plan | Calls/Minute | WebSocket |
|------|--------------|-----------|
| Starter | 5 | No |
| Developer | 100 | Yes |
| Business | Unlimited | Yes |

---

### 2. Tradier (Alternative)

**Pricing:** Free tier available (delayed 15min), $10/month for real-time
**Coverage:** US equities and options

#### Setup Steps

1. Register at https://developer.tradier.com
2. Create sandbox application for testing
3. Generate access token from User > Tokens
4. Store in `.env`:
   - `VITE_TRADIER_API_KEY` - Your API access token
   - `VITE_TRADIER_ACCOUNT_NUMBER` - Your account number (for trading features)
5. Set `VITE_OPTIONS_PROVIDER=tradier` to enable

#### Options Chain Endpoint

```javascript
// GET https://api.tradier.com/v1/markets/options/chains
const fetchTradierChain = async (symbol, expiration) => {
  const response = await fetch(
    `https://api.tradier.com/v1/markets/options/chains?symbol=${symbol}&expiration=${expiration}`,
    {
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/json'
      }
    }
  )
  return response.json()
}
```

#### Options Expirations

```javascript
// GET https://api.tradier.com/v1/markets/options/expirations
const fetchExpirations = async (symbol) => {
  const response = await fetch(
    `https://api.tradier.com/v1/markets/options/expirations?symbol=${symbol}`,
    {
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/json'
      }
    }
  )
  const data = await response.json()
  return data.expirations.date
}
```

#### Greeks Endpoint

```javascript
// GET https://api.tradier.com/v1/markets/options/chains?greeks=true
const fetchChainWithGreeks = async (symbol, expiration) => {
  const response = await fetch(
    `https://api.tradier.com/v1/markets/options/chains?symbol=${symbol}&expiration=${expiration}&greeks=true`,
    {
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/json'
      }
    }
  )
  return response.json()
}
```

---

### 3. Interactive Brokers (For Existing IBKR Users)

**Pricing:** Free with brokerage account
**Coverage:** Global markets

#### Already Implemented

The IBKR adapter is already available at: `src/services/brokers/ibkr/IBKRAdapter.js`

#### Usage

```javascript
import { IBKRAdapter } from '../brokers/ibkr'

const ibkr = new IBKRAdapter()

// Connect to IBKR Gateway
await ibkr.connect({ gatewayUrl: 'https://localhost:5000' })

// Fetch options chain
const chain = await ibkr.getMarketData(symbol, 'options')

// Get account positions
const positions = await ibkr.getPositions()
```

#### Prerequisites

1. Install IB Gateway or TWS
2. Enable API connections in settings
3. Configure socket port (default: 7497 for TWS, 4001 for Gateway)
4. Trust the NORTHSTAR application

---

## Implementation in NORTHSTAR

### Step 1: Create Options Data Service

Create a new service file at `src/services/options/optionsDataService.js`:

```javascript
/**
 * Options Data Service
 * Fetches real-time options data from configured provider
 */

const PROVIDERS = {
  POLYGON: 'polygon',
  TRADIER: 'tradier',
  IBKR: 'ibkr',
  MOCK: 'mock'
}

class OptionsDataService {
  constructor() {
    this.provider = import.meta.env.VITE_OPTIONS_PROVIDER || PROVIDERS.MOCK
    this.apiKey = import.meta.env.VITE_POLYGON_API_KEY
    this.tradierToken = import.meta.env.VITE_TRADIER_TOKEN
  }

  async getOptionsChain(symbol, expiration) {
    switch (this.provider) {
      case PROVIDERS.POLYGON:
        return this.fetchPolygonChain(symbol, expiration)
      case PROVIDERS.TRADIER:
        return this.fetchTradierChain(symbol, expiration)
      case PROVIDERS.IBKR:
        return this.fetchIBKRChain(symbol, expiration)
      default:
        return this.getMockChain(symbol, expiration)
    }
  }

  async getExpirations(symbol) {
    switch (this.provider) {
      case PROVIDERS.POLYGON:
        return this.fetchPolygonExpirations(symbol)
      case PROVIDERS.TRADIER:
        return this.fetchTradierExpirations(symbol)
      default:
        return this.getMockExpirations(symbol)
    }
  }

  async getOptionQuote(optionSymbol) {
    switch (this.provider) {
      case PROVIDERS.POLYGON:
        return this.fetchPolygonQuote(optionSymbol)
      case PROVIDERS.TRADIER:
        return this.fetchTradierQuote(optionSymbol)
      default:
        return this.getMockQuote(optionSymbol)
    }
  }

  // Provider-specific implementations below...

  async fetchPolygonChain(symbol, expiration) {
    const response = await fetch(
      `https://api.polygon.io/v3/snapshot/options/${symbol}?` +
      `expiration_date=${expiration}&apiKey=${this.apiKey}`
    )
    const data = await response.json()
    return this.normalizePolygonData(data)
  }

  async fetchTradierChain(symbol, expiration) {
    const response = await fetch(
      `https://api.tradier.com/v1/markets/options/chains?` +
      `symbol=${symbol}&expiration=${expiration}&greeks=true`,
      {
        headers: {
          'Authorization': `Bearer ${this.tradierToken}`,
          'Accept': 'application/json'
        }
      }
    )
    const data = await response.json()
    return this.normalizeTradierData(data)
  }

  getMockChain(symbol, expiration) {
    // NOTE: Mock data generators have been removed from the codebase.
    // When no real API is configured, this returns an empty chain.
    // The UI will display "--" or empty state rather than simulated data.
    console.log('[OptionsData] No provider configured, returning empty chain')
    return Promise.resolve({ symbol, calls: [], puts: [], expirations: [] })
  }

  // Normalize data to common format
  normalizePolygonData(data) {
    // Transform Polygon response to standard format
    return {
      symbol: data.underlying_asset?.ticker,
      expirations: [],
      calls: data.results?.filter(o => o.details?.contract_type === 'call')
        .map(this.normalizeOption) || [],
      puts: data.results?.filter(o => o.details?.contract_type === 'put')
        .map(this.normalizeOption) || []
    }
  }

  normalizeTradierData(data) {
    const options = data.options?.option || []
    return {
      symbol: options[0]?.underlying,
      expirations: [],
      calls: options.filter(o => o.option_type === 'call')
        .map(this.normalizeTradierOption),
      puts: options.filter(o => o.option_type === 'put')
        .map(this.normalizeTradierOption)
    }
  }

  normalizeOption(opt) {
    return {
      strike: opt.details?.strike_price,
      expiration: opt.details?.expiration_date,
      type: opt.details?.contract_type,
      bid: opt.last_quote?.bid,
      ask: opt.last_quote?.ask,
      last: opt.last_trade?.price,
      volume: opt.day?.volume,
      openInterest: opt.open_interest,
      impliedVolatility: opt.implied_volatility,
      greeks: {
        delta: opt.greeks?.delta,
        gamma: opt.greeks?.gamma,
        theta: opt.greeks?.theta,
        vega: opt.greeks?.vega,
        rho: opt.greeks?.rho
      }
    }
  }

  normalizeTradierOption(opt) {
    return {
      strike: opt.strike,
      expiration: opt.expiration_date,
      type: opt.option_type,
      bid: opt.bid,
      ask: opt.ask,
      last: opt.last,
      volume: opt.volume,
      openInterest: opt.open_interest,
      impliedVolatility: opt.greeks?.mid_iv,
      greeks: {
        delta: opt.greeks?.delta,
        gamma: opt.greeks?.gamma,
        theta: opt.greeks?.theta,
        vega: opt.greeks?.vega,
        rho: opt.greeks?.rho
      }
    }
  }
}

// Singleton instance
export const optionsDataService = new OptionsDataService()

export default OptionsDataService
```

### Step 2: Update OptionsAnalysis.jsx

Replace mock data calls with service calls:

```javascript
import { optionsDataService } from '../services/options/optionsDataService'

// In component
const loadOptionsChain = async () => {
  setLoading(true)
  setError(null)

  try {
    // Get available expirations
    const expirations = await optionsDataService.getExpirations(symbol)
    setAvailableExpirations(expirations)

    // Get chain for selected expiration
    const chain = await optionsDataService.getOptionsChain(
      symbol,
      selectedExpiration || expirations[0]
    )
    setOptionsChain(chain)
  } catch (err) {
    setError('Failed to load options data. Using simulated data.')
    // Fall back to mock data
    const mockChain = generateMockOptionsChain(symbol, stockPrice, selectedExpiration)
    setOptionsChain(mockChain)
  } finally {
    setLoading(false)
  }
}

useEffect(() => {
  if (symbol && stockPrice > 0) {
    loadOptionsChain()
  }
}, [symbol, selectedExpiration])
```

### Step 3: Add Provider Selection UI

In Settings or the Options page header, allow users to configure their data provider:

```jsx
<div className="options-data-source">
  <label>Data Source</label>
  <select value={provider} onChange={e => setProvider(e.target.value)}>
    <option value="mock">Simulated (Free)</option>
    <option value="polygon">Polygon.io (Requires API Key)</option>
    <option value="tradier">Tradier (Requires Token)</option>
    <option value="ibkr">Interactive Brokers (Requires Connection)</option>
  </select>
  {provider !== 'mock' && !hasApiKey && (
    <span className="warning">API key required. Configure in Settings.</span>
  )}
</div>
```

---

## Data Normalization

All providers return different formats. Normalize to this standard interface:

```typescript
interface OptionsChainData {
  symbol: string
  expirations: string[]  // ISO date strings
  calls: OptionContract[]
  puts: OptionContract[]
}

interface OptionContract {
  strike: number
  expiration: string     // ISO date
  type: 'call' | 'put'
  bid: number
  ask: number
  last: number
  volume: number
  openInterest: number
  impliedVolatility: number  // Decimal (0.35 = 35%)
  greeks: {
    delta: number
    gamma: number
    theta: number
    vega: number
    rho: number
  }
}
```

---

## Environment Variables

Add to `.env.example`:

```bash
# Options Data Provider (polygon, tradier, ibkr)
# If not set, options features will show empty state until configured
VITE_OPTIONS_PROVIDER=tradier

# Polygon.io API Key
# Get from: https://polygon.io/dashboard/api-keys
VITE_POLYGON_API_KEY=

# Tradier Access Token
# Get from: https://developer.tradier.com/user/tokens
VITE_TRADIER_TOKEN=

# IBKR Gateway URL (for Interactive Brokers users)
VITE_IBKR_GATEWAY_URL=https://localhost:5000
```

---

## Error Handling

Implement robust error handling with fallback to simulated data:

```javascript
const withFallback = async (fetchFn, fallbackFn) => {
  try {
    return await fetchFn()
  } catch (error) {
    console.warn('API request failed, using fallback:', error.message)
    return fallbackFn()
  }
}

// Usage
const chain = await withFallback(
  () => optionsDataService.getOptionsChain(symbol, expiration),
  () => generateMockOptionsChain(symbol, stockPrice, expiration)
)
```

---

## Caching Strategy

Implement caching to reduce API calls and improve performance:

```javascript
class OptionsCache {
  constructor(ttl = 60000) { // 1 minute default TTL
    this.cache = new Map()
    this.ttl = ttl
  }

  getCacheKey(symbol, expiration) {
    return `${symbol}_${expiration}`
  }

  get(symbol, expiration) {
    const key = this.getCacheKey(symbol, expiration)
    const entry = this.cache.get(key)

    if (entry && Date.now() - entry.timestamp < this.ttl) {
      return entry.data
    }

    return null
  }

  set(symbol, expiration, data) {
    const key = this.getCacheKey(symbol, expiration)
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    })
  }

  clear() {
    this.cache.clear()
  }
}
```

---

## WebSocket Integration (Real-time Updates)

For providers that support WebSocket connections (Polygon Business, Tradier Pro):

```javascript
class OptionsWebSocket {
  constructor(provider) {
    this.provider = provider
    this.ws = null
    this.subscriptions = new Set()
    this.handlers = new Map()
  }

  connect() {
    const url = this.provider === 'polygon'
      ? `wss://socket.polygon.io/options`
      : `wss://ws.tradier.com/v1/markets/events`

    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this.authenticate()
      this.resubscribe()
    }

    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      this.handleMessage(data)
    }
  }

  subscribe(optionSymbol, handler) {
    this.subscriptions.add(optionSymbol)
    this.handlers.set(optionSymbol, handler)

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendSubscribe(optionSymbol)
    }
  }

  unsubscribe(optionSymbol) {
    this.subscriptions.delete(optionSymbol)
    this.handlers.delete(optionSymbol)
    this.sendUnsubscribe(optionSymbol)
  }
}
```

---

## Testing

Test the integration with sandbox/paper trading accounts before using real data:

```javascript
// Test configuration
const TEST_CONFIG = {
  polygon: {
    testSymbol: 'AAPL',
    expectedFields: ['strike', 'bid', 'ask', 'delta']
  },
  tradier: {
    sandbox: true,
    testSymbol: 'AAPL',
    expectedFields: ['strike', 'bid', 'ask', 'greeks']
  }
}

async function testIntegration(provider) {
  const config = TEST_CONFIG[provider]

  try {
    const chain = await optionsDataService.getOptionsChain(
      config.testSymbol,
      getNextFriday()
    )

    // Validate response structure
    assert(chain.calls.length > 0, 'Should have call options')
    assert(chain.puts.length > 0, 'Should have put options')

    const sampleOption = chain.calls[0]
    for (const field of config.expectedFields) {
      assert(sampleOption[field] !== undefined, `Should have ${field}`)
    }

    console.log(`✅ ${provider} integration test passed`)
  } catch (error) {
    console.error(`❌ ${provider} integration test failed:`, error)
  }
}
```

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| 401 Unauthorized | Check API key is valid and not expired |
| 429 Rate Limited | Implement caching, reduce request frequency |
| Empty Response | Verify symbol exists and has options |
| CORS Errors | Use a proxy server or backend API |
| Missing Greeks | Some providers require premium tier for Greeks |

### Debug Mode

Enable debug logging for troubleshooting:

```javascript
// In optionsDataService.js
const DEBUG = import.meta.env.DEV

const log = (...args) => {
  if (DEBUG) console.log('[OptionsData]', ...args)
}

// Usage
log('Fetching chain for', symbol, expiration)
log('Response:', data)
```
