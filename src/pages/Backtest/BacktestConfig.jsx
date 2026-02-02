/**
 * BacktestConfig Component
 *
 * Configuration panel for backtest settings including asset selection,
 * strategy, date range, capital, and advanced settings.
 */

import {
  BarChart2,
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Calendar,
  DollarSign,
  Percent,
  Settings,
  Crosshair,
  Shield,
  TrendingDown,
  Target,
  Info,
  Layers,
  PieChart,
  GitBranch,
  Shuffle,
  Sliders,
  AlertTriangle,
  Plus,
  X,
  Edit2,
  RotateCcw,
  Search
} from 'lucide-react'
import Card from '../../components/common/Card'
import { BENCHMARKS } from '../../services/backtest/benchmark'
import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'
import { STRATEGY_PARAMETERS, OPTIMIZATION_OBJECTIVES } from '../../services/backtest/optimizer'
import { StrategyBuilder } from '../../components/StrategyBuilder'
import { useState, useMemo } from 'react'
import {
  SECTORS,
  STOCK_SYMBOLS,
  CRYPTO_SYMBOLS,
  STRATEGIES,
  POSITION_SIZING_LABELS,
  DATE_PRESETS,
  REBALANCE_FREQUENCIES,
  ORDER_TYPES,
  getSymbolsByAssetClass,
  getFilterOptions,
  filterSymbols,
  getAllStrategies,
  getStrategyParameters,
  saveStrategyParameters,
  resetStrategyParameters
} from './constants'

/**
 * BacktestConfig - Configuration panel for backtest settings
 */
