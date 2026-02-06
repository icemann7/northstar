import { useState } from 'react'
import {
  Bug,
  ChevronDown,
  ChevronUp,
  ArrowRight as _ArrowRight,
  CheckCircle,
  XCircle,
  Minus,
} from 'lucide-react'
import './SignalDebugger.css'

/**
 * Signal Debugger Component
 * Shows a chronological log of signals generated during backtest execution
 * Helps users understand why trades were/weren't triggered
 */
export function SignalDebugger({ signalLog, strategyId, strategyParams }) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [filterAction, setFilterAction] = useState('all') // 'all', 'executed', 'hold'

  if (!signalLog || signalLog.length === 0) {
    return (
      <div className="signal-debugger">
        <button className="debugger-toggle disabled" disabled>
          <Bug size={16} />
          <span>Signal Debugger</span>
          <span className="no-data">No signal data available</span>
        </button>
      </div>
    )
  }

  // Filter signals based on selected filter
  const filteredSignals = signalLog.filter(signal => {
    if (filterAction === 'all') return true
    if (filterAction === 'executed') return signal.action !== 'hold'
    if (filterAction === 'hold') return signal.action === 'hold'
    return true
  })

  // Get the last 50 signals for display
  const displaySignals = filteredSignals.slice(-50).reverse()

  // Count summary
  const executedCount = signalLog.filter(s => s.action !== 'hold').length
  const holdCount = signalLog.filter(s => s.action === 'hold').length

  const getActionIcon = action => {
    switch (action) {
      case 'buy':
      case 'cover':
        return <CheckCircle size={14} className="action-icon buy" />
      case 'sell':
      case 'short':
        return <XCircle size={14} className="action-icon sell" />
      default:
        return <Minus size={14} className="action-icon hold" />
    }
  }

  const getActionClass = action => {
    switch (action) {
      case 'buy':
      case 'cover':
        return 'action-buy'
      case 'sell':
      case 'short':
        return 'action-sell'
      default:
        return 'action-hold'
    }
  }

  const formatIndicatorValue = (value, decimals = 2) => {
    if (value === null || value === undefined) return 'N/A'
    if (typeof value === 'number') return value.toFixed(decimals)
    return value
  }

  const getIndicatorLabel = strategyId => {
    switch (strategyId) {
      case 'rsi_momentum':
      case 'rsi_aggressive':
        return 'RSI'
      case 'ma_crossover':
      case 'ma_crossover_fast':
        return 'MA Spread'
      case 'breakout':
        return 'Price vs 52W'
      case 'mean_reversion':
        return 'BB Position'
      case 'trend_following':
        return 'MACD'
      default:
        return 'Indicator'
    }
  }

  const getThresholds = (strategyId, params) => {
    switch (strategyId) {
      case 'rsi_momentum':
        return `${params?.oversoldThreshold || 30} / ${params?.overboughtThreshold || 70}`
      case 'rsi_aggressive':
        return `${params?.oversoldThreshold || 20} / ${params?.overboughtThreshold || 80}`
      case 'ma_crossover':
        return '50 / 200 SMA'
      case 'ma_crossover_fast':
        return '20 / 50 SMA'
      case 'breakout':
        return '52W High/Low'
      case 'mean_reversion':
        return 'BB Upper/Lower'
      case 'trend_following':
        return 'EMA + MACD'
      default:
        return 'N/A'
    }
  }

  return (
    <div className="signal-debugger">
      <button className="debugger-toggle" onClick={() => setIsExpanded(!isExpanded)}>
        <Bug size={16} />
        <span>Signal Debugger</span>
        <span className="signal-count">
          {executedCount} executed / {holdCount} held
        </span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="debugger-content">
          <div className="debugger-header">
            <div className="header-info">
              <span className="header-label">Indicator:</span>
              <span className="header-value">{getIndicatorLabel(strategyId)}</span>
              <span className="header-label">Thresholds:</span>
              <span className="header-value">{getThresholds(strategyId, strategyParams)}</span>
            </div>

            <div className="filter-buttons">
              <button
                className={`filter-btn ${filterAction === 'all' ? 'active' : ''}`}
                onClick={() => setFilterAction('all')}
              >
                All ({signalLog.length})
              </button>
              <button
                className={`filter-btn ${filterAction === 'executed' ? 'active' : ''}`}
                onClick={() => setFilterAction('executed')}
              >
                Executed ({executedCount})
              </button>
              <button
                className={`filter-btn ${filterAction === 'hold' ? 'active' : ''}`}
                onClick={() => setFilterAction('hold')}
              >
                Hold ({holdCount})
              </button>
            </div>
          </div>

          <div className="signal-table">
            <div className="table-header">
              <span className="col-date">Date</span>
              <span className="col-indicator">{getIndicatorLabel(strategyId)}</span>
              <span className="col-signal">Signal</span>
              <span className="col-action">Action</span>
              <span className="col-reason">Reason</span>
            </div>

            <div className="table-body">
              {displaySignals.length === 0 ? (
                <div className="no-signals">No signals match the current filter</div>
              ) : (
                displaySignals.map((signal, idx) => (
                  <div key={idx} className={`table-row ${getActionClass(signal.action)}`}>
                    <span className="col-date">{signal.date}</span>
                    <span className="col-indicator">
                      <span className={`indicator-value ${signal.indicatorClass || ''}`}>
                        {formatIndicatorValue(signal.indicatorValue)}
                      </span>
                    </span>
                    <span className="col-signal">{signal.signalType || 'neutral'}</span>
                    <span className="col-action">
                      <span className="action-badge">
                        {getActionIcon(signal.action)}
                        {signal.action.toUpperCase()}
                      </span>
                    </span>
                    <span className="col-reason">{signal.reason || '-'}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {filteredSignals.length > 50 && (
            <div className="truncation-notice">
              Showing last 50 of {filteredSignals.length} signals
            </div>
          )}

          <div className="debugger-footer">
            <div className="legend">
              <span className="legend-item">
                <CheckCircle size={12} className="buy" />
                Buy/Cover
              </span>
              <span className="legend-item">
                <XCircle size={12} className="sell" />
                Sell/Short
              </span>
              <span className="legend-item">
                <Minus size={12} className="hold" />
                Hold
              </span>
            </div>
            <div className="tip">
              <Bug size={12} />
              <span>
                Signals are generated daily. Action depends on position state and parameters.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SignalDebugger
