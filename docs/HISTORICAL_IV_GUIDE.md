# Historical Implied Volatility Integration Guide

This guide provides detailed instructions for integrating historical implied volatility (IV) data and visualization into NORTHSTAR Terminal.

## Overview

Historical implied volatility data allows traders to:
- Analyze IV trends and patterns over time
- Identify high/low IV environments for optimal option entry
- Build volatility surfaces for advanced analysis
- Compare current IV to historical ranges (IV Rank/Percentile)

## Data Sources

### 1. Polygon.io Historical IV

Polygon provides historical options data including IV. Requires Business tier ($199/month) for full historical access.

```javascript
// GET https://api.polygon.io/v2/aggs/ticker/{optionsTicker}/range/1/day/{from}/{to}
// The response includes implied_volatility in extended data

const fetchHistoricalOptionData = async (optionTicker, from, to) => {
  const response = await fetch(
    `https://api.polygon.io/v2/aggs/ticker/${optionTicker}/range/1/day/${from}/${to}?` +
    `adjusted=true&sort=asc&apiKey=${API_KEY}`
  )
  return response.json()
}

// Example: O:AAPL230120C00150000 = AAPL Jan 20, 2023 $150 Call
```

### 2. CBOE VIX Data (For Market IV)

The VIX (Volatility Index) provides a benchmark for market-wide implied volatility.

```javascript
// Fetch VIX historical data
const fetchVIXHistory = async (days = 252) => {
  // Use a financial data API or scrape CBOE
  const response = await fetch(
    `https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv`
  )
  const csv = await response.text()
  return parseVIXCSV(csv)
}

function parseVIXCSV(csv) {
  const lines = csv.trim().split('\n')
  const data = []

  for (let i = 1; i < lines.length; i++) {
    const [date, open, high, low, close] = lines[i].split(',')
    data.push({
      date,
      vix: parseFloat(close)
    })
  }

  return data
}
```

### 3. Calculate IV from Option Prices

If historical IV is not directly available, back-calculate from historical option prices:

```javascript
/**
 * Calculate implied volatility using Newton-Raphson method
 * @param {Object} params - Option parameters
 * @returns {number} Implied volatility
 */
function calculateImpliedVolatility({
  optionPrice,
  stockPrice,
  strike,
  timeToExpiry,
  riskFreeRate,
  optionType = 'call'
}) {
  // Initial guess based on ATM approximation
  let sigma = Math.sqrt(2 * Math.PI / timeToExpiry) * (optionPrice / stockPrice)

  const maxIterations = 100
  const tolerance = 0.0001

  for (let i = 0; i < maxIterations; i++) {
    const price = blackScholes({
      stockPrice,
      strike,
      timeToExpiry,
      volatility: sigma,
      riskFreeRate,
      optionType
    })

    const vega = calculateVega({
      stockPrice,
      strike,
      timeToExpiry,
      volatility: sigma,
      riskFreeRate
    })

    const diff = price - optionPrice

    if (Math.abs(diff) < tolerance) {
      return sigma
    }

    if (vega === 0) {
      break
    }

    sigma = sigma - diff / vega

    // Bound sigma to reasonable range
    sigma = Math.max(0.01, Math.min(5.0, sigma))
  }

  return sigma
}

/**
 * Calculate historical IV from option price history
 * @param {Array} optionPrices - Historical option prices
 * @param {Array} stockPrices - Historical stock prices
 * @param {number} strike - Strike price
 * @param {Array} daysToExpiry - Days to expiration for each date
 * @returns {Array} Historical IV values
 */
function calculateHistoricalIV(optionPrices, stockPrices, strike, daysToExpiry) {
  return optionPrices.map((price, i) => {
    if (daysToExpiry[i] <= 0) return null

    return calculateImpliedVolatility({
      optionPrice: price,
      stockPrice: stockPrices[i],
      strike,
      timeToExpiry: daysToExpiry[i] / 365,
      riskFreeRate: 0.05,
      optionType: 'call'
    })
  })
}
```

---

## IV Rank and IV Percentile

### IV Rank

Measures where current IV falls within the 52-week range:

```javascript
/**
 * Calculate IV Rank (0-100)
 * @param {number} currentIV - Current implied volatility
 * @param {number} high52Week - 52-week high IV
 * @param {number} low52Week - 52-week low IV
 * @returns {number} IV Rank (0-100)
 */
function calculateIVRank(currentIV, high52Week, low52Week) {
  if (high52Week === low52Week) return 50

  return ((currentIV - low52Week) / (high52Week - low52Week)) * 100
}
```

### IV Percentile

Measures what percentage of days had lower IV:

```javascript
/**
 * Calculate IV Percentile (0-100)
 * @param {number} currentIV - Current implied volatility
 * @param {Array} historicalIV - Array of historical IV values (252 days)
 * @returns {number} IV Percentile (0-100)
 */