export default function BacktestConfig({
  state,
  actions,
  customStrategies,
  onSaveStrategy,
  isRunning
}) {
  const {
    assetClass,
    selectedSymbols,
    strategy,
    startDate,
    endDate,
    capital,
    commission,
    showAdvanced,
    showStrategyBuilder,
    sectorFilter,
    // Transaction costs
    transactionCostModel,
    slippagePercent,
    bidAskSpread,
    marketImpactCoeff,
    enablePartialFills,
    // Position sizing
    positionSizingMethod,
    positionSizingPercent,
    riskPerTrade,
    // Risk management
    enableStopLoss,
    stopLossPercent,
    stopLossType,
    enableTakeProfit,
    takeProfitPercent,
    enableTrailingStop,
    trailingStopPercent,
    // Short selling
    enableShortSelling,
    // Order types
    orderType,
    limitOffsetPercent,
    stopTriggerPercent,
    // Position limits
    enableMaxPositions,
    maxOpenPositions,
    // Rebalancing
    enableRebalancing,
    rebalanceFrequency,
    rebalanceThreshold,
    // Benchmark
    enableBenchmark,
    benchmark,
    // Validation
    enableWalkForward,
    inSampleRatio,
    // Monte Carlo
    enableMonteCarlo,
    monteCarloSimulations,
    // Optimization
    enableOptimization,
    optimizationObjective,
    paramRanges,
    // Comparison
    enableComparison,
    comparisonStrategies
  } = state

  // Symbol search state
  const [symbolSearch, setSymbolSearch] = useState('')

  // Get symbols based on asset class
  const allSymbols = getSymbolsByAssetClass(assetClass)
  const symbols = filterSymbols(allSymbols, sectorFilter, assetClass)
  const filterOptions = getFilterOptions(assetClass)
  const allStrategies = getAllStrategies(customStrategies)
  const selectedStrategy = allStrategies.find(s => s.id === strategy)

  // Filter symbols by search query
  const displayedSymbols = useMemo(() => {
    if (!symbolSearch.trim()) return symbols
    const query = symbolSearch.toLowerCase().trim()
    return symbols.filter(s =>
      s.symbol.toLowerCase().includes(query) ||
      (s.displaySymbol && s.displaySymbol.toLowerCase().includes(query)) ||
      (s.name && s.name.toLowerCase().includes(query)) ||
      (s.industry && s.industry.toLowerCase().includes(query))
    )
  }, [symbols, symbolSearch])

  const toggleSymbol = (symbol) => {
    if (selectedSymbols.includes(symbol)) {
      actions.setSelectedSymbols(selectedSymbols.filter(s => s !== symbol))
    } else {
      actions.setSelectedSymbols([...selectedSymbols, symbol])
    }
  }

  const handleDatePreset = (preset) => {
    const today = new Date()
    let start
    if (preset.type === 'ytd') {
      start = new Date(today.getFullYear(), 0, 1)
    } else if (preset.type === 'max') {
      start = new Date('2010-01-01')
    } else {
      start = new Date(today)
      start.setMonth(start.getMonth() - preset.months)
    }
    actions.setStartDate(start.toISOString().split('T')[0])
    actions.setEndDate(today.toISOString().split('T')[0])
  }

  return (
    <div className="backtest-config">
      {/* Asset Class Toggle */}
      <Card className="config-section">
        <div className="config-section-header">
          <h3>Asset Class</h3>
        </div>
        <div className="asset-toggle">
          <button
            className={`asset-btn ${assetClass === 'stocks' ? 'active' : ''}`}
            onClick={() => {
              actions.setAssetClass('stocks')
              actions.setSelectedSymbols(['AAPL', 'MSFT'])
              actions.setError(null)
            }}
          >
            <BarChart2 size={16} />
            Stocks
          </button>
          <button
            className={`asset-btn ${assetClass === 'crypto' ? 'active' : ''}`}
            onClick={() => {
              actions.setAssetClass('crypto')
              actions.setSelectedSymbols(['bitcoin', 'ethereum'])
              actions.setError(null)
            }}
          >
            <Activity size={16} />
            Crypto
          </button>
        </div>
      </Card>

      {/* Symbol Selection */}
      <Card className="config-section">
        <div className="config-section-header">
          <h3>Symbols</h3>
          <span className="selection-count">{selectedSymbols.length} selected</span>
        </div>

        {/* Symbol Search */}
        <div className="symbol-search">
          <Search size={14} />
          <input
            type="text"
            placeholder="Search symbols..."
            value={symbolSearch}
            onChange={(e) => setSymbolSearch(e.target.value)}
          />
          {symbolSearch && (
            <button
              className="search-clear"
              onClick={() => setSymbolSearch('')}
              title="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Sector/Category Filter */}
        <div className="sector-filter">
          <label className="filter-label">
            {assetClass === 'stocks' ? 'Sector' : 'Category'}:
          </label>
          <select
            value={sectorFilter}
            onChange={(e) => actions.setSectorFilter(e.target.value)}
            className="sector-select"
          >
            <option value="all">All {assetClass === 'stocks' ? 'Sectors' : 'Categories'}</option>
            {filterOptions.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>

        <div className="symbol-grid">
          {displayedSymbols.length === 0 && symbolSearch ? (
            <div className="no-symbols-found">
              <span>No symbols match "{symbolSearch}"</span>
            </div>
          ) : displayedSymbols.map(s => (
            <button
              key={s.symbol}
              className={`symbol-chip ${selectedSymbols.includes(s.symbol) ? 'selected' : ''}`}
              onClick={() => toggleSymbol(s.symbol)}
              title={assetClass === 'stocks' ? `${s.name} - ${s.industry}` : s.name}
            >
              {selectedSymbols.includes(s.symbol) && <Check size={12} />}
              <span className="symbol-chip-symbol">{s.displaySymbol || s.symbol}</span>
            </button>
          )}
        </div>
        <div className="symbol-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => actions.setSelectedSymbols(symbols.map(s => s.symbol))}
          >
            Select All
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => actions.setSelectedSymbols([])}
          >
            Clear
          </button>
        </div>
      </Card>

      {/* Strategy Selection */}
      <StrategySection
        strategy={strategy}
        setStrategy={actions.setStrategy}
        showStrategyBuilder={showStrategyBuilder}
        setShowStrategyBuilder={actions.setShowStrategyBuilder}
        customStrategies={customStrategies}
        selectedStrategy={selectedStrategy}
      />

      {/* Strategy Builder Modal */}
      {showStrategyBuilder && (
        <div
          className="strategy-builder-modal-overlay"
          onClick={() => actions.setShowStrategyBuilder(false)}
        >
          <div
            className="strategy-builder-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <StrategyBuilder
              initialDefinition={state.currentStrategyDefinition}
              onSave={onSaveStrategy}
              onClose={() => actions.setShowStrategyBuilder(false)}
            />
          </div>
        </div>
      )}

      {/* Date Range */}
      <Card className="config-section">
        <div className="config-section-header">
          <h3>Date Range</h3>
        </div>
        <div className="date-presets">
          {DATE_PRESETS.map(preset => (
            <button
              key={preset.label}
              className="date-preset-btn"
              onClick={() => handleDatePreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="date-inputs">
          <div className="date-field">
            <label>Start <span className="format-hint">(YYYY-MM-DD)</span></label>
            <div className="date-input-wrapper">
              <Calendar size={14} />
              <input
                type="date"
                value={startDate}
                onChange={(e) => actions.setStartDate(e.target.value)}
              />
            </div>
          </div>
          <div className="date-field">
            <label>End <span className="format-hint">(YYYY-MM-DD)</span></label>
            <div className="date-input-wrapper">
              <Calendar size={14} />
              <input
                type="date"
                value={endDate}
                onChange={(e) => actions.setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Capital & Costs */}
      <Card className="config-section">
        <div className="config-section-header">
          <h3>Capital & Costs</h3>
        </div>
        <div className="capital-inputs">
          <div className="capital-field">
            <label>Initial Capital</label>
            <div className={`capital-input-wrapper ${parseFloat(capital) < 100 || parseFloat(capital) < 0 ? 'error' : ''}`}>
              <DollarSign size={14} />
              <input
                type="number"
                value={capital}
                onChange={(e) => {
                  const val = parseFloat(e.target.value)
                  // Allow empty or valid positive numbers
                  if (e.target.value === '' || (!isNaN(val) && val >= 0)) {
                    actions.setCapital(e.target.value)
                  }
                }}
                placeholder="10000"
                min="100"
                max="1000000000"
                step="100"
              />
            </div>
            {parseFloat(capital) < 100 && parseFloat(capital) >= 0 && (
              <span className="input-error-message">Minimum $100 required</span>
            )}
          </div>
          <div className="capital-field">
            <label>
              Commission Rate
              <span className="label-hint">(as decimal)</span>
            </label>
            <div className={`capital-input-wrapper ${parseFloat(commission) < 0 || parseFloat(commission) > 0.1 ? 'error' : ''}`}>
              <Percent size={14} />
              <input
                type="number"
                value={typeof commission === 'number' ? commission.toFixed(4).replace(/\.?0+$/, '') : commission}
                onChange={(e) => {
                  const val = parseFloat(e.target.value)
                  // Allow empty or valid numbers between 0 and 0.1 (10%)
                  if (e.target.value === '' || (!isNaN(val) && val >= 0 && val <= 0.1)) {
                    actions.setCommission(e.target.value)
                  }
                }}
                placeholder="0.001"
                min="0"
                max="0.1"
                step="0.0001"
              />
            </div>
            <span className="input-help">0.001 = 0.1% per trade</span>
            {parseFloat(commission) > 0.1 && (
              <span className="input-error-message">Max 10% (0.1)</span>
            )}
          </div>
        </div>
      </Card>

      {/* Advanced Settings */}
      <Card className="config-section">
        <div
          className="config-section-header clickable"
          onClick={() => actions.setShowAdvanced(!showAdvanced)}
        >
          <h3>
            <Settings size={16} />
            Advanced Settings
          </h3>
          {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>

        {showAdvanced && (
          <AdvancedSettings
            state={state}
            actions={actions}
            assetClass={assetClass}
            strategy={strategy}
          />
        )}
      </Card>
    </div>
  )
}

/**
 * AdvancedSettings - Collapsible advanced configuration options
 */
function AdvancedSettings({ state, actions, assetClass, strategy }) {
  const {
    transactionCostModel,
    slippagePercent,
    bidAskSpread,
    marketImpactCoeff,
    enablePartialFills,
    positionSizingMethod,
    positionSizingPercent,
    riskPerTrade,
    enableStopLoss,
    stopLossPercent,
    stopLossType,
    enableTakeProfit,
    takeProfitPercent,
    enableTrailingStop,
    trailingStopPercent,
    enableShortSelling,
    orderType,
    limitOffsetPercent,
    stopTriggerPercent,
    enableMaxPositions,
    maxOpenPositions,
    enableRebalancing,
    rebalanceFrequency,
    rebalanceThreshold,
    enableBenchmark,
    benchmark,
    enableWalkForward,
    inSampleRatio,
    enableMonteCarlo,
    monteCarloSimulations,
    enableOptimization,
    optimizationObjective,
    enableComparison,
    comparisonStrategies
  } = state

  return (
    <div className="advanced-settings">
      {/* Transaction Costs */}
      <div className="advanced-subsection">
        <h4><Crosshair size={14} /> Transaction Costs</h4>
        <div className="advanced-row">
          <div className="advanced-field">
            <label>Cost Model</label>
            <select
              value={transactionCostModel}
              onChange={(e) => actions.setTransactionCostModel(e.target.value)}
            >
              <option value="none">No Costs</option>
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed Amount</option>
              <option value="volume_based">Volume Based</option>
              <option value="bid_ask_spread">Bid-Ask Spread</option>
              <option value="market_impact">Market Impact</option>
              <option value="composite">Composite (Realistic)</option>
            </select>
          </div>
          <div className="advanced-field">
            <label>
              Slippage (%)
              <span className="label-hint">price impact</span>
            </label>
            <input
              type="number"
              value={slippagePercent}
              onChange={(e) => actions.setSlippagePercent(e.target.value)}
              placeholder="0.1"
              step="0.01"
              disabled={transactionCostModel === 'none'}
            />
            <span className="input-help">Expected price deviation from signal</span>
          </div>
        </div>
        {(transactionCostModel === 'bid_ask_spread' || transactionCostModel === 'composite') && (
          <div className="advanced-row">
            <div className="advanced-field">
              <label>Bid-Ask Spread (bps)</label>
              <input
                type="number"
                value={bidAskSpread}
                onChange={(e) => actions.setBidAskSpread(e.target.value)}
                placeholder="10"
                step="1"
                min="1"
              />
            </div>
          </div>
        )}
        {(transactionCostModel === 'market_impact' || transactionCostModel === 'composite') && (
          <div className="advanced-row">
            <div className="advanced-field">
              <label>Impact Coefficient</label>
              <input
                type="number"
                value={marketImpactCoeff}
                onChange={(e) => actions.setMarketImpactCoeff(e.target.value)}
                placeholder="0.1"
                step="0.01"
              />
            </div>
            <div className="toggle-row">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={enablePartialFills}
                  onChange={(e) => actions.setEnablePartialFills(e.target.checked)}
                />
                <span className="toggle-slider"></span>
                Partial Fills
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Position Sizing */}
      <div className="advanced-subsection">
        <h4><Shield size={14} /> Position Sizing</h4>
        <div className="advanced-row">
          <div className="advanced-field">
            <label>Method</label>
            <select
              value={positionSizingMethod}
              onChange={(e) => actions.setPositionSizingMethod(e.target.value)}
            >
              {Object.entries(POSITION_SIZING_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_PERCENT && (
            <div className="advanced-field">
              <label>Allocation (%)</label>
              <input
                type="number"
                value={positionSizingPercent}
                onChange={(e) => actions.setPositionSizingPercent(e.target.value)}
                placeholder="95"
                step="5"
              />
            </div>
          )}
          {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_FRACTIONAL && (
            <>
              <div className="advanced-field">
                <label>Risk per Trade (%)</label>
                <input
                  type="number"
                  value={riskPerTrade}
                  onChange={(e) => actions.setRiskPerTrade(e.target.value)}
                  placeholder="2"
                  step="0.5"
                />
              </div>
              {!enableStopLoss && (
                <div className="sizing-warning">
                  <AlertTriangle size={12} />
                  <span>Enable Stop Loss for accurate risk-based sizing</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Risk Management */}
      <div className="advanced-subsection">
        <h4><Shield size={14} /> Risk Management</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableStopLoss}
                onChange={(e) => actions.setEnableStopLoss(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Stop Loss
            </label>
          </div>
          {enableStopLoss && (
            <>
              <div className="advanced-field">
                <label>Type</label>
                <select
                  value={stopLossType}
                  onChange={(e) => actions.setStopLossType(e.target.value)}
                >
                  <option value="percent">Percentage</option>
                  <option value="atr">ATR Multiplier</option>
                </select>
              </div>
              <div className="advanced-field">
                <label>{stopLossType === 'percent' ? 'Stop Loss (%)' : 'ATR Multiplier'}</label>
                <input
                  type="number"
                  value={stopLossPercent}
                  onChange={(e) => actions.setStopLossPercent(e.target.value)}
                  placeholder={stopLossType === 'percent' ? '5' : '2'}
                  step={stopLossType === 'percent' ? '0.5' : '0.1'}
                  min="0.1"
                />
              </div>
            </>
          )}
        </div>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableTakeProfit}
                onChange={(e) => actions.setEnableTakeProfit(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Take Profit
            </label>
          </div>
          {enableTakeProfit && (
            <div className="advanced-field">
              <label>Take Profit (%)</label>
              <input
                type="number"
                value={takeProfitPercent}
                onChange={(e) => actions.setTakeProfitPercent(e.target.value)}
                placeholder="10"
                step="1"
                min="0.5"
              />
            </div>
          )}
        </div>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableTrailingStop}
                onChange={(e) => actions.setEnableTrailingStop(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Trailing Stop
            </label>
          </div>
          {enableTrailingStop && (
            <div className="advanced-field">
              <label>Trail Distance (%)</label>
              <input
                type="number"
                value={trailingStopPercent}
                onChange={(e) => actions.setTrailingStopPercent(e.target.value)}
                placeholder="5"
                step="0.5"
                min="0.5"
              />
            </div>
          )}
        </div>
      </div>

      {/* Short Selling */}
      <div className="advanced-subsection">
        <h4><TrendingDown size={14} /> Short Selling</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableShortSelling}
                onChange={(e) => actions.setEnableShortSelling(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Allow Short Positions
            </label>
          </div>
          {enableShortSelling && (
            <div className="info-hint">
              <Info size={12} />
              <span>Strategies can now open short positions when bearish signals occur</span>
            </div>
          )}
        </div>
      </div>

      {/* Order Types */}
      <div className="advanced-subsection">
        <h4><Target size={14} /> Order Types</h4>
        <div className="advanced-row">
          <div className="advanced-field">
            <label>Order Type</label>
            <select
              value={orderType}
              onChange={(e) => actions.setOrderType(e.target.value)}
            >
              {ORDER_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          {(orderType === 'limit' || orderType === 'stop_limit') && (
            <div className="advanced-field">
              <label>Limit Offset %</label>
              <input
                type="number"
                value={limitOffsetPercent}
                onChange={(e) => actions.setLimitOffsetPercent(e.target.value)}
                min="0"
                max="5"
                step="0.1"
              />
            </div>
          )}
          {(orderType === 'stop' || orderType === 'stop_limit') && (
            <div className="advanced-field">
              <label>Stop Trigger %</label>
              <input
                type="number"
                value={stopTriggerPercent}
                onChange={(e) => actions.setStopTriggerPercent(e.target.value)}
                min="0"
                max="10"
                step="0.1"
              />
            </div>
          )}
        </div>
        {orderType !== 'market' && (
          <div className="info-hint">
            <Info size={12} />
            <span>
              {orderType === 'limit' && 'Limit orders execute at specified price or better'}
              {orderType === 'stop' && 'Stop orders trigger when price reaches threshold'}
              {orderType === 'stop_limit' && 'Stop-limit orders become limit orders once stop is triggered'}
            </span>
          </div>
        )}
      </div>

      {/* Position Limits */}
      <div className="advanced-subsection">
        <h4><Layers size={14} /> Position Limits</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableMaxPositions}
                onChange={(e) => actions.setEnableMaxPositions(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Limit Open Positions
            </label>
          </div>
          {enableMaxPositions && (
            <div className="advanced-field">
              <label>Max Positions</label>
              <input
                type="number"
                value={maxOpenPositions}
                onChange={(e) => actions.setMaxOpenPositions(e.target.value)}
                min="1"
                max="50"
              />
            </div>
          )}
        </div>
        {enableMaxPositions && (
          <div className="info-hint">
            <Info size={12} />
            <span>New positions blocked when {maxOpenPositions} positions are open</span>
          </div>
        )}
      </div>

      {/* Portfolio Rebalancing */}
      <div className="advanced-subsection">
        <h4><PieChart size={14} /> Portfolio Rebalancing</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableRebalancing}
                onChange={(e) => actions.setEnableRebalancing(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Rebalancing
            </label>
          </div>
          {enableRebalancing && (
            <>
              <div className="advanced-field">
                <label>Frequency</label>
                <select
                  value={rebalanceFrequency}
                  onChange={(e) => actions.setRebalanceFrequency(e.target.value)}
                >
                  {REBALANCE_FREQUENCIES.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className="advanced-field">
                <label>Threshold %</label>
                <input
                  type="number"
                  value={rebalanceThreshold}
                  onChange={(e) => actions.setRebalanceThreshold(e.target.value)}
                  min="1"
                  max="20"
                  step="1"
                />
              </div>
            </>
          )}
        </div>
        {enableRebalancing && (
          <div className="info-hint">
            <Info size={12} />
            <span>Rebalance when allocation deviates by {rebalanceThreshold}% from target</span>
          </div>
        )}
      </div>

      {/* Benchmark Comparison */}
      <div className="advanced-subsection">
        <h4><BarChart2 size={14} /> Benchmark Comparison</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableBenchmark}
                onChange={(e) => actions.setEnableBenchmark(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Compare to Benchmark
            </label>
          </div>
          {enableBenchmark && (
            <div className="advanced-field">
              <label>Benchmark</label>
              <select
                value={benchmark}
                onChange={(e) => actions.setBenchmark(e.target.value)}
              >
                {Object.values(BENCHMARKS)
                  .filter(b => b.assetType === (assetClass === 'stocks' ? 'stock' : assetClass))
                  .map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Walk-Forward Validation */}
      <div className="advanced-subsection">
        <h4><GitBranch size={14} /> Walk-Forward Validation</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableWalkForward}
                onChange={(e) => actions.setEnableWalkForward(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Validation
            </label>
          </div>
          {enableWalkForward && (
            <div className="advanced-field">
              <label>In-Sample Ratio</label>
              <input
                type="range"
                min="0.5"
                max="0.8"
                step="0.05"
                value={inSampleRatio}
                onChange={(e) => actions.setInSampleRatio(parseFloat(e.target.value))}
              />
              <span className="range-value">{Math.round(inSampleRatio * 100)}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Monte Carlo Simulation */}
      <div className="advanced-subsection">
        <h4><Shuffle size={14} /> Monte Carlo Simulation</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableMonteCarlo}
                onChange={(e) => actions.setEnableMonteCarlo(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Monte Carlo
            </label>
          </div>
          {enableMonteCarlo && (
            <div className="advanced-field">
              <label>Simulations</label>
              <input
                type="number"
                value={monteCarloSimulations}
                onChange={(e) => actions.setMonteCarloSimulations(e.target.value)}
                placeholder="1000"
                step="100"
                min="100"
                max="10000"
              />
            </div>
          )}
        </div>
        {enableMonteCarlo && (
          <div className="info-hint">
            <Info size={12} />
            <span>Requires at least 2 trades for permutation analysis. Use a longer date range if your strategy generates few signals.</span>
          </div>
        )}
      </div>

      {/* Parameter Optimization */}
      <div className="advanced-subsection">
        <h4><Sliders size={14} /> Parameter Optimization</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableOptimization}
                onChange={(e) => actions.setEnableOptimization(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Optimization
            </label>
          </div>
          {enableOptimization && (
            <div className="advanced-field">
              <label>Objective</label>
              <select
                value={optimizationObjective}
                onChange={(e) => actions.setOptimizationObjective(e.target.value)}
              >
                <option value={OPTIMIZATION_OBJECTIVES.SHARPE_RATIO}>Sharpe Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.TOTAL_RETURN}>Total Return</option>
                <option value={OPTIMIZATION_OBJECTIVES.CALMAR_RATIO}>Calmar Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.SORTINO_RATIO}>Sortino Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.PROFIT_FACTOR}>Profit Factor</option>
              </select>
            </div>
          )}
        </div>
        {enableOptimization && STRATEGY_PARAMETERS[strategy] && (
          <div className="param-ranges">
            <p className="param-hint">Parameters will be optimized using grid search</p>
            {Object.entries(STRATEGY_PARAMETERS[strategy]?.params || {}).map(([key, config]) => (
              <div key={key} className="param-range-row">
                <span className="param-name">{config.label}</span>
                <span className="param-values">{config.min} - {config.max} (step: {config.step})</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Strategy Comparison */}
      <div className="advanced-subsection">
        <h4><Layers size={14} /> Strategy Comparison</h4>
        <div className="advanced-row">
          <div className="toggle-row">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={enableComparison}
                onChange={(e) => actions.setEnableComparison(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Compare Strategies
            </label>
          </div>
        </div>
        {enableComparison && (
          <div className="comparison-strategy-selection">
            <p className="param-hint">Select 2-3 strategies to compare side-by-side</p>
            <div className="strategy-checkboxes">
              {STRATEGIES.map(s => (
                <label key={s.id} className="strategy-checkbox">
                  <input
                    type="checkbox"
                    checked={comparisonStrategies.includes(s.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        if (comparisonStrategies.length < 3) {
                          actions.setComparisonStrategies([...comparisonStrategies, s.id])
                        }
                      } else {
                        actions.setComparisonStrategies(
                          comparisonStrategies.filter(id => id !== s.id)
                        )
                      }
                    }}
                    disabled={!comparisonStrategies.includes(s.id) && comparisonStrategies.length >= 3}
                  />
                  <span>{s.name}</span>
                </label>
              ))}
            </div>
            {comparisonStrategies.length < 2 && (
              <div className="sizing-warning">
                <AlertTriangle size={12} />
                <span>Select at least 2 strategies to compare</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * StrategySection - Strategy selection with parameter editor
 */
function StrategySection({
  strategy,
  setStrategy,
  showStrategyBuilder,
  setShowStrategyBuilder,
  customStrategies,
  selectedStrategy
}) {
  const [showParamEditor, setShowParamEditor] = useState(false)
  const [editParams, setEditParams] = useState({})

  // Load parameters when strategy changes or editor opens
  const openParamEditor = () => {
    setEditParams(getStrategyParameters(strategy))
    setShowParamEditor(true)
  }

  const handleParamChange = (key, value) => {
    setEditParams(prev => ({
      ...prev,
      [key]: parseFloat(value)
    }))
  }

  const handleSaveParams = () => {
    saveStrategyParameters(strategy, editParams)
    setShowParamEditor(false)
  }

  const handleResetParams = () => {
    resetStrategyParameters(strategy)
    setEditParams(getStrategyParameters(strategy))
  }

  const strategyConfig = STRATEGIES.find(s => s.id === strategy)
  const hasParams = strategyConfig?.parameters && Object.keys(strategyConfig.parameters).length > 0

  return (
    <Card className="config-section">
      <div className="config-section-header">
        <h3>Strategy</h3>
        <div className="strategy-actions">
          {hasParams && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={openParamEditor}
              title="Edit strategy parameters"
            >
              <Edit2 size={14} />
              Parameters
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowStrategyBuilder(!showStrategyBuilder)}
          >
            <Plus size={14} />
            Build Custom
          </button>
        </div>
      </div>
      <div className="strategy-select-wrapper">
        <select
          className="strategy-select"
          value={strategy}
          onChange={(e) => setStrategy(e.target.value)}
        >
          <optgroup label="Built-in Strategies">
            {STRATEGIES.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </optgroup>
          {customStrategies.length > 0 && (
            <optgroup label="Custom Strategies">
              {customStrategies.map(cs => (
                <option key={`custom_${cs.id}`} value={`custom_${cs.id}`}>
                  {cs.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <ChevronDown size={16} className="select-arrow" />
      </div>
      {selectedStrategy && (
        <div className="strategy-info">
          <p className="strategy-description">{selectedStrategy.description}</p>
          <span className={`risk-badge risk-${selectedStrategy.risk}`}>
            {selectedStrategy.risk} risk
          </span>
        </div>
      )}

      {/* Parameter Editor Modal */}
      {showParamEditor && strategyConfig?.parameters && (
        <div className="param-editor-overlay" onClick={() => setShowParamEditor(false)}>
          <div className="param-editor-modal" onClick={e => e.stopPropagation()}>
            <div className="param-editor-header">
              <h4>
                <Sliders size={16} />
                {strategyConfig.name} Parameters
              </h4>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowParamEditor(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="param-editor-body">
              {Object.entries(strategyConfig.parameters).map(([key, config]) => (
                <div key={key} className="param-field">
                  <label>{config.label}</label>
                  <div className="param-input-row">
                    <input
                      type="range"
                      min={config.min}
                      max={config.max}
                      step={config.step}
                      value={editParams[key] ?? config.default}
                      onChange={(e) => handleParamChange(key, e.target.value)}
                    />
                    <input
                      type="number"
                      min={config.min}
                      max={config.max}
                      step={config.step}
                      value={editParams[key] ?? config.default}
                      onChange={(e) => handleParamChange(key, e.target.value)}
                      className="param-number-input"
                    />
                  </div>
                  <span className="param-range-hint">
                    Range: {config.min} - {config.max}
                  </span>
                </div>
              ))}
            </div>
            <div className="param-editor-footer">
              <button
                className="btn btn-ghost btn-sm"
                onClick={handleResetParams}
              >
                <RotateCcw size={14} />
                Reset to Defaults
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSaveParams}
              >
                Save Parameters
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
