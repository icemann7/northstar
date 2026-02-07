import { useMemo } from 'react'
import { MessageSquare, AlertTriangle, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { generateResultsSummary } from '../../services/backtest/resultsSummary'

/**
 * ResultsSummaryPanel - Plain-language AI-style summary of backtest results
 */
export default function ResultsSummaryPanel({ results, extendedMetrics }) {
  const summary = useMemo(
    () => generateResultsSummary(results, extendedMetrics),
    [results, extendedMetrics]
  )

  if (!summary) return null

  const ScoreIcon =
    summary.overallScore >= 65 ? TrendingUp : summary.overallScore >= 40 ? Minus : TrendingDown
  const scoreColor =
    summary.overallScore >= 65
      ? 'var(--accent-green)'
      : summary.overallScore >= 40
        ? 'var(--accent-warning)'
        : 'var(--accent-red)'
  const scoreLabel =
    summary.overallScore >= 80
      ? 'Excellent'
      : summary.overallScore >= 65
        ? 'Good'
        : summary.overallScore >= 50
          ? 'Fair'
          : summary.overallScore >= 35
            ? 'Poor'
            : 'Very Poor'

  return (
    <div className="results-summary-panel">
      <div className="summary-header">
        <div className="summary-title">
          <MessageSquare size={16} />
          <span>Strategy Assessment</span>
        </div>
        <div className="summary-score" style={{ color: scoreColor }}>
          <ScoreIcon size={14} />
          <span className="score-value">{summary.overallScore}</span>
          <span className="score-label">{scoreLabel}</span>
        </div>
      </div>

      <p className="summary-headline">{summary.headline}</p>

      {summary.bullets.length > 0 && (
        <ul className="summary-bullets">
          {summary.bullets.map((bullet, i) => (
            <li key={i}>{bullet}</li>
          ))}
        </ul>
      )}

      {summary.riskWarnings.length > 0 && (
        <div className="summary-warnings">
          <div className="warnings-label">
            <AlertTriangle size={14} />
            <span>Risk Warnings</span>
          </div>
          <ul className="warning-list">
            {summary.riskWarnings.map((warning, i) => (
              <li key={i}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
