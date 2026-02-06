import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { TrendingUp, TrendingDown, Info, Plus, RefreshCw } from 'lucide-react'
import { blackScholes, calculateGreeks, daysToYears } from '../../services/options/optionsPricing'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import SegmentedControl from '../common/SegmentedControl'
import ExpirationPills from './ExpirationPills'
import MobileOptionsChain from './MobileOptionsChain'

/**
 * Options Chain Component
 *
 * Professional options chain with:
 * - Calls/Puts single-view toggle (no "Both" mode)
 * - Always-visible IV and Delta columns
 * - Greeks tooltip on Delta hover
 * - ATM/ITM/OTM visual indicators
 * - Quick trade buttons
 * - Mobile-responsive card layout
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
  loading = false,
}) {
  const [strikeFilter, setStrikeFilter] = useState('near')
  const [selectedOptions, setSelectedOptions] = useState([])
  const [chainView, setChainView] = useState('calls') // 'calls' | 'puts'
  const [scrollState, setScrollState] = useState({ canScrollLeft: false, canScrollRight: false })
  const tableWrapperRef = useRef(null)

  const isMobile = useMediaQuery('(max-width: 768px)')

  // Update scroll indicators
  const updateScrollState = useCallback(() => {
    const wrapper = tableWrapperRef.current
    if (!wrapper) return

    setScrollState({
      canScrollLeft: wrapper.scrollLeft > 10,
      canScrollRight: wrapper.scrollLeft < wrapper.scrollWidth - wrapper.clientWidth - 10,
    })
  }, [])

  // Attach scroll listener
  useEffect(() => {
    const wrapper = tableWrapperRef.current
    if (!wrapper) return

    updateScrollState()
    wrapper.addEventListener('scroll', updateScrollState, { passive: true })
    window.addEventListener('resize', updateScrollState)

    return () => {
      wrapper.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
    }
  }, [updateScrollState, chainData])

  // View toggle options
  const viewOptions = [
    { value: 'calls', label: 'Calls', icon: TrendingUp },
    { value: 'puts', label: 'Puts', icon: TrendingDown },
  ]

  // Calculate moneyness intensity (0-3 scale for CSS classes)
  const getMoneyness = (strike, price, type) => {
    const diff = type === 'call' ? price - strike : strike - price
    const percent = diff / price
    if (percent <= 0) return 0
    if (percent < 0.05) return 1
    if (percent < 0.1) return 2
    return 3
  }

  // Calculate theoretical prices if not provided
  const enrichedChain = useMemo(() => {
    if (!underlyingPrice || !selectedExpiration) return []

    const daysToExp = Math.ceil((new Date(selectedExpiration) - new Date()) / (1000 * 60 * 60 * 24))
    const T = daysToYears(daysToExp)

    if (chainData.length > 0) {
      return chainData.map(row => ({
        ...row,
        callITM: row.strike < underlyingPrice,
        putITM: row.strike > underlyingPrice,
        callMoneyness: getMoneyness(row.strike, underlyingPrice, 'call'),
        putMoneyness: getMoneyness(row.strike, underlyingPrice, 'put'),
        callGreeks: calculateGreeks(
          'call',
          underlyingPrice,
          row.strike,
          T,
          riskFreeRate,
          row.callIV || volatility
        ),
        putGreeks: calculateGreeks(
          'put',
          underlyingPrice,
          row.strike,
          T,
          riskFreeRate,
          row.putIV || volatility
        ),
      }))
    }

    // Generate theoretical chain around current price
    const strikes = generateStrikes(underlyingPrice, 20)
    return strikes.map(strike => {
      const callPrice = blackScholes('call', underlyingPrice, strike, T, riskFreeRate, volatility)
      const putPrice = blackScholes('put', underlyingPrice, strike, T, riskFreeRate, volatility)
      const callGreeks = calculateGreeks(
        'call',
        underlyingPrice,
        strike,
        T,
        riskFreeRate,
        volatility
      )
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
        callMoneyness: getMoneyness(strike, underlyingPrice, 'call'),
        putBid: Math.max(0, putPrice - 0.05),
        putAsk: putPrice + 0.05,
        putLast: putPrice,
        putVolume: Math.floor(Math.random() * 1000),
        putOpenInt: Math.floor(Math.random() * 5000),
        putIV: volatility,
        putGreeks,
        putITM: strike > underlyingPrice,
        putMoneyness: getMoneyness(strike, underlyingPrice, 'put'),
      }
    })
  }, [chainData, underlyingPrice, selectedExpiration, volatility, riskFreeRate])

  // Filter strikes based on selection (view-aware for single-view mode)
  const filteredChain = useMemo(() => {
    if (strikeFilter === 'all') return enrichedChain

    return enrichedChain.filter(row => {
      if (strikeFilter === 'itm') {
        return chainView === 'calls' ? row.callITM : row.putITM
      }
      if (strikeFilter === 'otm') {
        return chainView === 'calls' ? !row.callITM : !row.putITM
      }
      if (strikeFilter === 'near') {
        const percentAway = Math.abs(row.strike - underlyingPrice) / underlyingPrice
        return percentAway <= 0.1
      }
      return true
    })
  }, [enrichedChain, strikeFilter, underlyingPrice, chainView])

  const handleOptionClick = (type, strike, data) => {
    const option = {
      type,
      strike,
      premium: type === 'call' ? data.callLast : data.putLast,
      greeks: type === 'call' ? data.callGreeks : data.putGreeks,
      iv: type === 'call' ? data.callIV : data.putIV,
      bid: type === 'call' ? data.callBid : data.putBid,
      ask: type === 'call' ? data.callAsk : data.putAsk,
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

  // Quick trade action - directly add with position
  const handleQuickTrade = (e, type, strike, data, position) => {
    e.stopPropagation()
    const option = {
      type,
      strike,
      premium: type === 'call' ? data.callLast : data.putLast,
      greeks: type === 'call' ? data.callGreeks : data.putGreeks,
      iv: type === 'call' ? data.callIV : data.putIV,
      bid: type === 'call' ? data.callBid : data.putBid,
      ask: type === 'call' ? data.callAsk : data.putAsk,
      position, // 'long' or 'short'
    }

    if (onOptionSelect) {
      onOptionSelect(option)
    }
  }

  const formatPrice = price => {
    if (price === null || price === undefined) return '-'
    return price.toFixed(2)
  }

  const formatVolume = vol => {
    if (!vol) return '-'
    if (vol >= 1000) return `${(vol / 1000).toFixed(1)}K`
    return vol.toString()
  }

  // IV color class based on level
  const getIVClass = iv => {
    const pct = (iv || 0) * 100
    if (pct > 50) return 'iv-high'
    if (pct < 25) return 'iv-low'
    return ''
  }

  if (!underlyingPrice) {
    return (
      <div className="options-chain-empty">
        <Info size={24} />
        <p>Select a symbol to view options chain</p>
      </div>
    )
  }

  // Inline Greeks tooltip for Delta cell hover
  const GreeksTooltip = ({ greeks }) => (
    <span className="greeks-hover-tooltip">
      <span className="greeks-tooltip-content">
        <span className="tooltip-row">
          <span className="tooltip-label">Delta</span>
          <span className="tooltip-val">{greeks?.delta?.toFixed(4) || '-'}</span>
        </span>
        <span className="tooltip-row">
          <span className="tooltip-label">Gamma</span>
          <span className="tooltip-val">{greeks?.gamma?.toFixed(4) || '-'}</span>
        </span>
        <span className="tooltip-row">
          <span className="tooltip-label">Theta</span>
          <span className="tooltip-val">{greeks?.theta?.toFixed(4) || '-'}</span>
        </span>
        <span className="tooltip-row">
          <span className="tooltip-label">Vega</span>
          <span className="tooltip-val">{greeks?.vega?.toFixed(4) || '-'}</span>
        </span>
      </span>
    </span>
  )

  // Mobile view
  if (isMobile) {
    return (
      <MobileOptionsChain
        symbol={symbol}
        underlyingPrice={underlyingPrice}
        expirationDates={expirationDates}
        selectedExpiration={selectedExpiration}
        onExpirationChange={onExpirationChange}
        chainData={filteredChain}
        chainView={chainView}
        onChainViewChange={setChainView}
        onOptionSelect={handleOptionClick}
        selectedOptions={selectedOptions}
        loading={loading}
        viewOptions={viewOptions}
      />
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
          {/* View Toggle - Calls/Puts */}
          <SegmentedControl
            options={viewOptions}
            value={chainView}
            onChange={setChainView}
            size="sm"
            ariaLabel="Option type view"
          />

          {/* Strike Filter */}
          <select
            value={strikeFilter}
            onChange={e => setStrikeFilter(e.target.value)}
            className="strike-filter"
          >
            <option value="near">Near the Money</option>
            <option value="all">All Strikes</option>
            <option value="itm">In the Money</option>
            <option value="otm">Out of Money</option>
          </select>

          {loading && <RefreshCw size={16} className="spinning" />}
        </div>
      </div>

      {/* Expiration Pills */}
      <ExpirationPills
        dates={expirationDates}
        selected={selectedExpiration}
        onChange={onExpirationChange}
        loading={loading}
      />

      {/* Chain Table */}
      <div className="chain-table-container">
        <div ref={tableWrapperRef} className="chain-table-wrapper">
          <table className="chain-table">
            <thead>
              <tr className="chain-table-header">
                {chainView === 'calls' && (
                  <>
                    <th className="action-col"></th>
                    <th className="price-col">Last</th>
                    <th className="price-col">Bid</th>
                    <th className="price-col">Ask</th>
                    <th className="volume-col">Vol</th>
                    <th className="oi-col">OI</th>
                    <th className="strike-col">Strike</th>
                    <th className="iv-col">IV</th>
                    <th className="delta-col">Delta</th>
                  </>
                )}
                {chainView === 'puts' && (
                  <>
                    <th className="strike-col">Strike</th>
                    <th className="iv-col">IV</th>
                    <th className="delta-col">Delta</th>
                    <th className="price-col">Last</th>
                    <th className="price-col">Bid</th>
                    <th className="price-col">Ask</th>
                    <th className="volume-col">Vol</th>
                    <th className="oi-col">OI</th>
                    <th className="action-col"></th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {filteredChain.map(row => {
                const isATM = Math.abs(row.strike - underlyingPrice) / underlyingPrice < 0.01
                const isITM = chainView === 'calls' ? row.callITM : row.putITM
                const moneyness = chainView === 'calls' ? row.callMoneyness : row.putMoneyness
                const isSelected =
                  chainView === 'calls'
                    ? selectedOptions.some(o => o.type === 'call' && o.strike === row.strike)
                    : selectedOptions.some(o => o.type === 'put' && o.strike === row.strike)

                return (
                  <tr
                    key={row.strike}
                    className={`
                    chain-row
                    ${isATM ? 'atm-row' : ''}
                    ${isITM ? `itm-row itm-${moneyness} ${chainView}-itm` : 'otm-row'}
                  `}
                  >
                    {chainView === 'calls' && (
                      <>
                        <td className="action-col">
                          <button
                            className="quick-trade-btn buy"
                            onClick={e => handleQuickTrade(e, 'call', row.strike, row, 'long')}
                            title="Buy Call"
                            aria-label={`Buy ${row.strike} call`}
                          >
                            <Plus size={14} />
                          </button>
                        </td>
                        <td
                          className={`price-cell clickable ${isSelected ? 'selected' : ''}`}
                          onClick={() => handleOptionClick('call', row.strike, row)}
                        >
                          {formatPrice(row.callLast)}
                        </td>
                        <td className="price-cell bid">{formatPrice(row.callBid)}</td>
                        <td className="price-cell ask">{formatPrice(row.callAsk)}</td>
                        <td className="volume-cell">{formatVolume(row.callVolume)}</td>
                        <td className="oi-cell">{formatVolume(row.callOpenInt)}</td>
                        <td className={`strike-cell ${isATM ? 'atm' : ''}`}>
                          <span className="strike-price">{row.strike.toFixed(2)}</span>
                          {isATM && <span className="atm-badge">ATM</span>}
                        </td>
                        <td className={`iv-cell ${getIVClass(row.callIV)}`}>
                          {((row.callIV || volatility) * 100).toFixed(1)}%
                        </td>
                        <td className="delta-cell">
                          <span className="delta-value">
                            {row.callGreeks?.delta?.toFixed(2)}
                            <GreeksTooltip greeks={row.callGreeks} />
                          </span>
                        </td>
                      </>
                    )}

                    {chainView === 'puts' && (
                      <>
                        <td className={`strike-cell ${isATM ? 'atm' : ''}`}>
                          <span className="strike-price">{row.strike.toFixed(2)}</span>
                          {isATM && <span className="atm-badge">ATM</span>}
                        </td>
                        <td className={`iv-cell ${getIVClass(row.putIV)}`}>
                          {((row.putIV || volatility) * 100).toFixed(1)}%
                        </td>
                        <td className="delta-cell">
                          <span className="delta-value">
                            {row.putGreeks?.delta?.toFixed(2)}
                            <GreeksTooltip greeks={row.putGreeks} />
                          </span>
                        </td>
                        <td
                          className={`price-cell clickable ${isSelected ? 'selected' : ''}`}
                          onClick={() => handleOptionClick('put', row.strike, row)}
                        >
                          {formatPrice(row.putLast)}
                        </td>
                        <td className="price-cell bid">{formatPrice(row.putBid)}</td>
                        <td className="price-cell ask">{formatPrice(row.putAsk)}</td>
                        <td className="volume-cell">{formatVolume(row.putVolume)}</td>
                        <td className="oi-cell">{formatVolume(row.putOpenInt)}</td>
                        <td className="action-col">
                          <button
                            className="quick-trade-btn buy"
                            onClick={e => handleQuickTrade(e, 'put', row.strike, row, 'long')}
                            title="Buy Put"
                            aria-label={`Buy ${row.strike} put`}
                          >
                            <Plus size={14} />
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Scroll fade indicators */}
        {scrollState.canScrollLeft && <div className="chain-scroll-fade chain-scroll-fade--left" />}
        {scrollState.canScrollRight && (
          <div className="chain-scroll-fade chain-scroll-fade--right" />
        )}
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
                  onClick={() =>
                    setSelectedOptions(prev =>
                      prev.filter(o => !(o.type === opt.type && o.strike === opt.strike))
                    )
                  }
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
          <span className={`legend-dot ${chainView === 'calls' ? 'call' : 'put'}`}></span>
          {chainView === 'calls' ? 'Call' : 'Put'} ITM
        </span>
        <span className="legend-item atm">
          <span className="legend-dot atm"></span>
          At the Money
        </span>
        <span className="legend-item otm">
          <span className="legend-dot otm"></span>
          OTM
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
