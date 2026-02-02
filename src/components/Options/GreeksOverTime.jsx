/**
 * GreeksOverTime Component
 * Visualizes how option Greeks change as expiration approaches
 */

import { useState, useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts'
import { TrendingUp, Clock, Info } from 'lucide-react'
import { calculateGreeks } from '../../services/options/optionsPricing'

const GREEK_COLORS = {
  delta: '#3b82f6',
  gamma: '#10b981',
  theta: '#ef4444',
  vega: '#8b5cf6',
  rho: '#f59e0b'
}

const GREEK_INFO = {
  delta: {
    name: 'Delta',
    description: 'Measures price sensitivity to underlying movement',
    range: [-1, 1]
  },
  gamma: {
    name: 'Gamma',
    description: 'Rate of change of delta',
    range: [0, 0.1]
  },
  theta: {
    name: 'Theta',
    description: 'Daily time decay (negative for long options)',
    range: [-0.5, 0]
  },
  vega: {
    name: 'Vega',
    description: 'Sensitivity to volatility changes',
    range: [0, 1]
  },
  rho: {
    name: 'Rho',
    description: 'Sensitivity to interest rate changes',
    range: [-0.5, 0.5]
  }
}

/**
 * Calculate Greeks for multiple time points
 * @param {Object} option - Option parameters
 * @param {number} days - Number of days to simulate
 * @returns {Array} Array of Greeks at each time point
 */
function calculateGreeksOverTime(option, days = 30) {
  const {
    stockPrice,
    strike,
    volatility,
    riskFreeRate = 0.05,
    optionType = 'call'
  } = option

  const timePoints = []

  for (let d = days; d >= 0; d--) {
    const daysToExpiration = d
    const timeToExpiry = daysToExpiration / 365

    // Handle edge case at expiration
    if (daysToExpiration === 0) {
      const intrinsicValue = optionType === 'call'
        ? Math.max(stockPrice - strike, 0)
        : Math.max(strike - stockPrice, 0)

      const isITM = intrinsicValue > 0

      timePoints.push({
        daysToExpiration: 0,
        delta: optionType === 'call' ? (isITM ? 1 : 0) : (isITM ? -1 : 0),
        gamma: 0,
        theta: 0,
        vega: 0,
        rho: 0
      })
      continue
    }

    const greeks = calculateGreeks({
      stockPrice,
      strike,
      timeToExpiry,
      volatility,
      riskFreeRate,
      optionType
    })

    timePoints.push({
      daysToExpiration: d,
      delta: greeks.delta,
      gamma: greeks.gamma,
      theta: greeks.theta,
      vega: greeks.vega,
      rho: greeks.rho
    })
  }

  return timePoints
}

/**
 * Custom tooltip for the chart
 */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null

  return (
    <div className="greeks-tooltip">
      <div className="tooltip-header">
        <Clock size={12} />
        <span>{label} days to expiration</span>
      </div>
      <div className="tooltip-values">
        {payload.map(entry => (
          <div key={entry.name} className="tooltip-row" style={{ color: entry.color }}>
            <span className="tooltip-name">{GREEK_INFO[entry.name]?.name}</span>
            <span className="tooltip-value">{entry.value.toFixed(4)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * GreeksOverTime - Main component
 */
export default function GreeksOverTime({
  stockPrice,
  strike,
  daysToExpiration,
  volatility,
  riskFreeRate = 0.05,
  optionType = 'call',
  height = 300
}) {
  const [selectedGreeks, setSelectedGreeks] = useState(['delta', 'gamma', 'theta'])
  const [showInfo, setShowInfo] = useState(false)

  // Calculate Greeks for all time points
  const data = useMemo(() => {
    return calculateGreeksOverTime({
      stockPrice,
      strike,
      volatility,
      riskFreeRate,
      optionType
    }, daysToExpiration)
  }, [stockPrice, strike, volatility, riskFreeRate, optionType, daysToExpiration])

  // Toggle Greek selection
  const toggleGreek = (greek) => {
    setSelectedGreeks(prev =>
      prev.includes(greek)
        ? prev.filter(g => g !== greek)
        : [...prev, greek]
    )
  }

  // Get Y-axis domain based on selected Greeks
  const getYDomain = () => {
    if (selectedGreeks.length === 0) return [-1, 1]

    const values = data.flatMap(d =>
      selectedGreeks.map(g => d[g])
    ).filter(v => v !== undefined)

    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = (max - min) * 0.1

    return [min - padding, max + padding]
  }

  return (
    <div className="greeks-over-time">
      <div className="greeks-header">
        <div className="greeks-title">
          <TrendingUp size={18} />
          <h4>Greeks Over Time</h4>
          <button
            className="btn-icon"
            onClick={() => setShowInfo(!showInfo)}
            title="Show Greek explanations"
          >
            <Info size={14} />
          </button>
        </div>

        <div className="greeks-options">
          <span className="option-label">{optionType.toUpperCase()}</span>
          <span className="option-details">
            ${strike} strike | {daysToExpiration} DTE | {(volatility * 100).toFixed(0)}% IV
          </span>
        </div>
      </div>

      {/* Greek Info Panel */}
      {showInfo && (
        <div className="greeks-info-panel">
          {Object.entries(GREEK_INFO).map(([key, info]) => (
            <div key={key} className="greek-info-item">
              <span className="greek-name" style={{ color: GREEK_COLORS[key] }}>
                {info.name}
              </span>
              <span className="greek-desc">{info.description}</span>
            </div>
          ))}
        </div>
      )}

      {/* Greek Selection Toggles */}
      <div className="greek-toggles">
        {Object.keys(GREEK_INFO).map(greek => (
          <button
            key={greek}
            className={`greek-toggle ${selectedGreeks.includes(greek) ? 'active' : ''}`}
            style={{
              borderColor: selectedGreeks.includes(greek) ? GREEK_COLORS[greek] : undefined,
              backgroundColor: selectedGreeks.includes(greek) ? `${GREEK_COLORS[greek]}20` : undefined
            }}
            onClick={() => toggleGreek(greek)}
          >
            <span
              className="greek-dot"
              style={{ backgroundColor: GREEK_COLORS[greek] }}
            />
            {GREEK_INFO[greek].name}
          </button>
        ))}
      </div>

      {/* Chart */}
      <div className="greeks-chart">
        <ResponsiveContainer width="100%" height={height}>
          <LineChart
            data={data}
            margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis
              dataKey="daysToExpiration"
              reversed
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              label={{
                value: 'Days to Expiration',
                position: 'insideBottom',
                offset: -5,
                fill: 'var(--text-muted)',
                fontSize: 11
              }}
            />
            <YAxis
              domain={getYDomain()}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              tickFormatter={(val) => val.toFixed(2)}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="top"
              height={36}
              formatter={(value) => GREEK_INFO[value]?.name || value}
            />

            {/* Reference line at zero */}
            <ReferenceLine y={0} stroke="var(--border-color)" strokeDasharray="3 3" />

            {/* Greek lines */}
            {selectedGreeks.includes('delta') && (
              <Line
                type="monotone"
                dataKey="delta"
                stroke={GREEK_COLORS.delta}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {selectedGreeks.includes('gamma') && (
              <Line
                type="monotone"
                dataKey="gamma"
                stroke={GREEK_COLORS.gamma}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {selectedGreeks.includes('theta') && (
              <Line
                type="monotone"
                dataKey="theta"
                stroke={GREEK_COLORS.theta}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {selectedGreeks.includes('vega') && (
              <Line
                type="monotone"
                dataKey="vega"
                stroke={GREEK_COLORS.vega}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            {selectedGreeks.includes('rho') && (
              <Line
                type="monotone"
                dataKey="rho"
                stroke={GREEK_COLORS.rho}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Key Insights */}
      <div className="greeks-insights">
        <h5>Key Observations</h5>
        <ul>
          {selectedGreeks.includes('delta') && (
            <li>
              <span style={{ color: GREEK_COLORS.delta }}>Delta</span> approaches
              {optionType === 'call' ? ' 1' : ' -1'} as expiration nears if in-the-money
            </li>
          )}
          {selectedGreeks.includes('gamma') && (
            <li>
              <span style={{ color: GREEK_COLORS.gamma }}>Gamma</span> spikes near expiration
              for at-the-money options
            </li>
          )}
          {selectedGreeks.includes('theta') && (
            <li>
              <span style={{ color: GREEK_COLORS.theta }}>Theta</span> decay accelerates
              exponentially in the final days
            </li>
          )}
          {selectedGreeks.includes('vega') && (
            <li>
              <span style={{ color: GREEK_COLORS.vega }}>Vega</span> decreases as
              expiration approaches (less time for volatility to impact)
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}

/**
 * GreeksComparison - Compare Greeks for multiple scenarios
 */
export function GreeksComparison({ scenarios, height = 400 }) {
  // Implementation for comparing multiple option scenarios
  // (different strikes, different volatilities, etc.)
  return (
    <div className="greeks-comparison">
      {/* TODO: Implement multi-scenario comparison */}
      <p>Compare Greeks across different strikes or volatility scenarios</p>
    </div>
  )
}
