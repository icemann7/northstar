import { Suspense, lazy, memo } from 'react'
import { AlertTriangle } from 'lucide-react'

const WalkForwardTimeline = lazy(() => import('../../../components/Backtest/WalkForwardTimeline'))

/**
 * ValidationTab - Walk-forward validation results
 */
export const ValidationTab = memo(function ValidationTab({
  validationResults,
  inSampleRatio,
  getRobustnessGrade,
}) {
  // Use robustness object from validation service if available, otherwise calculate
  const robustnessScore =
    validationResults.robustness?.score ?? validationResults.robustnessScore ?? 0
  const robustnessGrade =
    validationResults.robustness?.grade ?? getRobustnessGrade(robustnessScore).grade
  const gradeInfo = getRobustnessGrade(robustnessScore)

  return (
    <div className="validation-tab">
      {/* Visual Timeline */}
      <div className="validation-timeline-section">
        <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
          <WalkForwardTimeline
            validationResults={
              validationResults.robustness
                ? validationResults
                : {
                    inSample: validationResults.inSample,
                    outOfSample: validationResults.outOfSample,
                    robustness: {
                      score: robustnessScore,
                      grade: robustnessGrade,
                      returnDegradation:
                        validationResults.inSample?.metrics?.totalReturn &&
                        validationResults.outOfSample?.metrics?.totalReturn
                          ? ((validationResults.inSample.metrics.totalReturn -
                              validationResults.outOfSample.metrics.totalReturn) /
                              Math.abs(validationResults.inSample.metrics.totalReturn || 1)) *
                            100
                          : 0,
                      sharpeDegradation:
                        validationResults.inSample?.metrics?.sharpeRatio &&
                        validationResults.outOfSample?.metrics?.sharpeRatio
                          ? ((validationResults.inSample.metrics.sharpeRatio -
                              validationResults.outOfSample.metrics.sharpeRatio) /
                              Math.abs(validationResults.inSample.metrics.sharpeRatio || 1)) *
                            100
                          : 0,
                      comparison: {
                        inSampleReturn: validationResults.inSample?.metrics?.totalReturn,
                        outOfSampleReturn: validationResults.outOfSample?.metrics?.totalReturn,
                        inSampleSharpe: validationResults.inSample?.metrics?.sharpeRatio,
                        outOfSampleSharpe: validationResults.outOfSample?.metrics?.sharpeRatio,
                      },
                    },
                  }
            }
            height={140}
          />
        </Suspense>
      </div>

      <div className="validation-header">
        <div className="robustness-score">
          <div
            className="score-circle"
            style={{
              borderColor: gradeInfo.color,
            }}
          >
            <span className="score-grade">{robustnessGrade}</span>
            <span className="score-value">{Math.round(robustnessScore)}</span>
          </div>
          <div className="score-label">Robustness Score</div>
        </div>

        {validationResults.warnings?.length > 0 && (
          <div className="validation-warnings">
            {validationResults.warnings.map((warning, i) => (
              <div key={i} className={`warning-card ${warning.level || ''}`}>
                <AlertTriangle size={16} />
                <span>{typeof warning === 'string' ? warning : warning.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="validation-comparison">
        <h4>In-Sample vs Out-of-Sample</h4>
        <div className="comparison-table">
          <div className="comparison-header">
            <span>Metric</span>
            <span>In-Sample ({Math.round(inSampleRatio * 100)}%)</span>
            <span>Out-of-Sample ({Math.round((1 - inSampleRatio) * 100)}%)</span>
            <span>Degradation</span>
          </div>
          {validationResults.inSample && validationResults.outOfSample && (
            <>
              <div className="comparison-row">
                <span>Total Return</span>
                <span>{validationResults.inSample.metrics?.totalReturn?.toFixed(2)}%</span>
                <span>{validationResults.outOfSample.metrics?.totalReturn?.toFixed(2)}%</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.totalReturn <
                    validationResults.inSample.metrics?.totalReturn
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    ((validationResults.outOfSample.metrics?.totalReturn -
                      validationResults.inSample.metrics?.totalReturn) /
                      Math.abs(validationResults.inSample.metrics?.totalReturn || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Sharpe Ratio</span>
                <span>{validationResults.inSample.metrics?.sharpeRatio}</span>
                <span>{validationResults.outOfSample.metrics?.sharpeRatio}</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.sharpeRatio <
                    validationResults.inSample.metrics?.sharpeRatio
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    ((validationResults.outOfSample.metrics?.sharpeRatio -
                      validationResults.inSample.metrics?.sharpeRatio) /
                      Math.abs(validationResults.inSample.metrics?.sharpeRatio || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Win Rate</span>
                <span>{validationResults.inSample.metrics?.winRate}%</span>
                <span>{validationResults.outOfSample.metrics?.winRate}%</span>
                <span
                  className={
                    validationResults.outOfSample.metrics?.winRate <
                    validationResults.inSample.metrics?.winRate
                      ? 'negative'
                      : 'positive'
                  }
                >
                  {(
                    validationResults.outOfSample.metrics?.winRate -
                    validationResults.inSample.metrics?.winRate
                  ).toFixed(1)}
                  pp
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
})
