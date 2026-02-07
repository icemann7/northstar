import { Suspense, lazy, memo } from 'react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'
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

  // Resolve metrics from either flat or nested structure
  // validation.js returns: { inSample: { period, results }, ... }
  // results.metrics holds the actual metrics
  const isMetrics =
    validationResults.inSample?.results?.metrics || validationResults.inSample?.metrics
  const oosMetrics =
    validationResults.outOfSample?.results?.metrics || validationResults.outOfSample?.metrics

  return (
    <div className="validation-tab">
      {/* Visual Timeline */}
      <div className="validation-timeline-section">
        <TabErrorBoundary
          tabName="Walk-Forward Timeline"
          fallback={<ChartErrorFallback name="Walk-Forward Timeline" />}
        >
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
                          isMetrics?.totalReturn && oosMetrics?.totalReturn
                            ? ((isMetrics.totalReturn - oosMetrics.totalReturn) /
                                Math.abs(isMetrics.totalReturn || 1)) *
                              100
                            : 0,
                        sharpeDegradation:
                          isMetrics?.sharpeRatio && oosMetrics?.sharpeRatio
                            ? ((isMetrics.sharpeRatio - oosMetrics.sharpeRatio) /
                                Math.abs(isMetrics.sharpeRatio || 1)) *
                              100
                            : 0,
                        comparison: {
                          inSampleReturn: isMetrics?.totalReturn,
                          outOfSampleReturn: oosMetrics?.totalReturn,
                          inSampleSharpe: isMetrics?.sharpeRatio,
                          outOfSampleSharpe: oosMetrics?.sharpeRatio,
                        },
                      },
                    }
              }
              height={140}
            />
          </Suspense>
        </TabErrorBoundary>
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
          {isMetrics && oosMetrics && (
            <>
              <div className="comparison-row">
                <span>Total Return</span>
                <span>{isMetrics.totalReturn?.toFixed(2)}%</span>
                <span>{oosMetrics.totalReturn?.toFixed(2)}%</span>
                <span
                  className={
                    oosMetrics.totalReturn < isMetrics.totalReturn ? 'negative' : 'positive'
                  }
                >
                  {(
                    ((oosMetrics.totalReturn - isMetrics.totalReturn) /
                      Math.abs(isMetrics.totalReturn || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Sharpe Ratio</span>
                <span>{isMetrics.sharpeRatio}</span>
                <span>{oosMetrics.sharpeRatio}</span>
                <span
                  className={
                    oosMetrics.sharpeRatio < isMetrics.sharpeRatio ? 'negative' : 'positive'
                  }
                >
                  {(
                    ((oosMetrics.sharpeRatio - isMetrics.sharpeRatio) /
                      Math.abs(isMetrics.sharpeRatio || 1)) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </div>
              <div className="comparison-row">
                <span>Win Rate</span>
                <span>{isMetrics.winRate}%</span>
                <span>{oosMetrics.winRate}%</span>
                <span className={oosMetrics.winRate < isMetrics.winRate ? 'negative' : 'positive'}>
                  {(oosMetrics.winRate - isMetrics.winRate).toFixed(1)}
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