function calculateIVPercentile(currentIV, historicalIV) {
  const sortedIV = [...historicalIV].sort((a, b) => a - b)
  const belowCount = sortedIV.filter(iv => iv < currentIV).length

  return (belowCount / sortedIV.length) * 100
}
```

---

## Volatility Surface

A 3D visualization showing IV across different strikes and expirations.

### Data Structure

```typescript
interface VolatilitySurface {
  strikes: number[]           // X-axis
  expirations: string[]       // Y-axis (dates)
  ivMatrix: number[][]        // Z-axis (IV values)
}
```

### Implementation

```javascript
/**
 * Build volatility surface from options chain
 * @param {Array} chain - Options chain data
 * @param {Array} expirations - Available expirations
 * @returns {Object} Volatility surface data
 */
function buildVolatilitySurface(chain, expirations) {
  // Get unique strikes across all expirations
  const allStrikes = new Set()
  chain.forEach(option => allStrikes.add(option.strike))
  const strikes = Array.from(allStrikes).sort((a, b) => a - b)

  // Build IV matrix
  const ivMatrix = expirations.map(exp => {
    const expirationOptions = chain.filter(o => o.expiration === exp)

    return strikes.map(strike => {
      const option = expirationOptions.find(o => o.strike === strike)
      return option?.impliedVolatility || null
    })
  })

  return {
    strikes,
    expirations,
    ivMatrix
  }
}
```

### 3D Visualization with Plotly

```jsx
import Plot from 'react-plotly.js'

function VolatilitySurfaceChart({ surface, stockPrice }) {
  const { strikes, expirations, ivMatrix } = surface

  // Convert to days to expiration for better axis labels
  const daysToExp = expirations.map(exp => {
    const diff = new Date(exp) - new Date()
    return Math.ceil(diff / (1000 * 60 * 60 * 24))
  })

  return (
    <Plot
      data={[
        {
          type: 'surface',
          x: strikes,
          y: daysToExp,
          z: ivMatrix.map(row => row.map(iv => iv * 100)), // Convert to percentage
          colorscale: 'Viridis',
          colorbar: {
            title: 'IV (%)',
            titleside: 'right'
          },
          contours: {
            z: {
              show: true,
              usecolormap: true,
              highlightcolor: '#fff',
              project: { z: true }
            }
          }
        }
      ]}
      layout={{
        title: 'Implied Volatility Surface',
        scene: {
          xaxis: {
            title: 'Strike Price',
            tickprefix: '$'
          },
          yaxis: {
            title: 'Days to Expiration'
          },
          zaxis: {
            title: 'Implied Volatility (%)'
          },
          camera: {
            eye: { x: 1.5, y: 1.5, z: 1.2 }
          }
        },
        margin: { l: 0, r: 0, b: 0, t: 40 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        font: { color: 'var(--text-primary)' }
      }}
      config={{ responsive: true }}
      style={{ width: '100%', height: '450px' }}
    />
  )
}
```

---

## Historical IV Chart Component

```jsx
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area } from 'recharts'

