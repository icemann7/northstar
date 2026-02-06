import { Suspense, lazy, memo } from 'react'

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
      <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
        <BlackLittermanChart
          blackLittermanData={blackLittermanAnalysis}
          assetNames={selectedSymbols}
          height={450}
        />
      </Suspense>
    </div>
  )
})
