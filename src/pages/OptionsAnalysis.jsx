import { useState, useMemo, useCallback, useEffect } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Search,
  Calculator,
  BookOpen,
  BarChart2,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import Card from '../components/common/Card'
import OptionsChain from '../components/Options/OptionsChain'
import GreeksDisplay, { GreeksSummary } from '../components/Options/GreeksDisplay'
import PnLDiagram from '../components/Options/PnLDiagram'
import {
  blackScholes,
  calculateGreeks,
  analyzePosition,
  daysToExpiration,
  daysToYears,
  OPTION_STRATEGIES,
} from '../services/options/optionsPricing'
import { optionsDataService } from '../services/options/optionsDataService'

/**
 * Options Analysis Page
 *
 * Comprehensive options analysis tool with:
 * - Options chain viewer
 * - Greeks calculator
 * - P&L diagrams
 * - Strategy builder
 */
export default function OptionsAnalysis() {
  // Symbol search state
  const [symbol, setSymbol] = useState('')
  const [symbolInput, setSymbolInput] = useState('')
  const [underlyingPrice, setUnderlyingPrice] = useState(null)
  const [loading, setLoading] = useState(false)

  // Options chain state
  const [expirationDates, setExpirationDates] = useState([])
  const [selectedExpiration, setSelectedExpiration] = useState('')
  const [chainData, setChainData] = useState([])
  const [dataSource, setDataSource] = useState('mock') // 'mock' or 'live'

  // Position builder state
  const [positionLegs, setPositionLegs] = useState([])
  const [activeTab, setActiveTab] = useState('chain') // chain, calculator, strategies

  // Calculator state
  const [calcParams, setCalcParams] = useState({
    optionType: 'call',
    spotPrice: '',
    strikePrice: '',
    daysToExp: '30',
    riskFreeRate: '5',
    volatility: '30',
    dividendYield: '0',
  })

  // Mock prices for fallback when no API quote available
  const mockPrices = {
    AAPL: 185.5,
    MSFT: 420.25,
    GOOGL: 175.8,
    TSLA: 245.0,
    AMZN: 185.75,
    NVDA: 875.5,
    SPY: 505.25,
    QQQ: 435.5,
  }

  // Load symbol data using options data service
  const loadSymbolData = useCallback(async () => {
    if (!symbolInput.trim()) return

    setLoading(true)
    try {
      const uppercaseSymbol = symbolInput.toUpperCase()
      setSymbol(uppercaseSymbol)

      // Try to get real quote from provider
      const quote = await optionsDataService.getQuote(uppercaseSymbol)
      const price = quote?.price || mockPrices[uppercaseSymbol] || 100 + Math.random() * 400
      setUnderlyingPrice(price)

      // Get expiration dates (live or mock)
      const expirations = await optionsDataService.getExpirations(uppercaseSymbol)
      setExpirationDates(expirations)
      setSelectedExpiration(expirations[2] || expirations[0]) // Default to ~3 weeks out

      // Track data source based on actual result (not just config)
      setDataSource(optionsDataService.getLastDataSource())

      // Update calculator with current price
      setCalcParams(prev => ({
        ...prev,
        spotPrice: price.toFixed(2),
        strikePrice: Math.round(price / 5) * 5, // Round to nearest $5
      }))
    } catch {
      // Failed to load symbol - using mock data
      setDataSource('mock')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolInput])

  // Load options chain when expiration changes
  const loadOptionsChain = useCallback(async () => {
    if (!symbol || !selectedExpiration || !underlyingPrice) return

    setLoading(true)
    try {
      const result = await optionsDataService.getOptionsChain(
        symbol,
        selectedExpiration,
        underlyingPrice
      )
      setChainData(result.data)
      // Update data source based on actual result
      setDataSource(result.dataSource)
    } catch {
      // Failed to load options chain
      setChainData([])
      setDataSource('mock')
    } finally {
      setLoading(false)
    }
  }, [symbol, selectedExpiration, underlyingPrice])

  // Load chain when symbol or expiration changes
  useEffect(() => {
    if (symbol && selectedExpiration && underlyingPrice) {
      loadOptionsChain()
    }
  }, [symbol, selectedExpiration, underlyingPrice, loadOptionsChain])

  // Handle option selection from chain
  const handleOptionSelect = useCallback(option => {
    setPositionLegs(prev => {
      const exists = prev.find(l => l.type === option.type && l.strike === option.strike)
      if (exists) {
        return prev.filter(l => !(l.type === option.type && l.strike === option.strike))
      }
      return [
        ...prev,
        {
          ...option,
          position: 'long',
          contracts: 1,
        },
      ]
    })
  }, [])

  // Update leg properties
  const updateLeg = useCallback((index, updates) => {
    setPositionLegs(prev => prev.map((leg, i) => (i === index ? { ...leg, ...updates } : leg)))
  }, [])

  // Remove leg
  const removeLeg = useCallback(index => {
    setPositionLegs(prev => prev.filter((_, i) => i !== index))
  }, [])

  // Add strategy template
  const addStrategy = useCallback(
    strategyKey => {
      const strategy = OPTION_STRATEGIES[strategyKey]
      if (!strategy || !underlyingPrice) return

      const atm = Math.round(underlyingPrice / 5) * 5
      const daysToExp = selectedExpiration ? daysToExpiration(selectedExpiration) : 30
      const T = daysToYears(daysToExp)
      const vol = 0.3

      let legs = []

      switch (strategyKey) {
        case 'LONG_CALL':
          legs = [
            {
              type: 'call',
              position: 'long',
              strike: atm,
              premium: blackScholes('call', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        case 'LONG_PUT':
          legs = [
            {
              type: 'put',
              position: 'long',
              strike: atm,
              premium: blackScholes('put', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        case 'BULL_CALL_SPREAD':
          legs = [
            {
              type: 'call',
              position: 'long',
              strike: atm,
              premium: blackScholes('call', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'call',
              position: 'short',
              strike: atm + 10,
              premium: blackScholes('call', underlyingPrice, atm + 10, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        case 'BEAR_PUT_SPREAD':
          legs = [
            {
              type: 'put',
              position: 'long',
              strike: atm,
              premium: blackScholes('put', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'put',
              position: 'short',
              strike: atm - 10,
              premium: blackScholes('put', underlyingPrice, atm - 10, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        case 'LONG_STRADDLE':
          legs = [
            {
              type: 'call',
              position: 'long',
              strike: atm,
              premium: blackScholes('call', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'put',
              position: 'long',
              strike: atm,
              premium: blackScholes('put', underlyingPrice, atm, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        case 'IRON_CONDOR':
          legs = [
            {
              type: 'put',
              position: 'long',
              strike: atm - 20,
              premium: blackScholes('put', underlyingPrice, atm - 20, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'put',
              position: 'short',
              strike: atm - 10,
              premium: blackScholes('put', underlyingPrice, atm - 10, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'call',
              position: 'short',
              strike: atm + 10,
              premium: blackScholes('call', underlyingPrice, atm + 10, T, 0.05, vol),
              contracts: 1,
            },
            {
              type: 'call',
              position: 'long',
              strike: atm + 20,
              premium: blackScholes('call', underlyingPrice, atm + 20, T, 0.05, vol),
              contracts: 1,
            },
          ]
          break

        default:
          return
      }

      // Add Greeks to each leg
      legs = legs.map(leg => ({
        ...leg,
        greeks: calculateGreeks(leg.type, underlyingPrice, leg.strike, T, 0.05, vol),
      }))

      setPositionLegs(legs)
    },
    [underlyingPrice, selectedExpiration]
  )

  // Calculator results
  const calcResults = useMemo(() => {
    const {
      optionType,
      spotPrice,
      strikePrice,
      daysToExp,
      riskFreeRate,
      volatility,
      dividendYield,
    } = calcParams

    const S = parseFloat(spotPrice)
    const K = parseFloat(strikePrice)
    const days = parseFloat(daysToExp)
    const r = parseFloat(riskFreeRate) / 100
    const sigma = parseFloat(volatility) / 100
    const q = parseFloat(dividendYield) / 100

    if (!S || !K || !days || isNaN(r) || isNaN(sigma)) return null

    const T = days / 365
    const price = blackScholes(optionType, S, K, T, r, sigma, q)
    const greeks = calculateGreeks(optionType, S, K, T, r, sigma, q)

    return {
      price: price.toFixed(2),
      ...greeks,
      intrinsicValue:
        optionType === 'call' ? Math.max(0, S - K).toFixed(2) : Math.max(0, K - S).toFixed(2),
      timeValue: (
        price - (optionType === 'call' ? Math.max(0, S - K) : Math.max(0, K - S))
      ).toFixed(2),
      moneyness:
        optionType === 'call'
          ? S > K
            ? 'ITM'
            : S < K
              ? 'OTM'
              : 'ATM'
          : S < K
            ? 'ITM'
            : S > K
              ? 'OTM'
              : 'ATM',
    }
  }, [calcParams])

  // Position analysis
  const positionAnalysis = useMemo(() => {
    if (!positionLegs.length || !underlyingPrice || !selectedExpiration) return null

    const daysToExp = daysToExpiration(selectedExpiration)
    return analyzePosition(positionLegs, underlyingPrice, daysToExp, 0.3, 0.05)
  }, [positionLegs, underlyingPrice, selectedExpiration])

  return (
    <div className="options-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Options Analysis</h1>
          <p className="page-subtitle">
            Analyze options chains, build strategies, and calculate Greeks
          </p>
        </div>
      </div>

      {/* Symbol Search */}
      <Card className="symbol-search-card">
        <div className="symbol-search">
          <div className="search-input-wrapper">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Enter symbol (e.g., AAPL, MSFT, SPY)"
              value={symbolInput}
              onChange={e => setSymbolInput(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && loadSymbolData()}
              className="search-input"
            />
            <button className="btn btn-primary" onClick={loadSymbolData} disabled={loading}>
              {loading ? <RefreshCw size={16} className="spinning" /> : 'Load'}
            </button>
          </div>

          {underlyingPrice && (
            <div className="underlying-info">
              <span className="symbol-badge">{symbol}</span>
              <span className="price">${underlyingPrice.toFixed(2)}</span>
              <span
                className={`data-source-badge ${dataSource}`}
                title={
                  dataSource === 'live'
                    ? 'Live data from ' + optionsDataService.getProviderName()
                    : 'Simulated data using Black-Scholes'
                }
              >
                {dataSource === 'live' ? <Wifi size={12} /> : <WifiOff size={12} />}
                {dataSource === 'live' ? 'Live' : 'Simulated'}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Main Content */}
      <div className="options-content">
        {/* Tab Navigation */}
        <div className="options-tabs">
          <button
            className={`tab-btn ${activeTab === 'chain' ? 'active' : ''}`}
            onClick={() => setActiveTab('chain')}
          >
            <BarChart2 size={16} />
            Options Chain
          </button>
          <button
            className={`tab-btn ${activeTab === 'calculator' ? 'active' : ''}`}
            onClick={() => setActiveTab('calculator')}
          >
            <Calculator size={16} />
            Calculator
          </button>
          <button
            className={`tab-btn ${activeTab === 'strategies' ? 'active' : ''}`}
            onClick={() => setActiveTab('strategies')}
          >
            <BookOpen size={16} />
            Strategies
          </button>
        </div>

        {/* Tab Content */}
        <div className="tab-content">
          {/* Options Chain Tab */}
          {activeTab === 'chain' && (
            <Card className="chain-card">
              <OptionsChain
                symbol={symbol}
                underlyingPrice={underlyingPrice}
                expirationDates={expirationDates}
                selectedExpiration={selectedExpiration}
                onExpirationChange={setSelectedExpiration}
                chainData={chainData}
                onOptionSelect={handleOptionSelect}
                loading={loading}
              />
            </Card>
          )}

          {/* Calculator Tab */}
          {activeTab === 'calculator' && (
            <Card className="calculator-card">
              <div className="calculator-layout">
                <div className="calc-inputs">
                  <h3>Black-Scholes Calculator</h3>

                  <div className="calc-form">
                    <div className="form-row">
                      <span id="option-type-label" className="form-label">
                        Option Type
                      </span>
                      <div
                        className="toggle-group"
                        role="group"
                        aria-labelledby="option-type-label"
                      >
                        <button
                          className={`toggle-btn ${calcParams.optionType === 'call' ? 'active' : ''}`}
                          onClick={() => setCalcParams(p => ({ ...p, optionType: 'call' }))}
                        >
                          <TrendingUp size={14} /> Call
                        </button>
                        <button
                          className={`toggle-btn ${calcParams.optionType === 'put' ? 'active' : ''}`}
                          onClick={() => setCalcParams(p => ({ ...p, optionType: 'put' }))}
                        >
                          <TrendingDown size={14} /> Put
                        </button>
                      </div>
                    </div>

                    <div className="form-row">
                      <label htmlFor="spot-price">Spot Price ($)</label>
                      <input
                        id="spot-price"
                        type="number"
                        value={calcParams.spotPrice}
                        onChange={e => setCalcParams(p => ({ ...p, spotPrice: e.target.value }))}
                        placeholder="100.00"
                      />
                    </div>

                    <div className="form-row">
                      <label htmlFor="strike-price">Strike Price ($)</label>
                      <input
                        id="strike-price"
                        type="number"
                        value={calcParams.strikePrice}
                        onChange={e => setCalcParams(p => ({ ...p, strikePrice: e.target.value }))}
                        placeholder="100.00"
                      />
                    </div>

                    <div className="form-row">
                      <label htmlFor="days-to-exp">Days to Expiration</label>
                      <input
                        id="days-to-exp"
                        type="number"
                        value={calcParams.daysToExp}
                        onChange={e => setCalcParams(p => ({ ...p, daysToExp: e.target.value }))}
                        placeholder="30"
                      />
                    </div>

                    <div className="form-row">
                      <label htmlFor="risk-free-rate">Risk-Free Rate (%)</label>
                      <input
                        id="risk-free-rate"
                        type="number"
                        value={calcParams.riskFreeRate}
                        onChange={e => setCalcParams(p => ({ ...p, riskFreeRate: e.target.value }))}
                        placeholder="5"
                        step="0.1"
                      />
                    </div>

                    <div className="form-row">
                      <label htmlFor="volatility">Volatility (%)</label>
                      <input
                        id="volatility"
                        type="number"
                        value={calcParams.volatility}
                        onChange={e => setCalcParams(p => ({ ...p, volatility: e.target.value }))}
                        placeholder="30"
                        step="1"
                      />
                    </div>

                    <div className="form-row">
                      <label htmlFor="dividend-yield">Dividend Yield (%)</label>
                      <input
                        id="dividend-yield"
                        type="number"
                        value={calcParams.dividendYield}
                        onChange={e =>
                          setCalcParams(p => ({ ...p, dividendYield: e.target.value }))
                        }
                        placeholder="0"
                        step="0.1"
                      />
                    </div>
                  </div>
                </div>

                {/* Calculator Results */}
                {calcResults && (
                  <div className="calc-results">
                    <div className="result-card primary">
                      <span className="result-label">Option Price</span>
                      <span className="result-value">${calcResults.price}</span>
                      <span className="result-badge">{calcResults.moneyness}</span>
                    </div>

                    <div className="result-breakdown">
                      <div className="breakdown-item">
                        <span>Intrinsic Value</span>
                        <span>${calcResults.intrinsicValue}</span>
                      </div>
                      <div className="breakdown-item">
                        <span>Time Value</span>
                        <span>${calcResults.timeValue}</span>
                      </div>
                    </div>

                    <GreeksDisplay
                      greeks={calcResults}
                      position="long"
                      contracts={1}
                      showExplanations={true}
                    />
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Strategies Tab */}
          {activeTab === 'strategies' && (
            <Card className="strategies-card">
              <div className="strategies-layout">
                <div className="strategy-templates">
                  <h3>Strategy Templates</h3>
                  <div className="template-grid">
                    {Object.entries(OPTION_STRATEGIES).map(([key, strategy]) => (
                      <button
                        key={key}
                        className="template-card"
                        onClick={() => addStrategy(key)}
                        disabled={!underlyingPrice}
                      >
                        <span className={`outlook-badge ${strategy.outlook}`}>
                          {strategy.outlook}
                        </span>
                        <h4>{strategy.name}</h4>
                        <p>{strategy.description}</p>
                        <span className="risk-profile">{strategy.riskProfile} risk</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Position Builder (always visible when legs exist) */}
        {positionLegs.length > 0 && (
          <Card className="position-builder-card">
            <div className="position-builder">
              <h3>Position Builder</h3>

              {/* Legs Table */}
              <div className="legs-table">
                <div className="legs-header">
                  <span>Action</span>
                  <span>Type</span>
                  <span>Strike</span>
                  <span>Premium</span>
                  <span>Qty</span>
                  <span></span>
                </div>
                {positionLegs.map((leg, i) => (
                  <div key={i} className="leg-row">
                    <select
                      value={leg.position}
                      onChange={e => updateLeg(i, { position: e.target.value })}
                      className={`position-select ${leg.position}`}
                    >
                      <option value="long">BUY</option>
                      <option value="short">SELL</option>
                    </select>
                    <span className={`type-badge ${leg.type}`}>{leg.type.toUpperCase()}</span>
                    <span className="strike">${leg.strike}</span>
                    <span className="premium">${leg.premium.toFixed(2)}</span>
                    <input
                      type="number"
                      value={leg.contracts}
                      onChange={e => updateLeg(i, { contracts: parseInt(e.target.value) || 1 })}
                      min="1"
                      className="qty-input"
                    />
                    <button className="remove-btn" onClick={() => removeLeg(i)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Position Analysis */}
              {positionAnalysis && (
                <div className="position-analysis">
                  <div className="analysis-metrics">
                    <div className="metric">
                      <span className="label">Net Premium</span>
                      <span
                        className={`value ${positionAnalysis.netPremium >= 0 ? 'positive' : 'negative'}`}
                      >
                        ${Math.abs(positionAnalysis.netPremium).toFixed(2)}
                        <small>{positionAnalysis.netPremium >= 0 ? ' Credit' : ' Debit'}</small>
                      </span>
                    </div>
                    <div className="metric">
                      <span className="label">Max Profit</span>
                      <span className="value positive">
                        {positionAnalysis.maxProfit === 'Unlimited'
                          ? 'Unlimited'
                          : `$${positionAnalysis.maxProfit}`}
                      </span>
                    </div>
                    <div className="metric">
                      <span className="label">Max Loss</span>
                      <span className="value negative">
                        {positionAnalysis.maxLoss === 'Unlimited'
                          ? 'Unlimited'
                          : `$${Math.abs(positionAnalysis.maxLoss)}`}
                      </span>
                    </div>
                    <div className="metric">
                      <span className="label">Breakeven</span>
                      <span className="value">
                        {positionAnalysis.breakevens.length > 0
                          ? positionAnalysis.breakevens.map(b => `$${b}`).join(', ')
                          : 'N/A'}
                      </span>
                    </div>
                  </div>

                  <GreeksSummary positions={positionLegs} />
                </div>
              )}

              {/* P&L Diagram */}
              <div className="pnl-section">
                <h4>P&L at Expiration</h4>
                <PnLDiagram legs={positionLegs} currentPrice={underlyingPrice} height={300} />
              </div>

              {/* Clear Position */}
              <button className="btn btn-secondary clear-btn" onClick={() => setPositionLegs([])}>
                <Trash2 size={14} />
                Clear Position
              </button>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