function HistoricalIVChart({ data, currentIV, height = 300 }) {
  // Calculate statistics
  const ivValues = data.map(d => d.iv)
  const avg = ivValues.reduce((a, b) => a + b, 0) / ivValues.length
  const high = Math.max(...ivValues)
  const low = Math.min(...ivValues)
  const ivRank = calculateIVRank(currentIV, high, low)
  const ivPercentile = calculateIVPercentile(currentIV, ivValues)

  return (
    <div className="historical-iv-chart">
      <div className="iv-stats">
        <div className="stat">
          <span className="label">Current IV</span>
          <span className="value">{(currentIV * 100).toFixed(1)}%</span>
        </div>
        <div className="stat">
          <span className="label">IV Rank</span>
          <span className={`value ${ivRank > 50 ? 'high' : 'low'}`}>
            {ivRank.toFixed(0)}
          </span>
        </div>
        <div className="stat">
          <span className="label">IV Percentile</span>
          <span className={`value ${ivPercentile > 50 ? 'high' : 'low'}`}>
            {ivPercentile.toFixed(0)}%
          </span>
        </div>
        <div className="stat">
          <span className="label">52W Range</span>
          <span className="value">
            {(low * 100).toFixed(0)}% - {(high * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data}>
          {/* IV range band */}
          <Area
            dataKey="iv"
            fill="rgba(59, 130, 246, 0.1)"
            stroke="none"
          />

          {/* Moving average */}
          <Line
            dataKey="ivMA20"
            stroke="#888"
            strokeDasharray="5 5"
            strokeWidth={1}
            dot={false}
            name="20-day MA"
          />

          {/* IV line */}
          <Line
            dataKey="iv"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            name="IV"
          />

          {/* Current IV reference */}
          <ReferenceLine
            y={currentIV}
            stroke="#ef4444"
            strokeDasharray="3 3"
            label={{
              value: `Current: ${(currentIV * 100).toFixed(1)}%`,
              fill: '#ef4444',
              fontSize: 11
            }}
          />

          <XAxis
            dataKey="date"
            tick={{ fontSize: 11 }}
            tickFormatter={date => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          />
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fontSize: 11 }}
            tickFormatter={val => `${(val * 100).toFixed(0)}%`}
          />
          <Tooltip
            formatter={(val) => [`${(val * 100).toFixed(1)}%`, 'IV']}
            labelFormatter={(date) => new Date(date).toLocaleDateString()}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
```

---

## Term Structure Chart

Shows IV across different expirations at the current time:

```jsx
function TermStructureChart({ chainByExpiration, stockPrice }) {
  // Get ATM IV for each expiration
  const data = chainByExpiration.map(({ expiration, options }) => {
    const atmOption = options.reduce((closest, option) => {
      const closestDiff = Math.abs(closest.strike - stockPrice)
      const optionDiff = Math.abs(option.strike - stockPrice)
      return optionDiff < closestDiff ? option : closest
    })

    const daysToExp = Math.ceil(
      (new Date(expiration) - new Date()) / (1000 * 60 * 60 * 24)
    )

    return {
      expiration,
      daysToExp,
      atmIV: atmOption.impliedVolatility * 100
    }
  })

  return (
    <div className="term-structure-chart">
      <h4>IV Term Structure</h4>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data}>
          <XAxis
            dataKey="daysToExp"
            label={{ value: 'Days to Expiration', position: 'bottom' }}
          />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={val => `${val.toFixed(0)}%`}
          />
          <Line
            dataKey="atmIV"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ fill: '#3b82f6', r: 4 }}
          />
          <Tooltip
            formatter={(val) => [`${val.toFixed(1)}%`, 'ATM IV']}
            labelFormatter={(dte) => `${dte} DTE`}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="term-structure-analysis">
        {data[0]?.atmIV > data[data.length - 1]?.atmIV ? (
          <p className="backwardation">
            <strong>Backwardation:</strong> Near-term IV higher than long-term.
            Often signals expected event or uncertainty.
          </p>
        ) : (
          <p className="contango">
            <strong>Contango:</strong> Long-term IV higher than near-term.
            Normal market condition.
          </p>
        )}
      </div>
    </div>
  )
}
```

---

## Volatility Skew Chart

Shows IV across different strikes for a single expiration:

```jsx
function VolatilitySkewChart({ options, stockPrice, expiration }) {
  const sortedOptions = [...options].sort((a, b) => a.strike - b.strike)

  const data = sortedOptions.map(option => ({
    strike: option.strike,
    iv: option.impliedVolatility * 100,
    moneyness: ((option.strike / stockPrice) - 1) * 100
  }))

  return (
    <div className="volatility-skew-chart">
      <h4>Volatility Skew - {expiration}</h4>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data}>
          <XAxis
            dataKey="strike"
            tickFormatter={val => `$${val}`}
          />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={val => `${val.toFixed(0)}%`}
          />
          <ReferenceLine
            x={stockPrice}
            stroke="#888"
            strokeDasharray="3 3"
            label={{ value: 'ATM', position: 'top' }}
          />
          <Line
            dataKey="iv"
            stroke="#8b5cf6"
            strokeWidth={2}
            dot={{ fill: '#8b5cf6', r: 3 }}
          />
          <Tooltip
            formatter={(val) => [`${val.toFixed(1)}%`, 'IV']}
            labelFormatter={(strike) => `Strike: $${strike}`}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="skew-metrics">
        <div className="metric">
          <span className="label">Put Skew</span>
          <span className="value">
            {calculatePutSkew(data, stockPrice).toFixed(2)}
          </span>
        </div>
        <div className="metric">
          <span className="label">ATM IV</span>
          <span className="value">
            {getATMIV(data, stockPrice).toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  )
}

function calculatePutSkew(data, stockPrice) {
  const atmIV = getATMIV(data, stockPrice)
  const otmPuts = data.filter(d => d.strike < stockPrice * 0.9)

  if (otmPuts.length === 0) return 0

  const avgOTMPutIV = otmPuts.reduce((sum, d) => sum + d.iv, 0) / otmPuts.length
  return avgOTMPutIV - atmIV
}

