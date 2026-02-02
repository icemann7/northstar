import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { createChart, CrosshairMode } from 'lightweight-charts'
import {
  TrendingUp,
  TrendingDown,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minus,
  Type,
  Trash2,
  MousePointer,
} from 'lucide-react'

// Alias TrendingUp as TrendLine for annotation tool
const TrendLine = TrendingUp

// Annotation tool types
const ANNOTATION_TOOLS = {
  NONE: 'none',
  HORIZONTAL_LINE: 'horizontalLine',
  TREND_LINE: 'trendLine',
  TEXT: 'text',
}

// Chart timeframe options
const CHART_TIMEFRAMES = [
  { value: '1W', label: '1W', days: 7 },
  { value: '1M', label: '1M', days: 30 },
  { value: '3M', label: '3M', days: 90 },
  { value: '6M', label: '6M', days: 180 },
  { value: '1Y', label: '1Y', days: 365 },
  { value: 'ALL', label: 'ALL', days: null },
]

/**
 * Get chart colors from CSS variables (supports colorblind mode)
 */
function getChartColors() {
  const style = getComputedStyle(document.documentElement)
  return {
    candleUp: style.getPropertyValue('--chart-candle-up').trim() || '#26a69a',
    candleDown: style.getPropertyValue('--chart-candle-down').trim() || '#ef5350',
    buyMarker: style.getPropertyValue('--chart-buy').trim() || '#00d4ff',
    sellMarker: style.getPropertyValue('--chart-sell').trim() || '#ff6b9d',
    positive: style.getPropertyValue('--chart-positive').trim() || '#3fb950',
    negative: style.getPropertyValue('--chart-negative').trim() || '#f85149',
  }
}

/**
 * Interactive Candlestick Chart Component
 * Uses TradingView Lightweight Charts for professional OHLC visualization
 * with trade markers and crosshair sync capability
 */
