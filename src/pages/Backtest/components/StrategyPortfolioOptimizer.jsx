import { useState, useMemo, useCallback } from 'react'
import {
  ChevronUp,
  ChevronDown,
  Sliders,
  PieChart,
  TrendingUp,
  Shield,
  Zap,
  BarChart2,
  Info,
  RefreshCw,
} from 'lucide-react'
import {
  OPTIMIZATION_METHODS,
  optimizeStrategyWeights,
  combineStrategyEquityCurves,
  getStrategyCorrelationMatrix,
  calculateDiversificationBenefit,
} from '../../../services/backtest/comparison'
import './StrategyPortfolioOptimizer.css'

/**
 * Strategy Portfolio Optimizer
 *
 * Allows users to select multiple strategies and find optimal weight allocations
 * for combining them into a diversified portfolio.
 */
export function StrategyPortfolioOptimizer({ comparisonResults, initialCapital = 10000 }) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [selectedStrategies, setSelectedStrategies] = useState([])
  const [optimizationMethod, setOptimizationMethod] = useState(OPTIMIZATION_METHODS.EQUAL_WEIGHT)
  const [customWeights, setCustomWeights] = useState({})
  const [optimizationResult, setOptimizationResult] = useState(null)

  // Filter valid strategies
  // Note: comparisonResults has equityWithDates directly on the object, not nested under results
  const validStrategies = useMemo(() => {
    if (!comparisonResults || !Array.isArray(comparisonResults)) return []
    return comparisonResults.filter(r => r.equityWithDates && r.equityWithDates.length > 0)
  }, [comparisonResults])

  // Calculate correlation matrix for selected strategies
  const correlationMatrix = useMemo(() => {
    if (selectedStrategies.length < 2) return null
    const selected = validStrategies.filter(s => selectedStrategies.includes(s.strategyId))
    return getStrategyCorrelationMatrix(selected)
  }, [validStrategies, selectedStrategies])

  // Toggle strategy selection
  const toggleStrategy = useCallback(strategyId => {
    setSelectedStrategies(prev => {
      if (prev.includes(strategyId)) {
        return prev.filter(id => id !== strategyId)
      }
      return [...prev, strategyId]
    })
    // Clear previous results when selection changes
    setOptimizationResult(null)
  }, [])

  // Run optimization
  const runOptimization = useCallback(() => {
    if (selectedStrategies.length < 2) return

    const selected = validStrategies.filter(s => selectedStrategies.includes(s.strategyId))

    // Get optimized weights
    const result = optimizeStrategyWeights(selected, {
      method: optimizationMethod,
      riskFreeRate: 0.04,
    })

    if (result.error) {
      setOptimizationResult({ error: result.error })
      return
    }

    // Combine equity curves
    const combined = combineStrategyEquityCurves(selected, result.weights, initialCapital)

    // Calculate diversification benefit
    const diversification = calculateDiversificationBenefit(selected, combined)

    setOptimizationResult({
      ...result,
      combined,
      diversification,
    })
  }, [selectedStrategies, validStrategies, optimizationMethod, initialCapital])

  // Handle custom weight change
  const handleWeightChange = useCallback((strategyId, value) => {
    const numValue = parseFloat(value) || 0
    setCustomWeights(prev => ({
      ...prev,
      [strategyId]: Math.max(0, Math.min(100, numValue)),
    }))
  }, [])

  // Apply custom weights
  const applyCustomWeights = useCallback(() => {
    if (selectedStrategies.length < 2) return

    // Normalize weights to sum to 1
    const total = selectedStrategies.reduce((sum, id) => sum + (customWeights[id] || 0), 0)
    if (total === 0) return

    const normalizedWeights = {}
    for (const id of selectedStrategies) {
      normalizedWeights[id] = (customWeights[id] || 0) / total
    }

    const selected = validStrategies.filter(s => selectedStrategies.includes(s.strategyId))
    const combined = combineStrategyEquityCurves(selected, normalizedWeights, initialCapital)
    const diversification = calculateDiversificationBenefit(selected, combined)

    setOptimizationResult({
      weights: normalizedWeights,
      method: 'custom',
      combined,
      diversification,
      strategies: selected.map(s => ({
        strategyId: s.strategyId,
        strategyName: s.strategyName,
        weight: normalizedWeights[s.strategyId] || 0,
      })),
    })
  }, [selectedStrategies, customWeights, validStrategies, initialCapital])

  // Get method display name
  const getMethodName = method => {
    const names = {
      [OPTIMIZATION_METHODS.EQUAL_WEIGHT]: 'Equal Weight',
      [OPTIMIZATION_METHODS.MAX_SHARPE]: 'Max Sharpe Ratio',
      [OPTIMIZATION_METHODS.MIN_VARIANCE]: 'Min Variance',
      [OPTIMIZATION_METHODS.RISK_PARITY]: 'Risk Parity',
      [OPTIMIZATION_METHODS.MAX_RETURN]: 'Max Return',
      custom: 'Custom Weights',
    }
    return names[method] || method
  }

  if (validStrategies.length < 2) {
    return null
  }

  return (
    <div className="portfolio-optimizer">
      <button className="optimizer-header" onClick={() => setIsExpanded(!isExpanded)}>
        <PieChart size={18} className="header-icon" />
        <h3>Portfolio Optimizer</h3>
        <span className="header-subtitle">Combine strategies with optimal weights</span>
        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {isExpanded && (
        <div className="optimizer-content">
          {/* Strategy Selection */}
          <div className="optimizer-section">
            <h4>
              <Sliders size={14} />
              Select Strategies to Combine
            </h4>
            <p className="section-hint">
              Select 2 or more strategies to optimize their portfolio weights
            </p>
            <div className="strategy-selection">
              {validStrategies.map(strat => {
                const isSelected = selectedStrategies.includes(strat.strategyId)
                const metrics = strat.results?.metrics || strat.metrics || {}
                return (
                  <button
                    key={strat.strategyId}
                    className={`strategy-select-btn ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleStrategy(strat.strategyId)}
                  >
                    <div className="strategy-select-info">
                      <span className="strategy-name">{strat.strategyName}</span>
                      <div className="strategy-quick-stats">
                        <span className={metrics.totalReturn >= 0 ? 'positive' : 'negative'}>
                          {metrics.totalReturn >= 0 ? '+' : ''}
                          {metrics.totalReturn?.toFixed(1)}%
                        </span>
                        <span className="separator">|</span>
                        <span>Sharpe: {metrics.sharpeRatio?.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className={`checkbox ${isSelected ? 'checked' : ''}`}>
                      {isSelected && '✓'}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Correlation Matrix */}
          {correlationMatrix && selectedStrategies.length >= 2 && (
            <div className="optimizer-section">
              <h4>
                <BarChart2 size={14} />
                Correlation Matrix
              </h4>
              <div className="correlation-matrix">
                <table>
                  <thead>
                    <tr>
                      <th></th>
                      {selectedStrategies.map(id => (
                        <th key={id}>
                          {validStrategies.find(s => s.strategyId === id)?.strategyName.slice(0, 8)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStrategies.map(id1 => (
                      <tr key={id1}>
                        <td className="row-header">
                          {validStrategies
                            .find(s => s.strategyId === id1)
                            ?.strategyName.slice(0, 8)}
                        </td>
                        {selectedStrategies.map(id2 => {
                          const corr = correlationMatrix[id1]?.[id2] || 0
                          const absCorr = Math.abs(corr)
                          let colorClass = 'low'
                          if (absCorr > 0.7) colorClass = 'high'
                          else if (absCorr > 0.4) colorClass = 'medium'
                          return (
                            <td key={id2} className={`corr-cell ${colorClass}`}>
                              {corr.toFixed(2)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="correlation-hint">
                  <Info size={12} />
                  Lower correlation = better diversification
                </p>
              </div>
            </div>
          )}

          {/* Optimization Methods */}
          {selectedStrategies.length >= 2 && (
            <div className="optimizer-section">
              <h4>
                <Zap size={14} />
                Optimization Method
              </h4>
              <div className="method-options">
                {Object.values(OPTIMIZATION_METHODS).map(method => (
                  <button
                    key={method}
                    className={`method-btn ${optimizationMethod === method ? 'active' : ''}`}
                    onClick={() => setOptimizationMethod(method)}
                  >
                    {method === OPTIMIZATION_METHODS.EQUAL_WEIGHT && <BarChart2 size={14} />}
                    {method === OPTIMIZATION_METHODS.MAX_SHARPE && <TrendingUp size={14} />}
                    {method === OPTIMIZATION_METHODS.MIN_VARIANCE && <Shield size={14} />}
                    {method === OPTIMIZATION_METHODS.RISK_PARITY && <PieChart size={14} />}
                    {method === OPTIMIZATION_METHODS.MAX_RETURN && <Zap size={14} />}
                    {getMethodName(method)}
                  </button>
                ))}
              </div>

              <button
                className="btn-optimize"
                onClick={runOptimization}
                disabled={selectedStrategies.length < 2}
              >
                <RefreshCw size={14} />
                Optimize Weights
              </button>
            </div>
          )}

          {/* Custom Weights */}
          {selectedStrategies.length >= 2 && (
            <div className="optimizer-section custom-weights-section">
              <h4>
                <Sliders size={14} />
                Custom Weights (%)
              </h4>
              <div className="custom-weights-inputs">
                {selectedStrategies.map(id => {
                  const strat = validStrategies.find(s => s.strategyId === id)
                  return (
                    <div key={id} className="weight-input-row">
                      <label>{strat?.strategyName}</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={customWeights[id] || ''}
                        onChange={e => handleWeightChange(id, e.target.value)}
                        placeholder="0"
                      />
                      <span>%</span>
                    </div>
                  )
                })}
              </div>
              <button className="btn-apply-custom" onClick={applyCustomWeights}>
                Apply Custom Weights
              </button>
            </div>
          )}

          {/* Optimization Results */}
          {optimizationResult && !optimizationResult.error && (
            <div className="optimizer-section results-section">
              <h4>
                <PieChart size={14} />
                Optimized Portfolio
                <span className="method-badge">{getMethodName(optimizationResult.method)}</span>
              </h4>

              {/* Weight Allocation */}
              <div className="weight-allocation">
                <h5>Weight Allocation</h5>
                <div className="weight-bars">
                  {optimizationResult.strategies?.map(strat => (
                    <div key={strat.strategyId} className="weight-bar-row">
                      <span className="weight-label">{strat.strategyName}</span>
                      <div className="weight-bar-container">
                        <div
                          className="weight-bar-fill"
                          style={{ width: `${(strat.weight || 0) * 100}%` }}
                        />
                      </div>
                      <span className="weight-value">
                        {((strat.weight || 0) * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Portfolio Metrics */}
              <div className="portfolio-metrics">
                <h5>Combined Portfolio Metrics</h5>
                <div className="metrics-grid">
                  <div className="metric-item">
                    <span className="metric-label">Expected Return</span>
                    <span
                      className={`metric-value ${optimizationResult.combined?.metrics?.totalReturn >= 0 ? 'positive' : 'negative'}`}
                    >
                      {optimizationResult.combined?.metrics?.totalReturn >= 0 ? '+' : ''}
                      {optimizationResult.combined?.metrics?.totalReturn?.toFixed(2)}%
                    </span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-label">Max Drawdown</span>
                    <span className="metric-value negative">
                      {optimizationResult.combined?.metrics?.maxDrawdown?.toFixed(2)}%
                    </span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-label">Sharpe Ratio</span>
                    <span
                      className={`metric-value ${optimizationResult.combined?.metrics?.sharpeRatio >= 1 ? 'positive' : ''}`}
                    >
                      {optimizationResult.combined?.metrics?.sharpeRatio?.toFixed(2)}
                    </span>
                  </div>
                  <div className="metric-item">
                    <span className="metric-label">Volatility</span>
                    <span className="metric-value">
                      {optimizationResult.combined?.metrics?.volatility?.toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Diversification Benefit */}
              {optimizationResult.diversification && (
                <div className="diversification-section">
                  <h5>
                    Diversification Benefit
                    {optimizationResult.diversification.diversificationBenefit > 0 && (
                      <span className="benefit-badge positive">
                        {optimizationResult.diversification.diversificationBenefit.toFixed(1)}%
                        reduction
                      </span>
                    )}
                  </h5>
                  <div className="diversification-comparison">
                    <div className="comparison-row">
                      <span>Expected Drawdown (weighted avg):</span>
                      <span>
                        {optimizationResult.diversification.expectedDrawdown?.toFixed(2)}%
                      </span>
                    </div>
                    <div className="comparison-row">
                      <span>Actual Combined Drawdown:</span>
                      <span className="positive">
                        {optimizationResult.diversification.actualDrawdown?.toFixed(2)}%
                      </span>
                    </div>
                    <div className="comparison-row">
                      <span>Expected Volatility (weighted avg):</span>
                      <span>
                        {optimizationResult.diversification.expectedVolatility?.toFixed(2)}%
                      </span>
                    </div>
                    <div className="comparison-row">
                      <span>Actual Combined Volatility:</span>
                      <span className="positive">
                        {optimizationResult.diversification.actualVolatility?.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <p className="diversification-message">
                    {optimizationResult.diversification.message}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Error Display */}
          {optimizationResult?.error && (
            <div className="optimizer-error">{optimizationResult.error}</div>
          )}
        </div>
      )}
    </div>
  )
}

export default StrategyPortfolioOptimizer
