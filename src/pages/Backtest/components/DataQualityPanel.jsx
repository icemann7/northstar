import { AlertCircle, CheckCircle, Database, Calendar, Clock, AlertTriangle } from 'lucide-react'
import './DataQualityPanel.css'

/**
 * Data Quality Panel
 * Displays data coverage, gaps, and quality metrics for backtest transparency
 */
export function DataQualityPanel({ dataQuality }) {
  if (!dataQuality) return null

  const {
    totalBars = 0,
    expectedBars = 0,
    startDate,
    endDate,
    gaps = [],
    dataSource = 'Yahoo Finance',
    lastUpdated,
    symbols = [],
  } = dataQuality

  const coverage = expectedBars > 0 ? (totalBars / expectedBars) * 100 : 0
  const hasGaps = gaps.length > 0
  const coverageStatus = coverage >= 95 ? 'good' : coverage >= 80 ? 'warning' : 'error'

  const getStatusIcon = status => {
    switch (status) {
      case 'good':
        return <CheckCircle size={16} className="status-icon good" />
      case 'warning':
        return <AlertTriangle size={16} className="status-icon warning" />
      case 'error':
        return <AlertCircle size={16} className="status-icon error" />
      default:
        return <CheckCircle size={16} className="status-icon" />
    }
  }

  return (
    <div className="data-quality-panel">
      <div className="dq-header">
        <Database size={18} />
        <span>Data Quality</span>
      </div>

      <div className="dq-metrics">
        <div className={`dq-metric ${coverageStatus}`}>
          {getStatusIcon(coverageStatus)}
          <span className="dq-label">Coverage</span>
          <span className="dq-value">{coverage.toFixed(1)}%</span>
          <span className="dq-detail">
            ({totalBars.toLocaleString()} of {expectedBars.toLocaleString()} bars)
          </span>
        </div>

        <div className="dq-metric">
          <Calendar size={16} className="status-icon" />
          <span className="dq-label">Date Range</span>
          <span className="dq-value">
            {startDate} → {endDate}
          </span>
        </div>

        <div className={`dq-metric ${hasGaps ? 'warning' : 'good'}`}>
          {getStatusIcon(hasGaps ? 'warning' : 'good')}
          <span className="dq-label">Gaps</span>
          <span className="dq-value">
            {hasGaps ? `${gaps.length} gap${gaps.length > 1 ? 's' : ''} detected` : 'No major gaps'}
          </span>
        </div>

        <div className="dq-metric">
          <Database size={16} className="status-icon" />
          <span className="dq-label">Source</span>
          <span className="dq-value">{dataSource}</span>
        </div>

        {symbols.length > 0 && (
          <div className="dq-metric">
            <span className="dq-label">Symbols</span>
            <span className="dq-value">{symbols.join(', ')}</span>
          </div>
        )}

        {lastUpdated && (
          <div className="dq-metric">
            <Clock size={16} className="status-icon" />
            <span className="dq-label">Last Updated</span>
            <span className="dq-value">{lastUpdated}</span>
          </div>
        )}
      </div>

      {hasGaps && (
        <div className="dq-gaps-warning">
          <AlertTriangle size={14} />
          <span>
            Data gaps may affect backtest accuracy. Gaps found:{' '}
            {gaps.map(g => g.description || `${g.start} to ${g.end}`).join(', ')}
          </span>
        </div>
      )}

      {coverage < 95 && (
        <div className="dq-coverage-warning">
          <AlertCircle size={14} />
          <span>
            Data coverage below 95% may indicate missing trading days. Consider checking date range
            or data source.
          </span>
        </div>
      )}
    </div>
  )
}

export default DataQualityPanel