export default function CandlestickChart({
  ohlcvData = [],
  trades = [],
  symbol = '',
  height = 400,
  showVolume = true,
  showTradeMarkers = true,
  onCrosshairMove = null,
  syncedTime = null,
}) {
  const chartContainerRef = useRef(null)
  const chartRef = useRef(null)
  const candlestickSeriesRef = useRef(null)
  const volumeSeriesRef = useRef(null)
  // buyMarkersRef and sellMarkersRef available for future marker management
  const _buyMarkersRef = useRef(null)
  const _sellMarkersRef = useRef(null)
  const priceLinesRef = useRef([])
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [hoveredData, setHoveredData] = useState(null)

  // Annotation state
  const [activeTool, setActiveTool] = useState(ANNOTATION_TOOLS.NONE)
  const [annotations, setAnnotations] = useState(() => {
    const saved = localStorage.getItem(`chart-annotations-${symbol}`)
    return saved ? JSON.parse(saved) : []
  })
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawStart, setDrawStart] = useState(null)

  // Timeframe state
  const [selectedTimeframe, setSelectedTimeframe] = useState('ALL')

  // Filter data by timeframe
  const filteredData = useMemo(() => {
    if (selectedTimeframe === 'ALL' || ohlcvData.length === 0) {
      return ohlcvData
    }

    const tf = CHART_TIMEFRAMES.find(t => t.value === selectedTimeframe)
    if (!tf || !tf.days) return ohlcvData

    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - tf.days)
    const cutoffStr = cutoffDate.toISOString().split('T')[0]

    return ohlcvData.filter(bar => bar.date >= cutoffStr)
  }, [ohlcvData, selectedTimeframe])

  // Filter trades by timeframe
  const filteredTrades = useMemo(() => {
    if (selectedTimeframe === 'ALL' || trades.length === 0) {
      return trades
    }

    const tf = CHART_TIMEFRAMES.find(t => t.value === selectedTimeframe)
    if (!tf || !tf.days) return trades

    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - tf.days)
    const cutoffStr = cutoffDate.toISOString().split('T')[0]

    return trades.filter(trade => {
      const tradeDate = trade.executionDate || trade.date
      return tradeDate >= cutoffStr
    })
  }, [trades, selectedTimeframe])

  // Format OHLCV data for lightweight-charts
  const formatCandlestickData = useCallback(data => {
    return data
      .map(bar => ({
        time: bar.date, // expects 'YYYY-MM-DD' format
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      }))
      .sort((a, b) => a.time.localeCompare(b.time))
  }, [])

  // Format volume data
  const formatVolumeData = useCallback(data => {
    return data
      .map(bar => ({
        time: bar.date,
        value: bar.volume,
        color: bar.close >= bar.open ? 'rgba(38, 166, 154, 0.5)' : 'rgba(239, 83, 80, 0.5)',
      }))
      .sort((a, b) => a.time.localeCompare(b.time))
  }, [])

  // Create trade markers
  const createTradeMarkers = useCallback((tradesList, priceData, colors) => {
    const buyMarkers = []
    const sellMarkers = []

    tradesList.forEach(trade => {
      const tradeDate = trade.executionDate || trade.date
      if (!tradeDate) return

      // Find the price bar for this trade date
      const priceBar = priceData.find(bar => bar.date === tradeDate)
      if (!priceBar) return

      // Get trade price with fallbacks
      const tradePrice = trade.price || trade.executionPrice || priceBar?.close || 0
      const tradeQty = trade.quantity || trade.shares || 0

      const marker = {
        time: tradeDate,
        position: trade.type === 'BUY' ? 'belowBar' : 'aboveBar',
        // Use colors from CSS variables (supports colorblind mode)
        color: trade.type === 'BUY' ? colors.buyMarker : colors.sellMarker,
        shape: trade.type === 'BUY' ? 'arrowUp' : 'arrowDown',
        size: 2, // Larger markers for visibility
        text: `${trade.type} ${tradeQty > 0 ? tradeQty.toFixed(0) : ''} @ $${tradePrice.toFixed(2)}`,
      }

      if (trade.type === 'BUY') {
        buyMarkers.push(marker)
      } else {
        sellMarkers.push(marker)
      }
    })

    return { buyMarkers, sellMarkers }
  }, [])

  // Initialize chart
  useEffect(() => {
    if (!chartContainerRef.current || filteredData.length === 0) return

    // Clean up previous chart
    if (chartRef.current) {
      chartRef.current.remove()
      chartRef.current = null
    }

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: height,
      layout: {
        background: { type: 'solid', color: 'transparent' },
        textColor: 'var(--text-secondary)',
        fontSize: 12,
      },
      grid: {
        vertLines: { color: 'var(--border-subtle)', style: 1 },
        horzLines: { color: 'var(--border-subtle)', style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'var(--text-muted)',
          width: 1,
          style: 2,
          labelBackgroundColor: 'var(--bg-tertiary)',
        },
        horzLine: {
          color: 'var(--text-muted)',
          width: 1,
          style: 2,
          labelBackgroundColor: 'var(--bg-tertiary)',
        },
      },
      rightPriceScale: {
        borderColor: 'var(--border-subtle)',
        scaleMargins: {
          top: 0.1,
          bottom: showVolume ? 0.25 : 0.1,
        },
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
        borderColor: 'var(--border-subtle)',
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    })

    chartRef.current = chart

    // Get colors from CSS variables (supports colorblind mode)
    const colors = getChartColors()

    // Add candlestick series
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: colors.candleUp,
      downColor: colors.candleDown,
      borderDownColor: colors.candleDown,
      borderUpColor: colors.candleUp,
      wickDownColor: colors.candleDown,
      wickUpColor: colors.candleUp,
    })

    const formattedCandles = formatCandlestickData(filteredData)
    candlestickSeries.setData(formattedCandles)
    candlestickSeriesRef.current = candlestickSeries

    // Add volume series if enabled
    if (showVolume) {
      const volumeSeries = chart.addHistogramSeries({
        priceFormat: {
          type: 'volume',
        },
        priceScaleId: 'volume',
        scaleMargins: {
          top: 0.8,
          bottom: 0,
        },
      })

      chart.priceScale('volume').applyOptions({
        scaleMargins: {
          top: 0.8,
          bottom: 0,
        },
      })

      const formattedVolume = formatVolumeData(filteredData)
      volumeSeries.setData(formattedVolume)
      volumeSeriesRef.current = volumeSeries
    }

    // Add trade markers
    if (showTradeMarkers && filteredTrades.length > 0) {
      const { buyMarkers, sellMarkers } = createTradeMarkers(filteredTrades, filteredData, colors)
      const allMarkers = [...buyMarkers, ...sellMarkers].sort((a, b) =>
        a.time.localeCompare(b.time)
      )
      candlestickSeries.setMarkers(allMarkers)
    }

    // Handle crosshair move for sync
    chart.subscribeCrosshairMove(param => {
      if (param.time && onCrosshairMove) {
        onCrosshairMove(param.time)
      }

      if (param.point && param.seriesData) {
        const candleData = param.seriesData.get(candlestickSeries)
        if (candleData) {
          setHoveredData({
            time: param.time,
            open: candleData.open,
            high: candleData.high,
            low: candleData.low,
            close: candleData.close,
            change: (((candleData.close - candleData.open) / candleData.open) * 100).toFixed(2),
          })
        }
      } else {
        setHoveredData(null)
      }
    })

    // Handle resize
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        })
      }
    }

    window.addEventListener('resize', handleResize)

    // Fit content
    chart.timeScale().fitContent()

    return () => {
      window.removeEventListener('resize', handleResize)
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }
    }
  }, [
    filteredData,
    filteredTrades,
    height,
    showVolume,
    showTradeMarkers,
    formatCandlestickData,
    formatVolumeData,
    createTradeMarkers,
    onCrosshairMove,
  ])

  // Handle synced time from external source
  useEffect(() => {
    if (syncedTime && chartRef.current) {
      chartRef.current.timeScale().scrollToPosition(-1, false)
    }
  }, [syncedTime])

  // Zoom controls
  const handleZoomIn = () => {
    if (chartRef.current) {
      const timeScale = chartRef.current.timeScale()
      const visibleRange = timeScale.getVisibleLogicalRange()
      if (visibleRange) {
        const newRange = {
          from: visibleRange.from + (visibleRange.to - visibleRange.from) * 0.25,
          to: visibleRange.to - (visibleRange.to - visibleRange.from) * 0.25,
        }
        timeScale.setVisibleLogicalRange(newRange)
      }
    }
  }

  const handleZoomOut = () => {
    if (chartRef.current) {
      const timeScale = chartRef.current.timeScale()
      const visibleRange = timeScale.getVisibleLogicalRange()
      if (visibleRange) {
        const rangeSize = visibleRange.to - visibleRange.from
        const newRange = {
          from: Math.max(0, visibleRange.from - rangeSize * 0.5),
          to: visibleRange.to + rangeSize * 0.5,
        }
        timeScale.setVisibleLogicalRange(newRange)
      }
    }
  }

  const handleReset = () => {
    if (chartRef.current) {
      chartRef.current.timeScale().fitContent()
    }
  }

  const handleFullscreen = () => {
    setIsFullscreen(!isFullscreen)
  }

  // Save annotations to localStorage
  useEffect(() => {
    if (symbol) {
      localStorage.setItem(`chart-annotations-${symbol}`, JSON.stringify(annotations))
    }
  }, [annotations, symbol])

  // Apply horizontal line annotations to the chart
  useEffect(() => {
    if (!candlestickSeriesRef.current) return

    // Remove existing price lines
    priceLinesRef.current.forEach(line => {
      try {
        candlestickSeriesRef.current.removePriceLine(line)
      } catch (_e) {
        // Line may already be removed
      }
    })
    priceLinesRef.current = []

    // Add new price lines from annotations
    annotations
      .filter(a => a.type === ANNOTATION_TOOLS.HORIZONTAL_LINE)
      .forEach(annotation => {
        const line = candlestickSeriesRef.current.createPriceLine({
          price: annotation.price,
          color: annotation.color || '#58a6ff',
          lineWidth: 2,
          lineStyle: 0, // Solid
          axisLabelVisible: true,
          title: annotation.label || '',
        })
        priceLinesRef.current.push(line)
      })
  }, [annotations])

  // Handle chart click for annotations
  const handleChartClick = useCallback(
    param => {
      if (activeTool === ANNOTATION_TOOLS.NONE || !param.point) return

      const chart = chartRef.current
      const series = candlestickSeriesRef.current
      if (!chart || !series) return

      // Get price at click point
      const price = series.coordinateToPrice(param.point.y)
      const time = param.time

      if (activeTool === ANNOTATION_TOOLS.HORIZONTAL_LINE && price) {
        const newAnnotation = {
          id: Date.now(),
          type: ANNOTATION_TOOLS.HORIZONTAL_LINE,
          price: price,
          color: '#58a6ff',
          label: `$${price.toFixed(2)}`,
        }
        setAnnotations(prev => [...prev, newAnnotation])
        setActiveTool(ANNOTATION_TOOLS.NONE)
      } else if (activeTool === ANNOTATION_TOOLS.TREND_LINE) {
        if (!isDrawing) {
          setIsDrawing(true)
          setDrawStart({ time, price, x: param.point.x, y: param.point.y })
        } else {
          // Complete trend line
          const newAnnotation = {
            id: Date.now(),
            type: ANNOTATION_TOOLS.TREND_LINE,
            startTime: drawStart.time,
            startPrice: drawStart.price,
            endTime: time,
            endPrice: price,
            color: '#a371f7',
          }
          setAnnotations(prev => [...prev, newAnnotation])
          setIsDrawing(false)
          setDrawStart(null)
          setActiveTool(ANNOTATION_TOOLS.NONE)
        }
      } else if (activeTool === ANNOTATION_TOOLS.TEXT && time && price) {
        const text = prompt('Enter annotation text:')
        if (text) {
          const newAnnotation = {
            id: Date.now(),
            type: ANNOTATION_TOOLS.TEXT,
            time: time,
            price: price,
            text: text,
            color: '#d29922',
          }
          setAnnotations(prev => [...prev, newAnnotation])
        }
        setActiveTool(ANNOTATION_TOOLS.NONE)
      }
    },
    [activeTool, isDrawing, drawStart]
  )

  // Subscribe to chart clicks
  useEffect(() => {
    if (!chartRef.current) return
    chartRef.current.subscribeClick(handleChartClick)
    return () => {
      if (chartRef.current) {
        chartRef.current.unsubscribeClick(handleChartClick)
      }
    }
  }, [handleChartClick])

  // Clear all annotations
  const handleClearAnnotations = () => {
    setAnnotations([])
    setActiveTool(ANNOTATION_TOOLS.NONE)
    setIsDrawing(false)
    setDrawStart(null)
  }

  // Remove a specific annotation - available for future annotation management UI
  const _removeAnnotation = id => {
    setAnnotations(prev => prev.filter(a => a.id !== id))
  }

  // Calculate summary stats (using filtered data)
  const summaryStats =
    filteredData.length > 0
      ? {
          latestClose: filteredData[filteredData.length - 1]?.close,
          periodHigh: Math.max(...filteredData.map(d => d.high)),
          periodLow: Math.min(...filteredData.map(d => d.low)),
          periodChange: (
            ((filteredData[filteredData.length - 1]?.close - filteredData[0]?.open) /
              filteredData[0]?.open) *
            100
          ).toFixed(2),
        }
      : null

  if (filteredData.length === 0) {
    return (
      <div className="candlestick-chart empty">
        <p>No price data available</p>
      </div>
    )
  }

  const isPositive = summaryStats && parseFloat(summaryStats.periodChange) >= 0

  return (
    <div className={`candlestick-chart ${isFullscreen ? 'fullscreen' : ''}`}>
      {/* Chart Header */}
      <div className="candlestick-header">
        <div className="chart-title">
          <span className="symbol-name">{symbol}</span>
          {summaryStats && (
            <span className={`price-change ${isPositive ? 'positive' : 'negative'}`}>
              {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {isPositive ? '+' : ''}
              {summaryStats.periodChange}%
            </span>
          )}
        </div>

        {/* Timeframe Selector */}
        <div className="timeframe-selector">
          {CHART_TIMEFRAMES.map(tf => (
            <button
              key={tf.value}
              className={`timeframe-btn ${selectedTimeframe === tf.value ? 'active' : ''}`}
              onClick={() => setSelectedTimeframe(tf.value)}
            >
              {tf.label}
            </button>
          ))}
        </div>

        {/* OHLC Display on Hover */}
        {hoveredData && (
          <div className="ohlc-display">
            <span className="ohlc-item">
              O: <strong>${hoveredData.open.toFixed(2)}</strong>
            </span>
            <span className="ohlc-item">
              H: <strong>${hoveredData.high.toFixed(2)}</strong>
            </span>
            <span className="ohlc-item">
              L: <strong>${hoveredData.low.toFixed(2)}</strong>
            </span>
            <span className="ohlc-item">
              C: <strong>${hoveredData.close.toFixed(2)}</strong>
            </span>
            <span
              className={`ohlc-item ${parseFloat(hoveredData.change) >= 0 ? 'positive' : 'negative'}`}
            >
              {parseFloat(hoveredData.change) >= 0 ? '+' : ''}
              {hoveredData.change}%
            </span>
          </div>
        )}

        <div className="chart-controls">
          {/* Annotation Tools */}
          <div className="annotation-tools">
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.NONE)}
              className={activeTool === ANNOTATION_TOOLS.NONE ? 'active' : ''}
              title="Select (Cancel drawing)"
              aria-label="Select tool - cancel drawing"
            >
              <MousePointer size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.HORIZONTAL_LINE)}
              className={activeTool === ANNOTATION_TOOLS.HORIZONTAL_LINE ? 'active' : ''}
              title="Add Horizontal Line"
              aria-label="Add Horizontal Line"
            >
              <Minus size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.TREND_LINE)}
              className={activeTool === ANNOTATION_TOOLS.TREND_LINE ? 'active' : ''}
              title="Add Trend Line (click twice)"
              aria-label="Add Trend Line - click twice to draw"
            >
              <TrendLine size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.TEXT)}
              className={activeTool === ANNOTATION_TOOLS.TEXT ? 'active' : ''}
              title="Add Text Annotation"
              aria-label="Add Text Annotation"
            >
              <Type size={16} />
            </button>
            {annotations.length > 0 && (
              <button
                onClick={handleClearAnnotations}
                className="clear-annotations"
                title="Clear All Annotations"
                aria-label="Clear All Annotations"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
          <div className="control-divider" />
          {/* Zoom Controls */}
          <button onClick={handleZoomIn} title="Zoom In" aria-label="Zoom In">
            <ZoomIn size={16} />
          </button>
          <button onClick={handleZoomOut} title="Zoom Out" aria-label="Zoom Out">
            <ZoomOut size={16} />
          </button>
          <button onClick={handleReset} title="Reset View" aria-label="Reset View">
            <RotateCcw size={16} />
          </button>
          <button onClick={handleFullscreen} title="Fullscreen" aria-label="Toggle Fullscreen">
            <Maximize2 size={16} />
          </button>
        </div>
      </div>

      {/* Active Tool Indicator */}
      {activeTool !== ANNOTATION_TOOLS.NONE && (
        <div className="annotation-mode-indicator">
          {activeTool === ANNOTATION_TOOLS.HORIZONTAL_LINE && 'Click to place horizontal line'}
          {activeTool === ANNOTATION_TOOLS.TREND_LINE &&
            (isDrawing ? 'Click to set end point' : 'Click to set start point')}
          {activeTool === ANNOTATION_TOOLS.TEXT && 'Click to place text annotation'}
        </div>
      )}

      {/* Chart Container with Overlay Legend */}
      <div className="chart-wrapper">
        <div
          ref={chartContainerRef}
          className="chart-container"
          style={{
            height: `${height}px`,
            cursor: activeTool !== ANNOTATION_TOOLS.NONE ? 'crosshair' : 'default',
          }}
        />

        {/* Legend (Overlay) */}
        <div className="candlestick-legend">
          <span className="legend-item">
            <span className="legend-candle bullish"></span>
            Bullish
          </span>
          <span className="legend-item">
            <span className="legend-candle bearish"></span>
            Bearish
          </span>
          {showTradeMarkers && trades.length > 0 && (
            <>
              <span className="legend-item">
                <span className="legend-marker buy">▲</span>
                Buy ({trades.filter(t => t.type === 'BUY').length})
              </span>
              <span className="legend-item">
                <span className="legend-marker sell">▼</span>
                Sell ({trades.filter(t => t.type === 'SELL').length})
              </span>
            </>
          )}
        </div>
      </div>

      {/* Period Stats */}
      {summaryStats && (
        <div className="period-stats">
          <div className="stat">
            <span className="stat-label">Period High</span>
            <span className="stat-value">${summaryStats.periodHigh.toFixed(2)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Period Low</span>
            <span className="stat-value">${summaryStats.periodLow.toFixed(2)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Latest Close</span>
            <span className="stat-value">${summaryStats.latestClose.toFixed(2)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
