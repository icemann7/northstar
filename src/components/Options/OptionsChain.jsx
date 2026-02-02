import { useState, useMemo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Info,
  ChevronDown,
  ChevronUp,
  Plus,
  RefreshCw
} from 'lucide-react'
import {
  blackScholes,
  calculateGreeks,
  daysToYears
} from '../../services/options/optionsPricing'

/**
 * Options Chain Component
 *
 * Displays call and put options for a given underlying with
 * strike prices, premiums, and Greeks.
 */
export default function OptionsChain({
  symbol,
  underlyingPrice,
  expirationDates = [],
  selectedExpiration,
  onExpirationChange,
  chainData = [],
  onOptionSelect,
  volatility = 0.3,
  riskFreeRate = 0.05,
  loading = false
}) {
  const [showGreeks, setShowGreeks] = useState(false)
  const [strikeFilter, setStrikeFilter] = useState('near') // 'all', 'itm', 'otm', 'near'
  const [selectedOptions, setSelectedOptions] = useState([])

  // Calculate theoretical prices if not provided
  const enrichedChain = useMemo(() => {
    if (!underlyingPrice || !selectedExpiration) return []

    const daysToExp = Math.ceil(
      (new Date(selectedExpiration) - new Date()) / (1000 * 60 * 60 * 24)
    )
    const T = daysToYears(daysToExp)

    // If we have chain data, use it; otherwise generate theoretical chain
    if (chainData.length > 0) {
      return chainData.map(row => ({
        ...row,
        callITM: row.strike < underlyingPrice,
        putITM: row.strike > underlyingPrice,
        callGreeks: calculateGreeks('call', underlyingPrice, row.strike, T, riskFreeRate, row.callIV || volatility),
        putGreeks: calculateGreeks('put', underlyingPrice, row.strike, T, riskFreeRate, row.putIV || volatility)
      }))
    }

    // Generate theoretical chain around current price
    const strikes = generateStrikes(underlyingPrice, 20)
    return strikes.map(strike => {
      const callPrice = blackScholes('call', underlyingPrice, strike, T, riskFreeRate, volatility)
      const putPrice = blackScholes('put', underlyingPrice, strike, T, riskFreeRate, volatility)
      const callGreeks = calculateGreeks('call', underlyingPrice, strike, T, riskFreeRate, volatility)
      const putGreeks = calculateGreeks('put', underlyingPrice, strike, T, riskFreeRate, volatility)

      return {
        strike,
        callBid: Math.max(0, callPrice - 0.05),
        callAsk: callPrice + 0.05,
        callLast: callPrice,
        callVolume: Math.floor(Math.random() * 1000),
        callOpenInt: Math.floor(Math.random() * 5000),
        callIV: volatility,
        callGreeks,
        callITM: strike < underlyingPrice,
        putBid: Math.max(0, putPrice - 0.05),
        putAsk: putPrice + 0.05,
        putLast: putPrice,
        putVolume: Math.floor(Math.random() * 1000),
        putOpenInt: Math.floor(Math.random() * 5000),
        putIV: volatility,
        putGreeks,
        putITM: strike > underlyingPrice
      }
    })
  }, [chainData, underlyingPrice, selectedExpiration, volatility, riskFreeRate])

  // Filter strikes based on selection
  const filteredChain = useMemo(() => {
    if (strikeFilter === 'all') return enrichedChain

    return enrichedChain.filter(row => {
      if (strikeFilter === 'itm') {
        return row.callITM || row.putITM
      }
      if (strikeFilter === 'otm') {
        return !row.callITM && !row.putITM
      }
      if (strikeFilter === 'near') {
        const percentAway = Math.abs(row.strike - underlyingPrice) / underlyingPrice
        return percentAway <= 0.1 // Within 10% of current price
      }
      return true
    })
  }, [enrichedChain, strikeFilter, underlyingPrice])

  const handleOptionClick = (type, strike, data) => {
    const option = {
      type,
      strike,
      premium: type === 'call' ? data.callLast : data.putLast,
      greeks: type === 'call' ? data.callGreeks : data.putGreeks,
      iv: type === 'call' ? data.callIV : data.putIV,
      bid: type === 'call' ? data.callBid : data.putBid,
      ask: type === 'call' ? data.callAsk : data.putAsk
    }

    setSelectedOptions(prev => {
      const exists = prev.find(o => o.type === type && o.strike === strike)
      if (exists) {
        return prev.filter(o => !(o.type === type && o.strike === strike))
      }
      return [...prev, option]
    })

    if (onOptionSelect) {
      onOptionSelect(option)
    }
  }

  const formatPrice = (price) => {
    if (price === null || price === undefined) return '-'
    return price.toFixed(2)
  }

  const formatVolume = (vol) => {
    if (!vol) return '-'
    if (vol >= 1000) return `${(vol / 1000).toFixed(1)}K`
    return vol.toString()
  }

  if (!underlyingPrice) {
    return (
      <div className="options-chain-empty">
        <Info size={24} />
        <p>Select a symbol to view options chain</p>
      </div>
    )
  }

  return (
    <div className="options-chain">
      {/* Header */}
      <div className="options-chain-header">
        <div className="underlying-info">
          <span className="symbol">{symbol}</span>
          <span className="price">${underlyingPrice.toFixed(2)}</span>
        </div>

        <div className="chain-controls">
          {/* Expiration Selector */}
          <select
            value={selectedExpiration || ''}
            onChange={(e) => onExpirationChange?.(e.target.value)}
            className="expiration-select"
          >
            <option value="">Select Expiration</option>
            {expirationDates.map(date => (
              <option key={date} value={date}>
                {new Date(date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </option>
            ))}
          </select>

          {/* Strike Filter */}
          <select
            value={strikeFilter}
            onChange={(e) => setStrikeFilter(e.target.value)}
            className="strike-filter"
          >
            <option value="near">Near the Money</option>
            <option value="all">All Strikes</option>
            <option value="itm">In the Money</option>
            <option value="otm">Out of Money</option>
          </select>

          {/* Greeks Toggle */}
          <button
            className={`greeks-toggle ${showGreeks ? 'active' : ''}`}
            onClick={() => setShowGreeks(!showGreeks)}
          >
            Greeks {showGreeks ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {loading && <RefreshCw size={16} className="spinning" />}
        </div>
      </div>

      {/* Chain Table */}
      <div className="chain-table-wrapper">
        <table className="chain-table">
          <thead>
            <tr>
              {/* Calls */}
              <th className="calls-header" colSpan={showGreeks ? 9 : 5}>
                <TrendingUp size={14} />
                CALLS
              </th>
              {/* Strike */}
              <th className="strike-header">Strike</th>
              {/* Puts */}
              <th className="puts-header" colSpan={showGreeks ? 9 : 5}>
                <TrendingDown size={14} />
                PUTS
              </th>
            </tr>
            <tr className="subheader">
              {/* Call columns */}
              <th>Last</th>
              <th>Bid</th>
              <th>Ask</th>
              <th>Vol</th>
              <th>OI</th>
              {showGreeks && (
                <>
                  <th>IV</th>
                  <th>Δ</th>
                  <th>Γ</th>
                  <th>Θ</th>
                </>
              )}
              {/* Strike */}
              <th></th>
              {/* Put columns */}
              <th>Last</th>
              <th>Bid</th>
              <th>Ask</th>
              <th>Vol</th>
              <th>OI</th>
              {showGreeks && (
                <>
                  <th>IV</th>
                  <th>Δ</th>
                  <th>Γ</th>
                  <th>Θ</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {filteredChain.map(row => {
              const isATM = Math.abs(row.strike - underlyingPrice) / underlyingPrice < 0.01
              const callSelected = selectedOptions.some(o => o.type === 'call' && o.strike === row.strike)
              const putSelected = selectedOptions.some(o => o.type === 'put' && o.strike === row.strike)

              return (
                <tr
                  key={row.strike}
                  className={`
                    ${isATM ? 'atm-row' : ''}
                    ${row.callITM ? 'call-itm' : ''}
                    ${row.putITM ? 'put-itm' : ''}
                  `}
                >
                  {/* Call side */}
                  <td
                    className={`call-cell clickable ${callSelected ? 'selected' : ''}`}
                    onClick={() => handleOptionClick('call', row.strike, row)}
                  >
                    {formatPrice(row.callLast)}
                  </td>
                  <td className="call-cell bid">{formatPrice(row.callBid)}</td>
                  <td className="call-cell ask">{formatPrice(row.callAsk)}</td>
                  <td className="call-cell volume">{formatVolume(row.callVolume)}</td>
                  <td className="call-cell oi">{formatVolume(row.callOpenInt)}</td>
                  {showGreeks && (
                    <>
                      <td className="call-cell iv">{((row.callIV || volatility) * 100).toFixed(1)}%</td>
                      <td className="call-cell delta">{row.callGreeks?.delta?.toFixed(2)}</td>
                      <td className="call-cell gamma">{row.callGreeks?.gamma?.toFixed(4)}</td>
                      <td className="call-cell theta">{row.callGreeks?.theta?.toFixed(2)}</td>
                    </>
                  )}

                  {/* Strike */}
                  <td className={`strike-cell ${isATM ? 'atm' : ''}`}>
                    <span className="strike-price">{row.strike.toFixed(2)}</span>
                  </td>

                  {/* Put side */}
                  <td
                    className={`put-cell clickable ${putSelected ? 'selected' : ''}`}
                    onClick={() => handleOptionClick('put', row.strike, row)}
                  >
                    {formatPrice(row.putLast)}
                  </td>
                  <td className="put-cell bid">{formatPrice(row.putBid)}</td>
                  <td className="put-cell ask">{formatPrice(row.putAsk)}</td>
                  <td className="put-cell volume">{formatVolume(row.putVolume)}</td>
                  <td className="put-cell oi">{formatVolume(row.putOpenInt)}</td>
                  {showGreeks && (
                    <>
                      <td className="put-cell iv">{((row.putIV || volatility) * 100).toFixed(1)}%</td>
                      <td className="put-cell delta">{row.putGreeks?.delta?.toFixed(2)}</td>
                      <td className="put-cell gamma">{row.putGreeks?.gamma?.toFixed(4)}</td>
                      <td className="put-cell theta">{row.putGreeks?.theta?.toFixed(2)}</td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Selected Options Summary */}
      {selectedOptions.length > 0 && (
        <div className="selected-options-summary">
          <h4>
            <Plus size={14} />
            Selected Options ({selectedOptions.length})
          </h4>
          <div className="selected-list">
            {selectedOptions.map((opt, i) => (
              <div key={i} className={`selected-option ${opt.type}`}>
                <span className="opt-type">{opt.type.toUpperCase()}</span>
                <span className="opt-strike">${opt.strike}</span>
                <span className="opt-premium">${opt.premium.toFixed(2)}</span>
                <button
                  className="remove-btn"
                  onClick={() => setSelectedOptions(prev =>
                    prev.filter(o => !(o.type === opt.type && o.strike === opt.strike))
                  )}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="chain-legend">
        <span className="legend-item itm">
          <span className="legend-dot call"></span>
          Call ITM
        </span>
        <span className="legend-item itm">
          <span className="legend-dot put"></span>
          Put ITM
        </span>
        <span className="legend-item atm">
          <span className="legend-dot atm"></span>
          At the Money
        </span>
      </div>
    </div>
  )
}

/**
 * Generate strike prices around the current price
 */
function generateStrikes(currentPrice, count = 20) {
  const strikes = []
  const increment = getStrikeIncrement(currentPrice)
  const baseStrike = Math.round(currentPrice / increment) * increment

  const halfCount = Math.floor(count / 2)
  for (let i = -halfCount; i <= halfCount; i++) {
    const strike = baseStrike + i * increment
    if (strike > 0) {
      strikes.push(strike)
    }
  }

  return strikes
}

/**
 * Get appropriate strike increment based on price level
 */
function getStrikeIncrement(price) {
  if (price < 25) return 1
  if (price < 50) return 2.5
  if (price < 200) return 5
  if (price < 500) return 10
  if (price < 1000) return 25
  return 50
}
