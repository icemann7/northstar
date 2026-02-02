import { useState, useMemo } from 'react'
import {
  Calendar,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Info,
  AlertTriangle,
} from 'lucide-react'

/**
 * Walk-Forward Timeline Component
 * Visualizes train/test periods and their performance for walk-forward validation
 */
export default function WalkForwardTimeline({ validationResults, rollingResults, height = 160 }) {
  const [expandedWindow, setExpandedWindow] = useState(null)
  const [showDetails, setShowDetails] = useState(true)

  // Calculate timeline data from validation results
  const timelineData = useMemo(() => {
    if (validationResults) {
      // Single split walk-forward
      const { inSample, outOfSample, robustness } = validationResults

      const inStart = new Date(inSample.period.start)
      const inEnd = new Date(inSample.period.end)
      const outStart = new Date(outOfSample.period.start)
      const outEnd = new Date(outOfSample.period.end)

      const totalDays = (outEnd - inStart) / (1000 * 60 * 60 * 24)
      const inSampleDays = (inEnd - inStart) / (1000 * 60 * 60 * 24)
      const outSampleDays = (outEnd - outStart) / (1000 * 60 * 60 * 24)

      return {
        type: 'single',
        windows: [
          {
            id: 'in-sample',
            type: 'train',
            label: 'In-Sample (Training)',
            start: inSample.period.start,
            end: inSample.period.end,
            widthPercent: (inSampleDays / totalDays) * 100,
            metrics: inSample.results?.metrics,
            days: Math.round(inSampleDays),
          },
          {
            id: 'out-of-sample',
            type: 'test',
            label: 'Out-of-Sample (Validation)',
            start: outOfSample.period.start,
            end: outOfSample.period.end,
            widthPercent: (outSampleDays / totalDays) * 100,
            metrics: outOfSample.results?.metrics,
            days: Math.round(outSampleDays),
          },
        ],
        robustness,
        totalStart: inSample.period.start,
        totalEnd: outOfSample.period.end,
      }
    }

    if (rollingResults) {
      // Rolling window validation
      const { windowResults, aggregate } = rollingResults

      if (!windowResults || windowResults.length === 0) return null

      const firstWindow = windowResults[0]
      const lastWindow = windowResults[windowResults.length - 1]

      const totalStart = new Date(firstWindow.period?.start || firstWindow.start)
      const totalEnd = new Date(lastWindow.period?.end || lastWindow.end)
      const totalDays = (totalEnd - totalStart) / (1000 * 60 * 60 * 24)

      const windows = windowResults.map((w, i) => {
        const wStart = new Date(w.period?.start || w.start)
        const wEnd = new Date(w.period?.end || w.end)
        const windowDays = (wEnd - wStart) / (1000 * 60 * 60 * 24)
        const offsetDays = (wStart - totalStart) / (1000 * 60 * 60 * 24)

        return {
          id: `window-${i}`,
          type: 'test',
          label: `Window ${w.window || i + 1}`,
          start: w.period?.start || w.start,
          end: w.period?.end || w.end,
          widthPercent: (windowDays / totalDays) * 100,
          offsetPercent: (offsetDays / totalDays) * 100,
          metrics: {
            totalReturn: w.return,
            sharpeRatio: w.sharpe,
            winRate: w.winRate,
            totalTrades: w.trades,
          },
          isProfitable: w.return > 0,
          error: w.error,
          days: Math.round(windowDays),
        }
      })

      return {
        type: 'rolling',
        windows,
        aggregate,
        totalStart: firstWindow.period?.start || firstWindow.start,
        totalEnd: lastWindow.period?.end || lastWindow.end,
      }
    }

    return null
  }, [validationResults, rollingResults])

  if (!timelineData) {
    return (
      <div className="walk-forward-timeline empty">
        <Info size={24} />
        <p>No walk-forward validation data available</p>
      </div>
    )
  }

  const formatDate = dateStr => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
  }

  const getGradeColor = grade => {
    switch (grade) {
      case 'A':
        return 'var(--accent-green)'
      case 'B':
        return 'var(--accent-primary)'
      case 'C':
        return 'var(--accent-yellow)'
      case 'D':
        return 'var(--accent-orange)'
      case 'F':
        return 'var(--accent-red)'
      default:
        return 'var(--text-muted)'
    }
  }

  const getReturnColor = value => {
    if (value > 0) return 'var(--accent-green)'
    if (value < 0) return 'var(--accent-red)'
    return 'var(--text-muted)'
  }

  // Helper to safely format degradation values, handling NaN/undefined
  const formatDegradation = (value, decimals = 0) => {
    if (value === undefined || value === null || isNaN(value)) return '0'
    return Math.abs(value).toFixed(decimals)
  }

  // Helper to safely format metric values
  const formatMetric = (value, decimals = 1) => {
    if (value === undefined || value === null || isNaN(value)) return 'N/A'
    return value.toFixed(decimals)
  }

  return (
    <div className="walk-forward-timeline">
      {/* Header with summary */}
      <div className="timeline-header">
        <div className="timeline-title">
          <Calendar size={16} />
          <span>
            {timelineData.type === 'single'
              ? 'Walk-Forward Validation'
              : 'Rolling Window Validation'}
          </span>
        </div>

        {timelineData.type === 'single' && timelineData.robustness && (
          <div
            className="robustness-badge"
            style={{
              background: `${getGradeColor(timelineData.robustness.grade)}20`,
              borderColor: getGradeColor(timelineData.robustness.grade),
            }}
          >
            <span className="grade" style={{ color: getGradeColor(timelineData.robustness.grade) }}>
              {timelineData.robustness.grade}
            </span>
            <span className="score">Robustness: {timelineData.robustness.score}%</span>
          </div>
        )}

        {timelineData.type === 'rolling' && timelineData.aggregate && (
          <div
            className="aggregate-badge"
            style={{
              background:
                timelineData.aggregate.profitableRatio >= 70
                  ? 'rgba(46, 204, 113, 0.1)'
                  : 'rgba(231, 76, 60, 0.1)',
              borderColor:
                timelineData.aggregate.profitableRatio >= 70
                  ? 'var(--accent-green)'
                  : 'var(--accent-red)',
            }}
          >
            <span
              style={{
                color:
                  timelineData.aggregate.profitableRatio >= 70
                    ? 'var(--accent-green)'
                    : 'var(--accent-red)',
              }}
            >
              {timelineData.aggregate.profitableWindows}/{timelineData.windows.length} Profitable
            </span>
          </div>
        )}
      </div>

      {/* Visual Timeline */}
      <div className="timeline-visual" style={{ height: `${height}px` }}>
        {/* Date markers */}
        <div className="timeline-dates">
          <span className="date-start">{formatDate(timelineData.totalStart)}</span>
          <span className="date-end">{formatDate(timelineData.totalEnd)}</span>
        </div>

        {/* Timeline bars */}
        <div className="timeline-bars">
          {timelineData.type === 'single' ? (
            // Single split visualization
            timelineData.windows.map(window => (
              <div
                key={window.id}
                className={`timeline-segment ${window.type}`}
                style={{ width: `${window.widthPercent}%` }}
                role="button"
                tabIndex={0}
                onClick={() => setExpandedWindow(expandedWindow === window.id ? null : window.id)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setExpandedWindow(expandedWindow === window.id ? null : window.id)
                  }
                }}
              >
                <div className="segment-fill">
                  <span className="segment-label">{window.label}</span>
                  <span className="segment-days">{window.days} days</span>
                </div>

                {/* Performance indicator */}
                {window.metrics && (
                  <div className="segment-metric">
                    {window.metrics.totalReturn >= 0 ? (
                      <TrendingUp size={12} style={{ color: 'var(--accent-green)' }} />
                    ) : (
                      <TrendingDown size={12} style={{ color: 'var(--accent-red)' }} />
                    )}
                    <span style={{ color: getReturnColor(window.metrics.totalReturn) }}>
                      {window.metrics.totalReturn >= 0 ? '+' : ''}
                      {window.metrics.totalReturn?.toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
            ))
          ) : (
            // Rolling windows visualization
            <div className="rolling-windows">
              {timelineData.windows.map((window, idx) => (
                <div
                  key={window.id}
                  className={`rolling-window ${window.isProfitable ? 'profitable' : 'unprofitable'} ${window.error ? 'error' : ''}`}
                  style={{
                    left: `${window.offsetPercent}%`,
                    width: `${window.widthPercent}%`,
                  }}
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedWindow(expandedWindow === window.id ? null : window.id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setExpandedWindow(expandedWindow === window.id ? null : window.id)
                    }
                  }}
                >
                  <div className="window-bar">
                    {window.error ? (
                      <XCircle size={10} />
                    ) : window.isProfitable ? (
                      <CheckCircle size={10} />
                    ) : (
                      <AlertTriangle size={10} />
                    )}
                  </div>
                  <div className="window-label">W{idx + 1}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="timeline-legend">
          {timelineData.type === 'single' ? (
            <>
              <span className="legend-item">
                <span className="legend-color train"></span>
                Training Period
              </span>
              <span className="legend-item">
                <span className="legend-color test"></span>
                Validation Period
              </span>
            </>
          ) : (
            <>
              <span className="legend-item">
                <span className="legend-color profitable"></span>
                Profitable Window
              </span>
              <span className="legend-item">
                <span className="legend-color unprofitable"></span>
                Unprofitable Window
              </span>
            </>
          )}
        </div>
      </div>

      {/* Expanded Details */}
      {showDetails && (
        <div className="timeline-details">
          <div
            className="details-toggle"
            role="button"
            tabIndex={0}
            onClick={() => setShowDetails(!showDetails)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setShowDetails(!showDetails)
              }
            }}
          >
            <span>Performance Details</span>
            {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </div>

          {timelineData.type === 'single' ? (
            // Single split details
            <div className="single-split-details">
              <div className="comparison-grid">
                <div className="comparison-header">
                  <span></span>
                  <span>In-Sample</span>
                  <span>Out-of-Sample</span>
                  <span>Change</span>
                </div>

                {timelineData.robustness?.comparison && (
                  <>
                    <div className="comparison-row">
                      <span className="metric-name">Return</span>
                      <span
                        style={{
                          color: getReturnColor(timelineData.robustness.comparison.inSampleReturn),
                        }}
                      >
                        {formatMetric(timelineData.robustness.comparison.inSampleReturn)}%
                      </span>
                      <span
                        style={{
                          color: getReturnColor(
                            timelineData.robustness.comparison.outOfSampleReturn
                          ),
                        }}
                      >
                        {formatMetric(timelineData.robustness.comparison.outOfSampleReturn)}%
                      </span>
                      <span
                        style={{
                          color:
                            timelineData.robustness.returnDegradation > 0
                              ? 'var(--accent-red)'
                              : 'var(--accent-green)',
                        }}
                      >
                        {timelineData.robustness.returnDegradation > 0 ? '-' : '+'}
                        {formatDegradation(timelineData.robustness.returnDegradation)}%
                      </span>
                    </div>

                    <div className="comparison-row">
                      <span className="metric-name">Sharpe</span>
                      <span>
                        {formatMetric(timelineData.robustness.comparison.inSampleSharpe, 2)}
                      </span>
                      <span>
                        {formatMetric(timelineData.robustness.comparison.outOfSampleSharpe, 2)}
                      </span>
                      <span
                        style={{
                          color:
                            timelineData.robustness.sharpeDegradation > 0
                              ? 'var(--accent-red)'
                              : 'var(--accent-green)',
                        }}
                      >
                        {timelineData.robustness.sharpeDegradation > 0 ? '-' : '+'}
                        {formatDegradation(timelineData.robustness.sharpeDegradation)}%
                      </span>
                    </div>

                    <div className="comparison-row">
                      <span className="metric-name">Win Rate</span>
                      <span>
                        {formatMetric(timelineData.robustness.comparison.inSampleWinRate, 0)}%
                      </span>
                      <span>
                        {formatMetric(timelineData.robustness.comparison.outOfSampleWinRate, 0)}%
                      </span>
                      <span
                        style={{
                          color:
                            timelineData.robustness.winRateDegradation > 0
                              ? 'var(--accent-red)'
                              : 'var(--accent-green)',
                        }}
                      >
                        {timelineData.robustness.winRateDegradation > 0 ? '-' : '+'}
                        {formatDegradation(timelineData.robustness.winRateDegradation)}%
                      </span>
                    </div>

                    <div className="comparison-row">
                      <span className="metric-name">Max DD</span>
                      <span style={{ color: 'var(--accent-red)' }}>
                        {formatMetric(timelineData.robustness.comparison.inSampleDrawdown)}%
                      </span>
                      <span style={{ color: 'var(--accent-red)' }}>
                        {formatMetric(timelineData.robustness.comparison.outOfSampleDrawdown)}%
                      </span>
                      <span
                        style={{
                          color:
                            timelineData.robustness.drawdownIncrease > 0
                              ? 'var(--accent-red)'
                              : 'var(--accent-green)',
                        }}
                      >
                        {timelineData.robustness.drawdownIncrease > 0 ? '+' : ''}
                        {formatDegradation(timelineData.robustness.drawdownIncrease, 1)}%
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            // Rolling window details
            <div className="rolling-window-details">
              <div className="window-grid">
                <div className="window-header">
                  <span>Window</span>
                  <span>Period</span>
                  <span>Return</span>
                  <span>Sharpe</span>
                  <span>Win Rate</span>
                </div>

                {timelineData.windows.map((window, idx) => (
                  <div
                    key={window.id}
                    className={`window-row ${window.isProfitable ? 'profitable' : 'unprofitable'}`}
                  >
                    <span className="window-num">W{idx + 1}</span>
                    <span className="window-period">
                      {formatDate(window.start)} - {formatDate(window.end)}
                    </span>
                    {window.error ? (
                      <span className="error-msg" style={{ gridColumn: 'span 3' }}>
                        {window.error}
                      </span>
                    ) : (
                      <>
                        <span style={{ color: getReturnColor(window.metrics.totalReturn) }}>
                          {window.metrics.totalReturn >= 0 ? '+' : ''}
                          {formatMetric(window.metrics.totalReturn)}%
                        </span>
                        <span>{formatMetric(window.metrics.sharpeRatio, 2)}</span>
                        <span>{formatMetric(window.metrics.winRate, 0)}%</span>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Aggregate stats */}
              {timelineData.aggregate && (
                <div className="aggregate-stats">
                  <div className="stat">
                    <span className="stat-label">Avg Return</span>
                    <span
                      className="stat-value"
                      style={{ color: getReturnColor(timelineData.aggregate.avgReturn) }}
                    >
                      {timelineData.aggregate.avgReturn >= 0 ? '+' : ''}
                      {timelineData.aggregate.avgReturn}%
                    </span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Avg Sharpe</span>
                    <span className="stat-value">{timelineData.aggregate.avgSharpe}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Avg Win Rate</span>
                    <span className="stat-value">{timelineData.aggregate.avgWinRate}%</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Profitable</span>
                    <span
                      className="stat-value"
                      style={{
                        color:
                          timelineData.aggregate.profitableRatio >= 70
                            ? 'var(--accent-green)'
                            : 'var(--accent-red)',
                      }}
                    >
                      {timelineData.aggregate.profitableRatio}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
