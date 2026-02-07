import { useEffect, useRef, useCallback } from 'react'
import { createChart, CrosshairMode } from 'lightweight-charts'
import { TrendingUp, TrendingDown } from 'lucide-react'

/**
 * Resolve a CSS variable to its computed value
 */
function resolveCssVar(cssVar, fallback = '#888888') {
  const style = getComputedStyle(document.documentElement)
  const varName = cssVar.replace(/^var\(/, '').replace(/\)$/, '')
  return style.getPropertyValue(varName).trim() || fallback
}

/**
 * LightweightEquityCurve - Professional equity curve using TradingView lightweight-charts
 * Replaces the old SVG-based InteractiveEquityCurve with a responsive, zoomable chart
 */
export default function LightweightEquityCurve({
  equityCurve,
  equityWithDates,
  benchmarkEquity = null,
  initialCapital = 10000,
  showBenchmark = true,
  height = 320,
}) {
  const chartContainerRef = useRef(null)
  const chartRef = useRef(null)

  const buildChart = useCallback(() => {
    if (!chartContainerRef.current || !equityWithDates || equityWithDates.length === 0) return

    // Clean up previous chart
    if (chartRef.current) {
      chartRef.current.remove()
      chartRef.current = null
    }

    const textColor = resolveCssVar('--text-secondary', '#9ca3af')
    const gridColor = resolveCssVar('--border-subtle', '#374151')
    const crosshairColor = resolveCssVar('--text-muted', '#6b7280')
    const labelBgColor = resolveCssVar('--bg-tertiary', '#1f2937')
    const borderColor = resolveCssVar('--border-subtle', '#374151')
    const positiveColor = resolveCssVar('--accent-green', '#3fb950')
    const negativeColor = resolveCssVar('--accent-red', '#f85149')

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height,
      layout: {
        background: { type: 'solid', color: 'transparent' },
        textColor,
        fontSize: 12,
      },
      grid: {
        vertLines: { color: gridColor, style: 1 },
        horzLines: { color: gridColor, style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: crosshairColor,
          width: 1,
          style: 2,
          labelBackgroundColor: labelBgColor,
        },
        horzLine: {
          color: crosshairColor,
          width: 1,
          style: 2,
          labelBackgroundColor: labelBgColor,
        },
      },
      rightPriceScale: {
        borderColor,
        scaleMargins: { top: 0.05, bottom: 0.05 },
      },
      localization: {
        priceFormatter: price => {
          if (price >= 1000000) return `$${(price / 1000000).toFixed(1)}M`
          if (price >= 1000)
            return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
          return `$${price.toFixed(2)}`
        },
      },
      timeScale: {
        borderColor,
        timeVisible: false,
        secondsVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      watermark: { visible: false },
    })

    chartRef.current = chart

    // Determine if strategy is positive
    const finalValue =
      equityWithDates[equityWithDates.length - 1]?.value ??
      equityCurve?.[equityCurve.length - 1] ??
      initialCapital
    const isPositive = finalValue >= initialCapital
    const lineColor = isPositive ? positiveColor : negativeColor

    // Build date-value pairs sorted by date
    const equityData = equityWithDates
      .map(d => ({
        time: d.date, // 'YYYY-MM-DD'
        value: d.value,
      }))
      .filter(d => d.time && d.value != null)
      .sort((a, b) => a.time.localeCompare(b.time))

    // Area series for equity curve
    const areaSeries = chart.addAreaSeries({
      lineColor,
      topColor: isPositive ? `${positiveColor}40` : `${negativeColor}40`,
      bottomColor: isPositive ? `${positiveColor}05` : `${negativeColor}05`,
      lineWidth: 2,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      priceLineVisible: false,
      lastValueVisible: true,
    })
    areaSeries.setData(equityData)

    // Initial capital reference line
    areaSeries.createPriceLine({
      price: initialCapital,
      color: crosshairColor,
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: true,
      title: 'Initial',
    })

    // Benchmark as dashed line series
    if (
      showBenchmark &&
      benchmarkEquity &&
      benchmarkEquity.length > 0 &&
      equityWithDates.length > 0
    ) {
      const benchSeries = chart.addLineSeries({
        color: textColor,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        crosshairMarkerVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
        title: 'Benchmark',
      })

      // Build benchmark data using equityWithDates dates
      const benchData = equityWithDates
        .map((d, i) => ({
          time: d.date,
          value: benchmarkEquity[i],
        }))
        .filter(d => d.time && d.value != null)
        .sort((a, b) => a.time.localeCompare(b.time))

      if (benchData.length > 0) {
        benchSeries.setData(benchData)
      }
    }

    // Fit and handle resize
    chart.timeScale().fitContent()

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        })
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }
    }
  }, [equityCurve, equityWithDates, benchmarkEquity, initialCapital, showBenchmark, height])

  useEffect(() => {
    return buildChart()
  }, [buildChart])

  if (!equityCurve || equityCurve.length === 0) {
    return (
      <div className="interactive-equity-curve empty">
        <p>No equity data available</p>
      </div>
    )
  }

  const totalReturn =
    ((equityCurve[equityCurve.length - 1] - initialCapital) / initialCapital) * 100
  const isPositive = totalReturn >= 0

  return (
    <div className="interactive-equity-curve">
      <div className="equity-chart-header">
        <div className="chart-title">
          <span>Portfolio Value</span>
          <span className={`total-return ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {isPositive ? '+' : ''}
            {totalReturn.toFixed(2)}%
          </span>
        </div>
      </div>
      <div ref={chartContainerRef} style={{ width: '100%', height: `${height}px` }} />
      <div className="equity-legend">
        <span className="legend-item">
          <span
            className="legend-color"
            style={{ background: isPositive ? 'var(--accent-green)' : 'var(--accent-red)' }}
          />
          Strategy
        </span>
        {showBenchmark && benchmarkEquity && (
          <span className="legend-item">
            <span className="legend-color dashed" style={{ background: 'var(--text-muted)' }} />
            Benchmark
          </span>
        )}
      </div>
    </div>
  )
}
