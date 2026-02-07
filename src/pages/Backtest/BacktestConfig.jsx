/**
 * BacktestConfig Component
 *
 * Configuration panel for backtest settings including asset selection,
 * strategy, date range, capital, and advanced settings.
 * AdvancedSettings and StrategySection are extracted to ./components/.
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
  AlertTriangle,
  Plus,
  X,
  Search,
} from 'lucide-react'
import Card from '../../components/common/Card'
import DraggableWidgetGrid from '../../components/common/DraggableWidgetGrid'
import { StrategyBuilder } from '../../components/StrategyBuilder'
import { useState, useMemo, useCallback } from 'react'
import { searchStocks, searchCrypto } from '../../services/marketLookup'
import { withTimeout } from '../../utils/apiHelpers'
import {
  DATE_PRESETS,
  getSymbolsByAssetClass,
  getFilterOptions,
  filterSymbols,
  getAllStrategies,
} from './constants'
import { AdvancedSettings } from './components/AdvancedSettings'
import { StrategySection } from './components/StrategySection'

/**
 * BacktestConfig - Configuration panel for backtest settings
 */
export default function BacktestConfig({
  state,
  actions,
  customStrategies,
  onSaveStrategy,
  isRunning,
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
  } = state

  // Symbol search state
  const [symbolSearch, setSymbolSearch] = useState('')

  // Custom ticker state
  const [customTicker, setCustomTicker] = useState('')
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState(null)
  const [validationSuccess, setValidationSuccess] = useState(null)
  const [customSymbols, setCustomSymbols] = useState([]) // Track custom-added symbols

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
    return symbols.filter(
      s =>
        s.symbol.toLowerCase().includes(query) ||
        (s.displaySymbol && s.displaySymbol.toLowerCase().includes(query)) ||
        (s.name && s.name.toLowerCase().includes(query)) ||
        (s.industry && s.industry.toLowerCase().includes(query))
    )
  }, [symbols, symbolSearch])

  // Client-side date validation
  const dateValidation = useMemo(() => {
    if (!startDate || !endDate) return { valid: true, message: null }
    const start = new Date(startDate)
    const end = new Date(endDate)
    if (start >= end) {
      return { valid: false, message: 'End date must be after start date' }
    }
    const daysDiff = Math.floor((end - start) / (1000 * 60 * 60 * 24))
    if (daysDiff < 20) {
      return {
        valid: false,
        message: `Minimum 20 trading days required (currently ${daysDiff} days)`,
      }
    }
    return { valid: true, message: null }
  }, [startDate, endDate])

  // Capital boundary warnings (not errors, just helpful hints)
  const capitalWarning = useMemo(() => {
    const cap = parseFloat(capital)
    if (isNaN(cap) || cap < 100) return null // Already shows error
    if (cap > 10_000_000)
      return 'Capital over $10M may not reflect realistic retail trading conditions'
    if (cap < 1000) return 'Low capital may impact position sizing accuracy'
    return null
  }, [capital])

  const toggleSymbol = useCallback(
    symbol => {
      if (selectedSymbols.includes(symbol)) {
        actions.setSelectedSymbols(selectedSymbols.filter(s => s !== symbol))
      } else {
        actions.setSelectedSymbols([...selectedSymbols, symbol])
      }
    },
    [selectedSymbols, actions]
  )

  // Handle adding custom ticker
  const handleAddCustomTicker = useCallback(async () => {
    const ticker = customTicker.trim()
    if (!ticker) return

    setIsValidating(true)
    setValidationError(null)
    setValidationSuccess(null)

    try {
      const searchFn = assetClass === 'stocks' ? searchStocks : searchCrypto
      const results = await withTimeout(searchFn(ticker), 5000).catch(err => {
        if (err.message === 'Request timed out') {
          throw new Error('Symbol lookup timed out. Please try again.')
        }
        throw err
      })

      // Find exact or close match
      const normalizedTicker = ticker.toUpperCase()
      const match = results.find(r => {
        if (assetClass === 'crypto') {
          return (
            r.symbol?.toUpperCase() === normalizedTicker ||
            r.id?.toLowerCase() === ticker.toLowerCase()
          )
        }
        return r.symbol?.toUpperCase() === normalizedTicker
      })

      if (match) {
        const symbolToAdd = assetClass === 'crypto' ? match.id : match.symbol
        if (!selectedSymbols.includes(symbolToAdd)) {
          actions.setSelectedSymbols([...selectedSymbols, symbolToAdd])
          // Track as custom symbol for display
          const customInfo = {
            symbol: symbolToAdd,
            name: match.name || symbolToAdd,
            displaySymbol: match.symbol || symbolToAdd,
            isCustom: true,
          }
          setCustomSymbols(prev => [...prev, customInfo])
          // Show success message
          setValidationSuccess(`${match.name || symbolToAdd} added to backtest`)
          // Auto-clear success message after 3 seconds
          setTimeout(() => setValidationSuccess(null), 3000)
        } else {
          setValidationError(`${symbolToAdd} is already in your selection.`)
        }
        setCustomTicker('')
      } else {
        setValidationError(`Symbol "${ticker}" not found. Check the ticker and try again.`)
      }
    } catch (err) {
      console.error('Symbol validation error:', err)
      setValidationError('Failed to validate symbol. Please try again.')
    } finally {
      setIsValidating(false)
    }
  }, [customTicker, assetClass, selectedSymbols, actions])

  const handleDatePreset = useCallback(
    preset => {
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
    },
    [actions]
  )

  // Build draggable config widgets
  const configWidgets = useMemo(
    () => [
      {
        id: 'asset-class',
        label: 'Asset Class',
        content: (
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Asset Class</h3>
            </div>
            <div className="asset-toggle" role="radiogroup" aria-label="Asset Class">
              <button
                className={`asset-btn ${assetClass === 'stocks' ? 'active' : ''}`}
                role="radio"
                aria-checked={assetClass === 'stocks'}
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
                role="radio"
                aria-checked={assetClass === 'crypto'}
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
        ),
      },
      {
        id: 'symbols',
        label: 'Symbols',
        content: (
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
                onChange={e => setSymbolSearch(e.target.value)}
                aria-label="Search symbols"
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
                onChange={e => actions.setSectorFilter(e.target.value)}
                className="sector-select"
              >
                <option value="all">
                  All {assetClass === 'stocks' ? 'Sectors' : 'Categories'}
                </option>
                {filterOptions.map(option => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="symbol-grid">
              {displayedSymbols.length === 0 && symbolSearch ? (
                <div className="no-symbols-found">
                  <span>No symbols match &ldquo;{symbolSearch}&rdquo;</span>
                </div>
              ) : (
                displayedSymbols.map(s => (
                  <button
                    key={s.symbol}
                    className={`symbol-chip ${selectedSymbols.includes(s.symbol) ? 'selected' : ''}`}
                    role="checkbox"
                    aria-checked={selectedSymbols.includes(s.symbol)}
                    onClick={() => toggleSymbol(s.symbol)}
                    title={assetClass === 'stocks' ? `${s.name} - ${s.industry}` : s.name}
                  >
                    {selectedSymbols.includes(s.symbol) && <Check size={12} />}
                    <span className="symbol-chip-symbol">{s.displaySymbol || s.symbol}</span>
                  </button>
                ))
              )}
              {/* Show custom symbols that aren't in the preset list */}
              {customSymbols
                .filter(cs => !symbols.find(s => s.symbol === cs.symbol))
                .map(cs => {
                  const isSelected = selectedSymbols.includes(cs.symbol)
                  return (
                    <button
                      key={cs.symbol}
                      className={`symbol-chip custom-symbol ${isSelected ? 'selected' : ''}`}
                      role="checkbox"
                      aria-checked={isSelected}
                      onClick={() => toggleSymbol(cs.symbol)}
                      title={`${cs.name} (Custom)`}
                    >
                      {isSelected && <Check size={12} />}
                      <span className="symbol-chip-symbol">{cs.displaySymbol || cs.symbol}</span>
                    </button>
                  )
                })}
            </div>

            {/* Custom Ticker Input */}
            <div className="custom-ticker-section">
              <label className="custom-ticker-label">Add Custom Symbol:</label>
              <div className="custom-ticker-input">
                <input
                  type="text"
                  placeholder={
                    assetClass === 'stocks'
                      ? 'Enter ticker (e.g., PLTR)'
                      : 'Enter coin ID (e.g., polkadot)'
                  }
                  value={customTicker}
                  onChange={e => {
                    setCustomTicker(e.target.value.toUpperCase())
                    setValidationError(null)
                  }}
                  onKeyDown={e => e.key === 'Enter' && handleAddCustomTicker()}
                  disabled={isValidating}
                />
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleAddCustomTicker}
                  disabled={isValidating || !customTicker.trim()}
                >
                  {isValidating ? <span className="loading-spinner" /> : <Plus size={14} />}
                  Add
                </button>
              </div>
              {validationError && (
                <span className="validation-error">
                  <AlertTriangle size={12} />
                  {validationError}
                </span>
              )}
              {validationSuccess && (
                <span className="validation-success">
                  <Check size={12} />
                  {validationSuccess}
                </span>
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
        ),
      },
      {
        id: 'strategy',
        label: 'Strategy',
        content: (
          <StrategySection
            strategy={strategy}
            setStrategy={actions.setStrategy}
            showStrategyBuilder={showStrategyBuilder}
            setShowStrategyBuilder={actions.setShowStrategyBuilder}
            customStrategies={customStrategies}
            selectedStrategy={selectedStrategy}
          />
        ),
      },
      {
        id: 'date-range',
        label: 'Date Range',
        content: (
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
                  aria-label={`Set date range to ${preset.label}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="date-inputs">
              <div className="date-field">
                <label>
                  Start <span className="format-hint">(YYYY-MM-DD)</span>
                </label>
                <div className={`date-input-wrapper ${!dateValidation.valid ? 'error' : ''}`}>
                  <Calendar size={14} />
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => actions.setStartDate(e.target.value)}
                    aria-invalid={!dateValidation.valid}
                    aria-describedby={!dateValidation.valid ? 'date-validation-error' : undefined}
                  />
                </div>
              </div>
              <div className="date-field">
                <label>
                  End <span className="format-hint">(YYYY-MM-DD)</span>
                </label>
                <div className={`date-input-wrapper ${!dateValidation.valid ? 'error' : ''}`}>
                  <Calendar size={14} />
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => actions.setEndDate(e.target.value)}
                    aria-invalid={!dateValidation.valid}
                    aria-describedby={!dateValidation.valid ? 'date-validation-error' : undefined}
                  />
                </div>
              </div>
            </div>
            {!dateValidation.valid && (
              <span className="validation-error" id="date-validation-error" role="alert">
                <AlertTriangle size={12} />
                {dateValidation.message}
              </span>
            )}
          </Card>
        ),
      },
      {
        id: 'capital',
        label: 'Capital & Costs',
        content: (
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Capital & Costs</h3>
            </div>
            <div className="capital-inputs">
              <div className="capital-field">
                <label>Initial Capital</label>
                <div
                  className={`capital-input-wrapper ${parseFloat(capital) < 100 || parseFloat(capital) < 0 ? 'error' : ''}`}
                >
                  <DollarSign size={14} />
                  <input
                    type="number"
                    value={capital}
                    onChange={e => {
                      const val = parseFloat(e.target.value)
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
                {capitalWarning && (
                  <span className="input-warning-message">
                    <AlertTriangle size={12} />
                    {capitalWarning}
                  </span>
                )}
              </div>
              <div className="capital-field">
                <label>
                  Commission Rate
                  <span className="label-hint">(as decimal)</span>
                </label>
                <div
                  className={`capital-input-wrapper ${parseFloat(commission) < 0 || parseFloat(commission) > 0.1 ? 'error' : ''}`}
                >
                  <Percent size={14} />
                  <input
                    type="number"
                    value={
                      typeof commission === 'number'
                        ? commission.toFixed(4).replace(/\.?0+$/, '')
                        : commission
                    }
                    onChange={e => {
                      const val = parseFloat(e.target.value)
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
        ),
      },
    ],
    [
      assetClass,
      selectedSymbols,
      symbolSearch,
      displayedSymbols,
      customSymbols,
      symbols,
      sectorFilter,
      filterOptions,
      customTicker,
      isValidating,
      validationError,
      validationSuccess,
      strategy,
      showStrategyBuilder,
      customStrategies,
      selectedStrategy,
      startDate,
      endDate,
      dateValidation,
      capital,
      commission,
      capitalWarning,
      actions,
      handleAddCustomTicker,
      handleDatePreset,
      toggleSymbol,
    ]
  )

  return (
    <div className="backtest-config">
      <DraggableWidgetGrid
        widgets={configWidgets}
        storageKey="northstar-config-widget-order"
        layout="wrap"
      />

      {/* Strategy Builder Modal - outside grid since it's a full-screen overlay */}
      {showStrategyBuilder && (
        <div
          className="strategy-builder-modal-overlay"
          onClick={() => actions.setShowStrategyBuilder(false)}
        >
          <div className="strategy-builder-modal-content" onClick={e => e.stopPropagation()}>
            <StrategyBuilder
              initialDefinition={state.currentStrategyDefinition}
              onSave={onSaveStrategy}
              onClose={() => actions.setShowStrategyBuilder(false)}
            />
          </div>
        </div>
      )}

      {/* Advanced Settings - always full width, always last, outside the drag grid */}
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

        <div className={`advanced-settings-wrapper ${showAdvanced ? 'expanded' : ''}`}>
          <AdvancedSettings state={state} actions={actions} />
        </div>
      </Card>
    </div>
  )
}
