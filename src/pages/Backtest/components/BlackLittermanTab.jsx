import { Suspense, lazy, memo } from 'react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'

const BlackLittermanChart = lazy(() => import('../../../components/Backtest/BlackLittermanChart'))

/**
 * BlackLittermanTab - Black-Litterman portfolio optimization
 */
export const BlackLittermanTab = memo(function BlackLittermanTab({
  blackLittermanAnalysis,
  selectedSymbols,
}) {
  return (
    <div className="black-litterman-tab">
      <TabErrorBoundary
        tabName="Black-Litterman"
        fallback={<ChartErrorFallback name="Black-Litterman" />}
      >
        <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
          <BlackLittermanChart
            blackLittermanData={blackLittermanAnalysis}
            assetNames={selectedSymbols}
            height={450}
          />
        </Suspense>
      </TabErrorBoundary>
    </div>
  )
})
