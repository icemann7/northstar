import { Suspense, lazy, memo } from 'react'

const FactorAnalysisChart = lazy(() => import('../../../components/Backtest/FactorAnalysisChart'))

/**
 * FactorsTab - Fama-French factor analysis results
 */
export const FactorsTab = memo(function FactorsTab({ factorAnalysis }) {
  return (
    <div className="factors-tab">
      <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
        <FactorAnalysisChart factorAnalysis={factorAnalysis} />
      </Suspense>
    </div>
  )
})
