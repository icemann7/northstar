import { useState, useMemo } from 'react'
import {
  History,
  ChevronDown,
  ChevronUp,
  Trash2,
  RefreshCw,
  Award,
  TrendingUp,
  TrendingDown,
  GitCompare,
  X,
  Check,
  Calendar,
  Target,
  AlertTriangle,
} from 'lucide-react'
import { useBacktestHistory } from '../../../hooks/useBacktestHistory'
import './BacktestHistoryPanel.css'

/**
 * Backtest History Panel
 *
 * Displays saved backtest runs with key metrics and allows users to:
 * - View past backtest results
 * - Compare two runs side-by-side
 * - Load previous configurations
 * - Delete individual or all runs
 */
export function BacktestHistoryPanel({ onLoadConfig }) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [compareMode, setCompareMode] = useState(false)
  const [selectedRuns, setSelectedRuns] = useState([])
  const [showComparison, setShowComparison] = useState(false)

  const { history, count, isEmpty, maxHistory, removeRun, clearHistory, getBestRun, compareRuns } =
    useBacktestHistory()

  // Get the best run by Sharpe ratio
  const bestRun = useMemo(() => getBestRun('sharpeRatio'), [getBestRun])

  // Handle run selection for comparison
  const toggleRunSelection = runId => {
    if (selectedRuns.includes(runId)) {
      setSelectedRuns(selectedRuns.filter(id => id !== runId))
    } else if (selectedRuns.length < 2) {
      setSelectedRuns([...selectedRuns, runId])
    }
  }

  // Start comparison
  const handleCompare = () => {
    if (selectedRuns.length === 2) {
      setShowComparison(true)
    }
  }

  // Cancel comparison mode
  const cancelCompare = () => {
    setCompareMode(false)
    setSelectedRuns([])
    setShowComparison(false)
  }

  // Format date relative to now
  const formatRelativeTime = isoString => {
    const date = new Date(isoString)
    const now = new Date()
    const diffMs = now - date
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString()
  }

  // Format percentage with color class
  const getReturnClass = value => {
    if (value > 0) return 'positive'
    if (value < 0) return 'negative'
    return 'neutral'
  }

  // Get comparison data when in comparison view
  const comparisonData = useMemo(() => {
    if (selectedRuns.length === 2) {
      return compareRuns(selectedRuns[0], selectedRuns[1])
    }
    return null
  }, [selectedRuns, compareRuns])

  // Handle loading a config
  const handleLoadConfig = run => {
    if (onLoadConfig) {
      onLoadConfig({
        strategy: run.strategy,
        selectedSymbols: run.symbols,
        startDate: run.startDate,
        endDate: run.endDate,
        capital: run.initialCapital,
        enableMonteCarlo: run.enabledFeatures?.monteCarlo,
        enableWalkForward: run.enabledFeatures?.walkForward,
        enableOptimization: run.enabledFeatures?.optimization,
        enableBenchmark: run.enabledFeatures?.benchmark,
        enableStopLoss: run.enabledFeatures?.stopLoss,
        enableTakeProfit: run.enabledFeatures?.takeProfit,
      })
    }
  }

  if (isEmpty) {
    return (
      <div className="backtest-history-panel empty">
        <div className="panel-header">
          <History size={18} />
          <h3>Backtest History</h3>
        </div>
        <div className="empty-state">
          <History size={32} />
          <p>No backtest history yet</p>
          <span>Run a backtest to start tracking your results</span>
        </div>
      </div>
    )
  }

  return (
    <div className="backtest-history-panel">
      <button className="panel-header" onClick={() => setIsExpanded(!isExpanded)}>
        <History size={18} />
        <h3>Backtest History</h3>
        <span className="history-count">
          {count}/{maxHistory}
        </span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="panel-content">
          {/* Action Bar */}
          <div className="history-actions">
            {compareMode ? (
              <>
                <span className="compare-hint">
                  Select 2 runs to compare ({selectedRuns.length}/2)
                </span>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={handleCompare}
                  disabled={selectedRuns.length !== 2}
                >
                  <GitCompare size={14} />
                  Compare
                </button>
                <button className="btn btn-sm btn-ghost" onClick={cancelCompare}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => setCompareMode(true)}
                  disabled={count < 2}
                  title="Compare two runs"
                >
                  <GitCompare size={14} />
                  Compare
                </button>
                <button
                  className="btn btn-sm btn-ghost btn-danger"
                  onClick={clearHistory}
                  title="Clear all history"
                >
                  <Trash2 size={14} />
                  Clear All
                </button>
              </>
            )}
          </div>

          {/* Comparison View */}
          {showComparison && comparisonData && (
            <ComparisonView
              data={comparisonData}
              onClose={() => {
                setShowComparison(false)
                cancelCompare()
              }}
            />
          )}

          {/* History List */}
          {!showComparison && (
            <div className="history-list">
              {history.map(run => {
                const isBest = bestRun?.id === run.id
                const isSelected = selectedRuns.includes(run.id)

                return (
                  <div
                    key={run.id}
                    className={`history-item ${isBest ? 'best' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => compareMode && toggleRunSelection(run.id)}
                  >
                    {compareMode && (
                      <div className="select-checkbox">
                        {isSelected ? <Check size={14} /> : <div className="checkbox-empty" />}
                      </div>
                    )}

                    <div className="run-header">
                      <div className="run-title">
                        <span className="strategy-name">{run.strategyName || run.strategy}</span>
                        {isBest && (
                          <span className="best-badge">
                            <Award size={12} />
                            Best
                          </span>
                        )}
                      </div>
                      <span className="run-time">{formatRelativeTime(run.timestamp)}</span>
                    </div>

                    <div className="run-symbols">
                      <Target size={12} />
                      <span>{run.symbols?.join(', ') || 'N/A'}</span>
                    </div>

                    <div className="run-dates">
                      <Calendar size={12} />
                      <span>
                        {run.startDate?.slice(0, 10)} - {run.endDate?.slice(0, 10)}
                      </span>
                    </div>

                    <div className="run-metrics">
                      <div className={`metric ${getReturnClass(run.totalReturn)}`}>
                        {run.totalReturn > 0 ? (
                          <TrendingUp size={12} />
                        ) : (
                          <TrendingDown size={12} />
                        )}
                        <span className="metric-value">
                          {run.totalReturn >= 0 ? '+' : ''}
                          {run.totalReturn?.toFixed(1)}%
                        </span>
                        <span className="metric-label">Return</span>
                      </div>
                      <div className="metric">
                        <span className="metric-value">{run.sharpeRatio?.toFixed(2)}</span>
                        <span className="metric-label">Sharpe</span>
                      </div>
                      <div className="metric negative">
                        <span className="metric-value">{run.maxDrawdown?.toFixed(1)}%</span>
                        <span className="metric-label">Max DD</span>
                      </div>
                      <div className="metric">
                        <span className="metric-value">{run.totalTrades}</span>
                        <span className="metric-label">Trades</span>
                      </div>
                    </div>

                    {/* Enabled Features */}
                    {run.enabledFeatures && (
                      <div className="run-features">
                        {run.enabledFeatures.monteCarlo && <span className="feature-tag">MC</span>}
                        {run.enabledFeatures.walkForward && <span className="feature-tag">WF</span>}
                        {run.enabledFeatures.optimization && (
                          <span className="feature-tag">OPT</span>
                        )}
                        {run.enabledFeatures.benchmark && <span className="feature-tag">BM</span>}
                        {run.enabledFeatures.stopLoss && <span className="feature-tag">SL</span>}
                      </div>
                    )}

                    {/* Actions */}
                    {!compareMode && (
                      <div className="run-actions">
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={e => {
                            e.stopPropagation()
                            handleLoadConfig(run)
                          }}
                          title="Load this configuration"
                        >
                          <RefreshCw size={14} />
                          Load
                        </button>
                        <button
                          className="btn btn-sm btn-ghost btn-danger"
                          onClick={e => {
                            e.stopPropagation()
                            removeRun(run.id)
                          }}
                          title="Delete this run"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Comparison View - Side-by-side comparison of two runs
 */
function ComparisonView({ data, onClose }) {
  const { run1, run2, differences, better } = data

  const metrics = [
    {
      key: 'totalReturn',
      label: 'Total Return',
      format: v => `${v >= 0 ? '+' : ''}${v?.toFixed(1)}%`,
      higherBetter: true,
    },
    { key: 'sharpeRatio', label: 'Sharpe Ratio', format: v => v?.toFixed(2), higherBetter: true },
    {
      key: 'maxDrawdown',
      label: 'Max Drawdown',
      format: v => `${v?.toFixed(1)}%`,
      higherBetter: false,
    },
    { key: 'winRate', label: 'Win Rate', format: v => `${v?.toFixed(1)}%`, higherBetter: true },
    { key: 'totalTrades', label: 'Total Trades', format: v => v, higherBetter: null },
    {
      key: 'profitFactor',
      label: 'Profit Factor',
      format: v => v?.toFixed(2) || 'N/A',
      higherBetter: true,
    },
  ]

  return (
    <div className="comparison-view">
      <div className="comparison-header">
        <h4>
          <GitCompare size={16} />
          Comparison Results
        </h4>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="comparison-runs">
        <div className="comparison-run">
          <span className="run-label">Run A</span>
          <span className="run-strategy">{run1.strategyName || run1.strategy}</span>
          <span className="run-date">{new Date(run1.timestamp).toLocaleDateString()}</span>
        </div>
        <div className="vs-badge">VS</div>
        <div className="comparison-run">
          <span className="run-label">Run B</span>
          <span className="run-strategy">{run2.strategyName || run2.strategy}</span>
          <span className="run-date">{new Date(run2.timestamp).toLocaleDateString()}</span>
        </div>
      </div>

      <div className="comparison-table">
        <div className="table-header">
          <span>Metric</span>
          <span>Run A</span>
          <span>Run B</span>
          <span>Difference</span>
          <span>Winner</span>
        </div>
        {metrics.map(({ key, label, format, higherBetter }) => {
          const diff = differences[key]
          const winnerId = better[key]
          const winner = winnerId === run1.id ? 'A' : winnerId === run2.id ? 'B' : '-'

          return (
            <div key={key} className="table-row">
              <span className="metric-name">{label}</span>
              <span className={winnerId === run1.id ? 'winner' : ''}>{format(run1[key])}</span>
              <span className={winnerId === run2.id ? 'winner' : ''}>{format(run2[key])}</span>
              <span className={diff > 0 ? 'positive' : diff < 0 ? 'negative' : ''}>
                {diff !== undefined ? (diff >= 0 ? '+' : '') + diff?.toFixed(2) : '-'}
              </span>
              <span className="winner-col">
                {higherBetter !== null &&
                  (winner === 'A' ? (
                    <span className="winner-badge a">A</span>
                  ) : winner === 'B' ? (
                    <span className="winner-badge b">B</span>
                  ) : (
                    <span className="tie-badge">Tie</span>
                  ))}
              </span>
            </div>
          )
        })}
      </div>

      {/* Summary */}
      <div className="comparison-summary">
        <AlertTriangle size={14} />
        <span>
          {Object.values(better).filter(id => id === run1.id).length >
          Object.values(better).filter(id => id === run2.id).length
            ? `Run A (${run1.strategyName || run1.strategy}) performed better overall`
            : Object.values(better).filter(id => id === run2.id).length >
                Object.values(better).filter(id => id === run1.id).length
              ? `Run B (${run2.strategyName || run2.strategy}) performed better overall`
              : 'Both runs performed similarly'}
        </span>
      </div>
    </div>
  )
}

export default BacktestHistoryPanel
