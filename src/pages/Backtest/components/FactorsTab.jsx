import { Suspense, lazy, memo } from 'react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'

const FactorAnalysisChart = lazy(() => import('../../../components/Backtest/FactorAnalysisChart'))

/**
 * FactorsTab - Fama-French factor analysis results
 */
export const FactorsTab = memo(function FactorsTab({ factorAnalysis }) {
  return (
    <div className="factors-tab">
      <TabErrorBoundary
        tabName="Factor Analysis"
        fallback={<ChartErrorFallback name="Factor Analysis" />}
      >
        <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
          <FactorAnalysisChart factorAnalysis={factorAnalysis} />
        </Suspense>
      </TabErrorBoundary>
    </div>
  )
})