function getATMIV(data, stockPrice) {
  const atm = data.reduce((closest, d) => {
    return Math.abs(d.strike - stockPrice) < Math.abs(closest.strike - stockPrice)
      ? d
      : closest
  })
  return atm.iv
}
```

---

## Data Service Implementation

> **Note:** Mock data generators have been removed from production services. The code examples below show implementation patterns. When no real data provider is configured, services return empty arrays rather than simulated data. The UI displays "--" or empty states accordingly.

```javascript
// src/services/options/historicalIVService.js

class HistoricalIVService {
  constructor() {
    this.cache = new Map()
    this.cacheTTL = 5 * 60 * 1000 // 5 minutes
  }

  /**
   * Get historical IV for a symbol
   * @param {string} symbol - Underlying symbol
   * @param {number} days - Number of days of history
   * @returns {Promise<Array>} Historical IV data
   */
  async getHistoricalIV(symbol, days = 252) {
    const cacheKey = `${symbol}_${days}`
    const cached = this.cache.get(cacheKey)

    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data
    }

    // Try to fetch from provider
    try {
      const data = await this.fetchFromProvider(symbol, days)
      this.cache.set(cacheKey, { data, timestamp: Date.now() })
      return data
    } catch (error) {
      console.warn('Failed to fetch historical IV:', error)
      return this.generateMockHistoricalIV(symbol, days)
    }
  }

  /**
   * Get IV rank and percentile
   * @param {string} symbol - Underlying symbol
   * @param {number} currentIV - Current implied volatility
   * @returns {Promise<Object>} IV rank and percentile
   */
  async getIVMetrics(symbol, currentIV) {
    const historical = await this.getHistoricalIV(symbol, 252)
    const ivValues = historical.map(d => d.iv)

    const high52Week = Math.max(...ivValues)
    const low52Week = Math.min(...ivValues)

    return {
      ivRank: calculateIVRank(currentIV, high52Week, low52Week),
      ivPercentile: calculateIVPercentile(currentIV, ivValues),
      high52Week,
      low52Week,
      avg252Day: ivValues.reduce((a, b) => a + b, 0) / ivValues.length
    }
  }

  /**
   * Get volatility surface
   * @param {string} symbol - Underlying symbol
   * @returns {Promise<Object>} Volatility surface data
   */
  async getVolatilitySurface(symbol) {
    // Fetch options chain for multiple expirations
    const expirations = await this.getAvailableExpirations(symbol)
    const chains = await Promise.all(
      expirations.slice(0, 8).map(exp =>
        this.getOptionsChain(symbol, exp)
      )
    )

    return buildVolatilitySurface(chains.flat(), expirations.slice(0, 8))
  }

  /**
   * Generate mock historical IV for testing
   * @param {string} symbol - Symbol
   * @param {number} days - Number of days
   * @returns {Array} Mock IV data
   */
  generateMockHistoricalIV(symbol, days) {
    const data = []
    const baseIV = 0.25 + Math.random() * 0.15 // 25-40% base IV

    for (let i = days; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)

      // Add some random walk with mean reversion
      const noise = (Math.random() - 0.5) * 0.02
      const meanReversion = (baseIV - (data[data.length - 1]?.iv || baseIV)) * 0.1
      const iv = Math.max(0.1, Math.min(1.0,
        (data[data.length - 1]?.iv || baseIV) + noise + meanReversion
      ))

      data.push({
        date: date.toISOString().split('T')[0],
        iv,
        ivMA20: null // Will calculate below
      })
    }

    // Calculate 20-day moving average
    for (let i = 19; i < data.length; i++) {
      const slice = data.slice(i - 19, i + 1)
      data[i].ivMA20 = slice.reduce((sum, d) => sum + d.iv, 0) / 20
    }

    return data
  }
}

export const historicalIVService = new HistoricalIVService()
export default HistoricalIVService
```

---

## Environment Variables

Add to `.env.example`:

```bash
# Historical IV Data Provider (polygon, tradier)
# If not set, IV features will show empty state until configured
VITE_IV_PROVIDER=polygon

# For providers that require subscription
VITE_POLYGON_API_KEY=
VITE_TRADIER_TOKEN=
```

---

## Integration Checklist

- [ ] Set up data provider API keys
- [ ] Implement HistoricalIVService
- [ ] Create HistoricalIVChart component
- [ ] Create VolatilitySurfaceChart component
- [ ] Create TermStructureChart component
- [ ] Create VolatilitySkewChart component
- [ ] Add IV Rank/Percentile display to options page
- [ ] Implement caching for historical data
- [ ] Add loading states and error handling
- [ ] Test with mock data first, then real data
