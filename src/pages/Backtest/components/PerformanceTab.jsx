import { Suspense, lazy, memo, useMemo } from 'react'
import { BarChart2, X } from 'lucide-react'
import { BENCHMARKS } from '../../../services/backtest/benchmark'
import InteractiveEquityCurve from '../../../components/Backtest/InteractiveEquityCurve'
import DrawdownChart from '../../../components/Backtest/DrawdownChart'
import { ChartSyncProvider } from '../../../components/Backtest/ChartSyncProvider'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'

const CandlestickChart = lazy(() => import('../../../components/Backtest/CandlestickChart'))

/**
 * PerformanceTab - Charts and performance visualization
 */
export const PerformanceTab = memo(function PerformanceTab({
  results,
  rawResults,
  capital,
  selectedSymbols,
  enableBenchmark,
  benchmark,
  benchmarkResults,
  showCandlestickChart,
  selectedPriceChartSymbol,
  setShowCandlestickChart,
  setSelectedPriceChartSymbol,
}) {
  // DRY: extract repeated symbol expression
  const activeSymbol = selectedPriceChartSymbol || selectedSymbols[0]

  // Memoize filtered trades to prevent new array reference each render
  const filteredTrades = useMemo(
    () => (rawResults?.trades || []).filter(t => t.symbol === activeSymbol),
    [rawResults?.trades, activeSymbol]
  )

  return (
    <div className="performance-tab">
      <ChartSyncProvider>
        {/* Candlestick Price Chart */}
        {showCandlestickChart && rawResults?.ohlcvData && (
          <div className="chart-section candlestick-section">
            <div className="chart-section-header">
              <h4>Price Action</h4>
              <div className="chart-controls-inline">
                {selectedSymbols.length > 1 && (
                  <select
                    value={activeSymbol}
                    onChange={e => setSelectedPriceChartSymbol(e.target.value)}
                    className="symbol-select"
                    aria-label="Select symbol for price chart"
                  >
                    {selectedSymbols.map(sym => (
                      <option key={sym} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="chart-toggle-btn"
                  onClick={() => setShowCandlestickChart(false)}
                  title="Hide price chart"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <Suspense fallback={<div className="chart-loading">Loading chart...</div>}>
              <CandlestickChart
                ohlcvData={rawResults.ohlcvData[activeSymbol] || []}
                trades={filteredTrades}
                symbol={activeSymbol}
                height={350}
                showVolume={true}
                showTradeMarkers={true}
                indicators={rawResults?.indicatorData?.[activeSymbol]}
              />
            </Suspense>
          </div>
        )}

        {/* Toggle to show candlestick chart if hidden */}
        {!showCandlestickChart && (
          <button className="show-chart-btn" onClick={() => setShowCandlestickChart(true)}>
            <BarChart2 size={14} />
            Show Price Chart
          </button>
        )}

        {/* Interactive Equity Curve */}
        <div className="chart-section">
          <InteractiveEquityCurve
            equityCurve={results.equityCurve}
            equityWithDates={results.equityWithDates}
            trades={rawResults?.trades || []}
            benchmarkEquity={benchmarkResults?.benchmarkEquity || null}
            initialCapital={parseFloat(capital) || 10000}
            showDrawdown={true}
            showTradeMarkers={true}
            showBenchmark={enableBenchmark && !!benchmarkResults}
            height={320}
          />
        </div>
      </ChartSyncProvider>

      {/* Drawdown Duration Chart */}
      <div className="chart-section">
        <h4>Drawdown Analysis</h4>
        <DrawdownChart
          equityWithDates={results.equityWithDates}
          initialCapital={parseFloat(capital) || 10000}
          height={200}
        />
      </div>

      {/* Benchmark Comparison Card */}
      {benchmarkResults?.comparison && (
        <div className="chart-section benchmark-comparison">
          <h4>vs {BENCHMARKS[benchmark]?.name}</h4>
          <p className="benchmark-context-text">
            {benchmarkResults.comparison.outperformedReturn
              ? `Your strategy beat ${BENCHMARKS[benchmark]?.name} by ${Math.abs(benchmarkResults.comparison.excessReturn).toFixed(2)}% - active management added value.`
              : `Buy-and-hold ${BENCHMARKS[benchmark]?.name} would have returned ${Math.abs(benchmarkResults.comparison.excessReturn).toFixed(2)}% more than your strategy.`}
          </p>
          <div className="comparison-metrics">
            <div
              className={`comparison-metric ${benchmarkResults.comparison.outperformedReturn ? 'positive' : 'negative'}`}
            >
              <span className="comparison-label">Excess Return</span>
              <span className="comparison-value">
                {benchmarkResults.comparison.excessReturn >= 0 ? '+' : ''}
                {benchmarkResults.comparison.excessReturn.toFixed(2)}%
              </span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Alpha <InfoTooltip termKey="alpha" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.alpha}%</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Beta <InfoTooltip termKey="beta" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.beta}</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Correlation <InfoTooltip termKey="correlation" position="top" />
              </span>
              <span className="comparison-value">{benchmarkResults.comparison.correlation}</span>
            </div>
            <div className="comparison-metric">
              <span className="comparison-label">
                Info Ratio <InfoTooltip termKey="informationRatio" position="top" />
              </span>
              <span className="comparison-value">
                {benchmarkResults.comparison.informationRatio}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Returns */}
      <div className="chart-section">
        <h4>Monthly Returns</h4>
        <div className="monthly-returns">
          {results.monthlyReturns.map((ret, i) => (
            <div key={i} className="monthly-bar-container">
              <div
                className={`monthly-bar ${ret >= 0 ? 'positive' : 'negative'}`}
                style={{ height: `${Math.abs(ret) * 8}px` }}
              />
              <span className="monthly-label">
                {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
