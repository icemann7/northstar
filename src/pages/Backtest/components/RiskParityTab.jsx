import { Suspense, lazy, memo } from 'react'

const RiskParityChart = lazy(() => import('../../../components/Backtest/RiskParityChart'))

/**
 * RiskParityTab - Risk parity allocation analysis
 */
export const RiskParityTab = memo(function RiskParityTab({ riskParityAnalysis, selectedSymbols }) {
  return (
    <div className="risk-parity-tab">
      <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
        <RiskParityChart riskParityAnalysis={riskParityAnalysis} assetNames={selectedSymbols} />
      </Suspense>
    </div>
  )
})
