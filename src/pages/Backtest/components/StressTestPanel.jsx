import { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Shield,
  TrendingUp,
  TrendingDown as _TrendingDown,
  CheckCircle,
  XCircle,
  AlertCircle,
  Info,
  Calendar,
  Zap as _Zap,
  Target as _Target,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import './StressTestPanel.css'

/**
 * Stress Test Panel
 *
 * Displays results from stress testing against historical crisis periods.
 * Shows how the strategy performed during known market downturns.
 */
export function StressTestPanel({ stressTestResults }) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [showAllPeriods, setShowAllPeriods] = useState(false)

  if (!stressTestResults || stressTestResults.error) {
    return (
      <div className="stress-test-panel">
        <div className="panel-header error">
          <Shield size={18} />
          <h3>Stress Test Analysis</h3>
          <span className="error-text">
            {stressTestResults?.error || 'No stress test data available'}
          </span>
        </div>
      </div>
    )
  }

  const { testedPeriods, summary, overallScore } = stressTestResults

  const getScoreClass = score => {
    if (score >= 70) return 'excellent'
    if (score >= 50) return 'good'
    if (score >= 30) return 'moderate'
    return 'poor'
  }

  const getStatusIcon = status => {
    switch (status) {
      case 'outperformed':
        return <TrendingUp size={14} className="status-icon outperformed" />
      case 'survived':
        return <CheckCircle size={14} className="status-icon survived" />
      case 'warning':
        return <AlertCircle size={14} className="status-icon warning" />
      case 'failed':
        return <XCircle size={14} className="status-icon failed" />
      default:
        return <Info size={14} />
    }
  }

  const getSeverityClass = severity => {
    switch (severity) {
      case 'extreme':
        return 'extreme'
      case 'high':
        return 'high'
      case 'moderate':
        return 'moderate'
      default:
        return 'low'
    }
  }

  const displayPeriods = showAllPeriods ? testedPeriods : testedPeriods.slice(0, 4)

  return (
    <div className="stress-test-panel">
      <button className="panel-header" onClick={() => setIsExpanded(!isExpanded)}>
        <Shield size={18} />
        <h3>Stress Test Analysis</h3>
        <span className={`score-badge ${getScoreClass(overallScore)}`}>
          Score: {overallScore}/100
        </span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isExpanded && (
        <div className="panel-content">
          {/* Overall Score Card */}
          <div className={`score-card ${getScoreClass(overallScore)}`}>
            <div className="score-visual">
              <svg viewBox="0 0 100 100" className="score-ring">
                <circle className="score-bg" cx="50" cy="50" r="45" />
                <circle
                  className="score-fill"
                  cx="50"
                  cy="50"
                  r="45"
                  strokeDasharray={`${overallScore * 2.83} 283`}
                />
              </svg>
              <span className="score-value">{overallScore}</span>
            </div>
            <div className="score-info">
              <span className="score-label">{summary.interpretation.label}</span>
              <p className="score-description">{summary.interpretation.description}</p>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="stress-summary">
            <div className="summary-stat">
              <span className="stat-value">{summary.totalCrisesTested}</span>
              <span className="stat-label">Crises Tested</span>
            </div>
            <div className="summary-stat">
              <span className="stat-value">{summary.survivalRate}%</span>
              <span className="stat-label">Survival Rate</span>
            </div>
            <div
              className={`summary-stat ${summary.averageRelativePerformance >= 0 ? 'positive' : 'negative'}`}
            >
              <span className="stat-value">
                {summary.averageRelativePerformance >= 0 ? '+' : ''}
                {summary.averageRelativePerformance}%
              </span>
              <span className="stat-label">Avg vs Benchmark</span>
            </div>
            <div className="summary-stat negative">
              <span className="stat-value">{summary.averageDrawdown}%</span>
              <span className="stat-label">Avg Max DD</span>
            </div>
          </div>

          {/* Status Breakdown */}
          <div className="status-breakdown">
            <div className="status-item outperformed">
              <TrendingUp size={14} />
              <span className="status-count">{summary.statusCounts.outperformed}</span>
              <span className="status-label">Outperformed</span>
            </div>
            <div className="status-item survived">
              <CheckCircle size={14} />
              <span className="status-count">{summary.statusCounts.survived}</span>
              <span className="status-label">Survived</span>
            </div>
            <div className="status-item warning">
              <AlertCircle size={14} />
              <span className="status-count">{summary.statusCounts.warning}</span>
              <span className="status-label">Warning</span>
            </div>
            <div className="status-item failed">
              <XCircle size={14} />
              <span className="status-count">{summary.statusCounts.failed}</span>
              <span className="status-label">Failed</span>
            </div>
          </div>

          {/* Crisis Period Results */}
          <div className="periods-section">
            <div className="section-header">
              <Calendar size={14} />
              <span>Crisis Period Results</span>
              <InfoTooltip termKey="stressTest" position="left" />
            </div>

            <div className="periods-list">
              {displayPeriods.map(period => {
                if (!period.hasData) {
                  return (
                    <div key={period.crisisId} className="period-card no-data">
                      <div className="period-header">
                        <span className="crisis-name">{period.crisisName}</span>
                        <span className="no-data-badge">No Data</span>
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={period.crisisId} className={`period-card ${period.status}`}>
                    <div className="period-header">
                      <div className="crisis-info">
                        {getStatusIcon(period.status)}
                        <span className="crisis-name">{period.crisisName}</span>
                        <span className={`severity-badge ${getSeverityClass(period.severity)}`}>
                          {period.severity}
                        </span>
                      </div>
                      <span className="period-dates">
                        {period.period.start} - {period.period.end}
                      </span>
                    </div>

                    <div className="period-metrics">
                      <div
                        className={`metric ${period.metrics.periodReturn >= 0 ? 'positive' : 'negative'}`}
                      >
                        <span className="metric-value">
                          {period.metrics.periodReturn >= 0 ? '+' : ''}
                          {period.metrics.periodReturn}%
                        </span>
                        <span className="metric-label">Return</span>
                      </div>
                      <div className="metric negative">
                        <span className="metric-value">{period.metrics.maxDrawdown}%</span>
                        <span className="metric-label">Max DD</span>
                      </div>
                      <div
                        className={`metric ${period.benchmark.relativePerformance >= 0 ? 'positive' : 'negative'}`}
                      >
                        <span className="metric-value">
                          {period.benchmark.relativePerformance >= 0 ? '+' : ''}
                          {period.benchmark.relativePerformance}%
                        </span>
                        <span className="metric-label">vs SPY</span>
                      </div>
                      <div className="metric">
                        <span className="metric-value">{period.metrics.tradesExecuted}</span>
                        <span className="metric-label">Trades</span>
                      </div>
                    </div>

                    <div className="period-footer">
                      <span className="benchmark-info">
                        SPY: {period.benchmark.benchmarkReturn}%
                      </span>
                      <span className={`status-message ${period.status}`}>
                        {period.statusMessage}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {testedPeriods.length > 4 && (
              <button className="show-more-btn" onClick={() => setShowAllPeriods(!showAllPeriods)}>
                {showAllPeriods ? 'Show less' : `Show all ${testedPeriods.length} periods`}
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
                  summary.survivalRate >= 70
                    ? 'positive'
                    : summary.survivalRate >= 50
                      ? 'neutral'
                      : 'negative'
                }
              >
                {summary.survivalRate >= 70
                  ? `Excellent resilience - strategy survived ${summary.survivalRate}% of historical crises.`
                  : summary.survivalRate >= 50
                    ? `Moderate resilience - survived ${summary.survivalRate}% of crises. Some vulnerability to severe downturns.`
                    : `Low resilience - only survived ${summary.survivalRate}% of crises. High risk during market stress.`}
              </li>
              <li
                className={
                  summary.averageRelativePerformance >= 5
                    ? 'positive'
                    : summary.averageRelativePerformance >= 0
                      ? 'neutral'
                      : 'negative'
                }
              >
                {summary.averageRelativePerformance >= 5
                  ? `On average, outperformed buy-and-hold by ${summary.averageRelativePerformance}% during crises.`
                  : summary.averageRelativePerformance >= 0
                    ? `Performed roughly in line with market during crises.`
                    : `Underperformed market by ${Math.abs(summary.averageRelativePerformance)}% during crises - strategy may amplify losses.`}
              </li>
              {summary.averageDrawdown > 25 && (
                <li className="negative">
                  <AlertTriangle
                    size={14}
                    style={{ marginRight: '4px', verticalAlign: 'middle' }}
                  />
                  Average crisis drawdown of {summary.averageDrawdown}% is significant. Consider
                  tighter risk controls.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

export default StressTestPanel
