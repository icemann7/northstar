import { Suspense, lazy, memo } from 'react'
import TabErrorBoundary from '../../../components/common/TabErrorBoundary'
import ChartErrorFallback from '../../../components/common/ChartErrorFallback'

const RiskParityChart = lazy(() => import('../../../components/Backtest/RiskParityChart'))

/**
 * RiskParityTab - Risk parity allocation analysis
 */
export const RiskParityTab = memo(function RiskParityTab({ riskParityAnalysis, selectedSymbols }) {
  return (
    <div className="risk-parity-tab">
      <TabErrorBoundary tabName="Risk Parity" fallback={<ChartErrorFallback name="Risk Parity" />}>
        <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
          <RiskParityChart riskParityAnalysis={riskParityAnalysis} assetNames={selectedSymbols} />
        </Suspense>
      </TabErrorBoundary>
    </div>
  )
})
