import { useState, useMemo } from 'react'
import {
  GitBranch,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Info,
  Calendar,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import './WalkForwardResultsPanel.css'

/**
 * Visual Timeline Component
 * Renders a Gantt-style chart showing In-Sample (blue) and Out-of-Sample (orange) periods
 */
function VisualTimeline({ windows }) {
  const timelineData = useMemo(() => {
    if (!windows || windows.length === 0) return null

    // Find the overall date range across all windows
    let minDate = null
    let maxDate = null

    windows.forEach(w => {
      const isStart = new Date(w.inSamplePeriod?.startDate)
      const oosEnd = new Date(w.outOfSamplePeriod?.endDate)

      if (!minDate || isStart < minDate) minDate = isStart
      if (!maxDate || oosEnd > maxDate) maxDate = oosEnd
    })

    if (!minDate || !maxDate) return null

    const totalDays = (maxDate - minDate) / (1000 * 60 * 60 * 24)
    if (totalDays <= 0) return null

    // Calculate positions for each window
    const windowsWithPositions = windows.map(w => {
      const isStart = new Date(w.inSamplePeriod?.startDate)
      const isEnd = new Date(w.inSamplePeriod?.endDate)
      const oosStart = new Date(w.outOfSamplePeriod?.startDate)
      const oosEnd = new Date(w.outOfSamplePeriod?.endDate)

      return {
        windowIndex: w.windowIndex,
        inSample: {
          left: ((isStart - minDate) / (1000 * 60 * 60 * 24) / totalDays) * 100,
          width: ((isEnd - isStart) / (1000 * 60 * 60 * 24) / totalDays) * 100,
          sharpe: w.inSampleMetrics?.sharpeRatio,
        },
        outOfSample: {
          left: ((oosStart - minDate) / (1000 * 60 * 60 * 24) / totalDays) * 100,
          width: ((oosEnd - oosStart) / (1000 * 60 * 60 * 24) / totalDays) * 100,
          sharpe: w.outOfSampleMetrics?.sharpeRatio,
        },
        degradationFactor: w.degradationFactor,
      }
    })

    return {
      windows: windowsWithPositions,
      startDate: minDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      endDate: maxDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    }
  }, [windows])

  if (!timelineData) {
    return null
  }

  return (
    <div className="visual-timeline">
      {/* Date labels */}
      <div className="timeline-dates">
        <span>{timelineData.startDate}</span>
        <span>{timelineData.endDate}</span>
      </div>

      {/* Timeline bars for each window */}
      <div className="timeline-bars">
        {timelineData.windows.map((w, idx) => (
          <div key={idx} className="timeline-row">
            <span className="timeline-label">W{w.windowIndex + 1}</span>
            <div className="timeline-track">
              {/* In-Sample bar */}
              <div
                className={`timeline-bar in-sample ${(w.inSample.sharpe || 0) >= 0 ? 'positive' : 'negative'}`}
                style={{
                  left: `${w.inSample.left}%`,
                  width: `${Math.max(w.inSample.width, 1)}%`,
                }}
                title={`In-Sample: Sharpe ${w.inSample.sharpe?.toFixed(2) || 'N/A'}`}
              />
              {/* Out-of-Sample bar */}
              <div
                className={`timeline-bar out-of-sample ${(w.outOfSample.sharpe || 0) >= 0 ? 'positive' : 'negative'}`}
                style={{
                  left: `${w.outOfSample.left}%`,
                  width: `${Math.max(w.outOfSample.width, 1)}%`,
                }}
                title={`Out-of-Sample: Sharpe ${w.outOfSample.sharpe?.toFixed(2) || 'N/A'}`}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="timeline-legend">
        <span className="legend-item">
          <span className="legend-color in-sample" />
          In-Sample (Training)
        </span>
        <span className="legend-item">
          <span className="legend-color out-of-sample" />
          Out-of-Sample (Test)
        </span>
      </div>
    </div>
  )
}

/**
 * Walk-Forward Validation Results Panel
 * Displays walk-forward analysis showing in-sample vs out-of-sample performance
 * Helps detect overfitting by showing how strategy performs on unseen data
 */
export function WalkForwardResultsPanel({ walkForwardResults }) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [showAllWindows, setShowAllWindows] = useState(false)

  if (!walkForwardResults || walkForwardResults.error) {
    return (
      <div className="walk-forward-panel">
        <div className="panel-header error">
          <GitBranch size={18} />
          <h3>Walk-Forward Validation</h3>
          <span className="error-text">
            {walkForwardResults?.error || 'No validation data available'}
          </span>
        </div>
      </div>
    )
  }

  const { windows, summary, robustnessScore, config } = walkForwardResults

  if (!summary) {
    return (
      <div className="walk-forward-panel">
        <div className="panel-header error">
          <GitBranch size={18} />
          <h3>Walk-Forward Validation</h3>
          <span className="error-text">Insufficient data for analysis</span>
        </div>
      </div>
    )
  }

  const getRobustnessClass = score => {
    if (score >= 70) return 'excellent'
    if (score >= 50) return 'good'
    if (score >= 30) return 'moderate'
    return 'poor'
  }

  const getRobustnessLabel = score => {
    if (score >= 70) return 'Robust Strategy'
    if (score >= 50) return 'Acceptable'
    if (score >= 30) return 'Questionable'
    return 'Likely Overfit'
  }

  const getDegradationClass = factor => {
    if (factor >= 0.8) return 'excellent'
    if (factor >= 0.5) return 'good'
    if (factor >= 0.25) return 'moderate'
    return 'poor'
  }

  const displayWindows = showAllWindows ? windows : windows.slice(0, 5)

  return (
    <div className="walk-forward-panel">
      <button className="panel-header" onClick={() => setIsExpanded(!isExpanded)}>
        <GitBranch size={18} />
        <h3>Walk-Forward Validation</h3>
        <span className={`robustness-badge ${getRobustnessClass(robustnessScore)}`}>
          Score: {robustnessScore}/100
        </span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="panel-content">
          {/* Robustness Score Card */}
          <div className={`robustness-card ${getRobustnessClass(robustnessScore)}`}>
            <div className="score-circle">
              <svg viewBox="0 0 100 100">
                <circle className="score-bg" cx="50" cy="50" r="45" />
                <circle
                  className="score-fill"
                  cx="50"
                  cy="50"
                  r="45"
                  strokeDasharray={`${robustnessScore * 2.83} 283`}
                />
              </svg>
              <span className="score-value">{robustnessScore}</span>
            </div>
            <div className="score-info">
              <span className="score-label">{getRobustnessLabel(robustnessScore)}</span>
              <p className="score-description">
                {robustnessScore >= 70
                  ? 'Strong out-of-sample performance suggests the strategy is not overfit to historical data.'
                  : robustnessScore >= 50
                    ? 'Acceptable out-of-sample performance. Some overfitting may be present.'
                    : robustnessScore >= 30
                      ? 'Significant performance degradation between in-sample and out-of-sample periods.'
                      : 'Poor out-of-sample results suggest this strategy may be heavily overfit.'}
              </p>
            </div>
          </div>

          {/* Summary Metrics */}
          <div className="wf-summary">
            <div className="summary-section">
              <div className="section-title in-sample">
                <div className="indicator" />
                <span>In-Sample (Training)</span>
                <InfoTooltip termKey="walkForward" position="right" />
              </div>
              <div className="summary-metrics">
                <div className="metric">
                  <span className="metric-label">Avg Sharpe</span>
                  <span
                    className={`metric-value ${summary.avgInSampleSharpe >= 0 ? 'positive' : 'negative'}`}
                  >
                    {summary.avgInSampleSharpe}
                  </span>
                </div>
                <div className="metric">
                  <span className="metric-label">Avg Return</span>
                  <span
                    className={`metric-value ${summary.avgInSampleReturn >= 0 ? 'positive' : 'negative'}`}
                  >
                    {summary.avgInSampleReturn.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="summary-divider">
              <TrendingDown size={20} />
              <span className={`degradation ${getDegradationClass(summary.avgDegradationFactor)}`}>
                {((1 - summary.avgDegradationFactor) * 100).toFixed(0)}% degradation
              </span>
            </div>

            <div className="summary-section">
              <div className="section-title out-of-sample">
                <div className="indicator" />
                <span>Out-of-Sample (Test)</span>
              </div>
              <div className="summary-metrics">
                <div className="metric">
                  <span className="metric-label">Avg Sharpe</span>
                  <span
                    className={`metric-value ${summary.avgOutOfSampleSharpe >= 0 ? 'positive' : 'negative'}`}
                  >
                    {summary.avgOutOfSampleSharpe}
                  </span>
                </div>
                <div className="metric">
                  <span className="metric-label">Avg Return</span>
                  <span
                    className={`metric-value ${summary.avgOutOfSampleReturn >= 0 ? 'positive' : 'negative'}`}
                  >
                    {summary.avgOutOfSampleReturn.toFixed(1)}%
                  </span>
                </div>
                <div className="metric">
                  <span className="metric-label">Avg Max DD</span>
                  <span className="metric-value negative">
                    {summary.avgOutOfSampleMaxDrawdown.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Consistency Metrics */}
          <div className="consistency-section">
            <div className="section-header">
              <Info size={14} />
              <span>Consistency Analysis</span>
            </div>
            <div className="consistency-grid">
              <div className="consistency-item">
                <span className="item-label">OOS Positive Sharpe Rate</span>
                <div className="item-bar">
                  <div
                    className={`item-fill ${summary.oosWinRate >= 60 ? 'good' : summary.oosWinRate >= 40 ? 'moderate' : 'poor'}`}
                    style={{ width: `${Math.min(summary.oosWinRate, 100)}%` }}
                  />
                </div>
                <span className="item-value">{summary.oosWinRate.toFixed(0)}%</span>
              </div>
              <div className="consistency-item">
                <span className="item-label">OOS Positive Return Rate</span>
                <div className="item-bar">
                  <div
                    className={`item-fill ${summary.oosPositiveReturnRate >= 60 ? 'good' : summary.oosPositiveReturnRate >= 40 ? 'moderate' : 'poor'}`}
                    style={{ width: `${Math.min(summary.oosPositiveReturnRate, 100)}%` }}
                  />
                </div>
                <span className="item-value">{summary.oosPositiveReturnRate.toFixed(0)}%</span>
              </div>
              <div className="consistency-item">
                <span className="item-label">Sharpe Stability</span>
                <div className="item-bar">
                  <div
                    className={`item-fill ${summary.sharpeStability >= 0.6 ? 'good' : summary.sharpeStability >= 0.3 ? 'moderate' : 'poor'}`}
                    style={{ width: `${Math.min(summary.sharpeStability * 100, 100)}%` }}
                  />
                </div>
                <span className="item-value">{(summary.sharpeStability * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>

          {/* Graphical Timeline */}
          <div className="visual-timeline-section">
            <div className="section-header">
              <Calendar size={14} />
              <span>Timeline Overview</span>
            </div>
            <VisualTimeline windows={windows} />
          </div>

          {/* Window Details */}
          <div className="windows-section">
            <div className="section-header">
              <Calendar size={14} />
              <span>Validation Windows ({summary.totalWindows})</span>
              <span className="mode-badge">{config?.mode || 'rolling'}</span>
            </div>

            <div className="windows-timeline">
              {displayWindows.map((window, idx) => (
                <div key={idx} className="window-row">
                  <div className="window-index">W{window.windowIndex + 1}</div>
                  <div className="window-periods">
                    <div className="period in-sample">
                      <span className="period-dates">
                        {window.inSamplePeriod.startDate?.slice(5)} -{' '}
                        {window.inSamplePeriod.endDate?.slice(5)}
                      </span>
                      <span
                        className={`period-metric ${(window.inSampleMetrics?.sharpeRatio || 0) >= 0 ? 'positive' : 'negative'}`}
                      >
                        Sharpe: {window.inSampleMetrics?.sharpeRatio?.toFixed(2) || 'N/A'}
                      </span>
                    </div>
                    <div className="period-arrow">→</div>
                    <div className="period out-of-sample">
                      <span className="period-dates">
                        {window.outOfSamplePeriod.startDate?.slice(5)} -{' '}
                        {window.outOfSamplePeriod.endDate?.slice(5)}
                      </span>
                      <span
                        className={`period-metric ${(window.outOfSampleMetrics?.sharpeRatio || 0) >= 0 ? 'positive' : 'negative'}`}
                      >
                        Sharpe: {window.outOfSampleMetrics?.sharpeRatio?.toFixed(2) || 'N/A'}
                      </span>
                    </div>
                  </div>
                  <div
                    className={`window-degradation ${getDegradationClass(window.degradationFactor)}`}
                  >
                    {window.degradationFactor >= 1 ? (
                      <CheckCircle size={14} />
                    ) : (
                      <AlertTriangle size={14} />
                    )}
                    <span>{(window.degradationFactor * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>

            {windows.length > 5 && (
              <button className="show-more-btn" onClick={() => setShowAllWindows(!showAllWindows)}>
                {showAllWindows ? 'Show less' : `Show all ${windows.length} windows`}
              </button>
            )}
          </div>

          {/* Interpretation */}
          <div className="interpretation-section">
            <div className="interpretation-header">
              <Info size={14} />
              <span>What This Means</span>
            </div>
            <ul className="interpretation-list">
              <li
                className={
                  summary.avgDegradationFactor >= 0.5
                    ? 'positive'
                    : summary.avgDegradationFactor >= 0.25
                      ? 'neutral'
                      : 'negative'
                }
              >
                {summary.avgDegradationFactor >= 0.5
                  ? `Good performance persistence (${(summary.avgDegradationFactor * 100).toFixed(0)}% of in-sample performance retained out-of-sample).`
                  : summary.avgDegradationFactor >= 0.25
                    ? `Moderate performance degradation. Out-of-sample performance is ${(summary.avgDegradationFactor * 100).toFixed(0)}% of in-sample.`
                    : `Significant overfitting detected. Out-of-sample performance is only ${(summary.avgDegradationFactor * 100).toFixed(0)}% of in-sample.`}
              </li>
              <li
                className={
                  summary.oosWinRate >= 60
                    ? 'positive'
                    : summary.oosWinRate >= 40
                      ? 'neutral'
                      : 'negative'
                }
              >
                {summary.oosWinRate >= 60
                  ? `Consistent out-of-sample performance - ${summary.oosWinRate.toFixed(0)}% of windows had positive Sharpe ratios.`
                  : summary.oosWinRate >= 40
                    ? `Mixed out-of-sample results - only ${summary.oosWinRate.toFixed(0)}% of windows were profitable on a risk-adjusted basis.`
                    : `Poor consistency - only ${summary.oosWinRate.toFixed(0)}% of windows had positive Sharpe ratios.`}
              </li>
              {summary.overfittingWarning && (
                <li className="negative">
                  <AlertTriangle
                    size={14}
                    style={{ marginRight: '4px', verticalAlign: 'middle' }}
                  />
                  {summary.overfittingWarning}
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

export default WalkForwardResultsPanel
