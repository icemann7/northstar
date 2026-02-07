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
  ChevronDown,
  X,
  Activity,
  BarChart2,
  Map as MapIcon,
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

// Available indicators configuration
const OVERLAY_INDICATORS = {
  sma50: { label: 'SMA 50', color: '#2196f3', type: 'overlay' },
  sma200: { label: 'SMA 200', color: '#ff9800', type: 'overlay' },
  bollingerBands: { label: 'Bollinger Bands', color: '#9c27b0', type: 'overlay' },
}

const OSCILLATOR_INDICATORS = {
  rsi: {
    label: 'RSI (14)',
    color: '#8b5cf6',
    type: 'oscillator',
    dataKey: 'rsi14',
    min: 0,
    max: 100,
    referenceLines: [
      { price: 70, color: '#ef4444', label: 'Overbought' },
      { price: 50, color: '#6b7280', label: '' },
      { price: 30, color: '#22c55e', label: 'Oversold' },
    ],
  },
  macd: {
    label: 'MACD',
    color: '#3b82f6',
    type: 'oscillator',
    dataKey: 'macd',
    autoScale: true,
    series: [
      { key: 'macd', label: 'MACD', color: '#3b82f6', type: 'line' },
      { key: 'signal', label: 'Signal', color: '#f97316', type: 'line' },
      { key: 'histogram', label: 'Histogram', color: '#22c55e', type: 'histogram' },
    ],
  },
  stochastic: {
    label: 'Stochastic',
    color: '#ec4899',
    type: 'oscillator',
    dataKey: 'stochK',
    min: 0,
    max: 100,
    series: [
      { key: 'stochK', label: '%K', color: '#ec4899', type: 'line' },
      { key: 'stochD', label: '%D', color: '#f97316', type: 'line' },
    ],
    referenceLines: [
      { price: 80, color: '#ef4444', label: 'Overbought' },
      { price: 20, color: '#22c55e', label: 'Oversold' },
    ],
  },
  williamsR: {
    label: 'Williams %R',
    color: '#14b8a6',
    type: 'oscillator',
    dataKey: 'williamsR14',
    min: -100,
    max: 0,
    referenceLines: [
      { price: -20, color: '#ef4444', label: 'Overbought' },
      { price: -80, color: '#22c55e', label: 'Oversold' },
    ],
  },
  cci: {
    label: 'CCI (20)',
    color: '#a855f7',
    type: 'oscillator',
    dataKey: 'cci20',
    autoScale: true,
    referenceLines: [
      { price: 100, color: '#ef4444', label: 'Overbought' },
      { price: 0, color: '#6b7280', label: '' },
      { price: -100, color: '#22c55e', label: 'Oversold' },
    ],
  },
  adx: {
    label: 'ADX (14)',
    color: '#f59e0b',
    type: 'oscillator',
    dataKey: 'adx14',
    min: 0,
    max: 100,
    series: [
      { key: 'adx14', label: 'ADX', color: '#f59e0b', type: 'line' },
      { key: 'plusDI14', label: '+DI', color: '#22c55e', type: 'line' },
      { key: 'minusDI14', label: '-DI', color: '#ef4444', type: 'line' },
    ],
    referenceLines: [{ price: 25, color: '#6b7280', label: 'Trend' }],
  },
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
 * Resolve a CSS variable to its computed value
 * @param {string} cssVar - CSS variable like 'var(--text-secondary)' or '--text-secondary'
 * @param {string} fallback - Fallback value if variable is not found
 * @returns {string} The resolved color value
 */
function resolveCssVar(cssVar, fallback = '#888888') {
  const style = getComputedStyle(document.documentElement)
  // Handle both 'var(--name)' and '--name' formats
  const varName = cssVar.replace(/^var\(/, '').replace(/\)$/, '')
  const value = style.getPropertyValue(varName).trim()
  return value || fallback
}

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
 * Get chart layout colors from CSS variables
 * These are used for chart UI elements (text, grid, borders)
 */
function getChartLayoutColors() {
  return {
    textColor: resolveCssVar('--text-secondary', '#9ca3af'),
    gridColor: resolveCssVar('--border-subtle', '#374151'),
    crosshairColor: resolveCssVar('--text-muted', '#6b7280'),
    labelBgColor: resolveCssVar('--bg-tertiary', '#1f2937'),
    borderColor: resolveCssVar('--border-subtle', '#374151'),
  }
}

/**
 * ChartMinimap - Small overview navigator for large datasets
 * Shows full price range as area chart with draggable viewport
 */
const MINIMAP_HEIGHT = 48

function ChartMinimap({ data, totalBars, visibleRange, onRangeChange }) {
  const canvasRef = useRef(null)
  const isDragging = useRef(false)
  const dragStartX = useRef(0)
  const dragStartRange = useRef(null)

  // Draw the minimap
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !data || data.length === 0) return

    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    canvas.width = rect.width * dpr
    canvas.height = MINIMAP_HEIGHT * dpr
    ctx.scale(dpr, dpr)

    const w = rect.width
    const h = MINIMAP_HEIGHT

    // Clear
    ctx.clearRect(0, 0, w, h)

    // Get colors from CSS
    const style = getComputedStyle(document.documentElement)
    const bgColor = style.getPropertyValue('--bg-tertiary').trim() || '#1f2937'
    const lineColor = style.getPropertyValue('--accent-primary').trim() || '#3b82f6'
    const areaColor = lineColor
    const viewportBg = style.getPropertyValue('--accent-primary').trim() || '#3b82f6'
    const borderColor = style.getPropertyValue('--border-color').trim() || '#374151'

    // Background
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, w, h)

    // Draw border
    ctx.strokeStyle = borderColor
    ctx.lineWidth = 1
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1)

    // Extract close prices
    const closes = data.map(d => d.close || d.value || 0)
    const minPrice = Math.min(...closes)
    const maxPrice = Math.max(...closes)
    const priceRange = maxPrice - minPrice || 1

    // Draw area chart
    const padding = 4
    const chartH = h - padding * 2

    ctx.beginPath()
    ctx.moveTo(0, h - padding)

    for (let i = 0; i < closes.length; i++) {
      const x = (i / (closes.length - 1)) * w
      const y = padding + chartH - ((closes[i] - minPrice) / priceRange) * chartH
      if (i === 0) {
        ctx.lineTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    }

    ctx.lineTo(w, h - padding)
    ctx.closePath()

    // Area fill
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, `${areaColor}30`)
    gradient.addColorStop(1, `${areaColor}05`)
    ctx.fillStyle = gradient
    ctx.fill()

    // Line
    ctx.beginPath()
    for (let i = 0; i < closes.length; i++) {
      const x = (i / (closes.length - 1)) * w
      const y = padding + chartH - ((closes[i] - minPrice) / priceRange) * chartH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = lineColor
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Draw viewport rectangle
    if (visibleRange && totalBars > 0) {
      const vpLeft = Math.max(0, (visibleRange.from / totalBars) * w)
      const vpRight = Math.min(w, (visibleRange.to / totalBars) * w)
      const vpWidth = Math.max(vpRight - vpLeft, 8) // min 8px width

      // Dim areas outside viewport
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
      ctx.fillRect(0, 0, vpLeft, h)
      ctx.fillRect(vpLeft + vpWidth, 0, w - vpLeft - vpWidth, h)

      // Viewport border
      ctx.strokeStyle = `${viewportBg}aa`
      ctx.lineWidth = 1.5
      ctx.strokeRect(vpLeft + 0.5, 1, vpWidth - 1, h - 2)

      // Viewport handles (left + right edges)
      ctx.fillStyle = `${viewportBg}cc`
      const handleW = 3
      ctx.fillRect(vpLeft, 0, handleW, h)
      ctx.fillRect(vpLeft + vpWidth - handleW, 0, handleW, h)
    }
  }, [data, totalBars, visibleRange])

  // Handle mouse events for dragging
  const handleMouseDown = useCallback(
    e => {
      if (!canvasRef.current || !visibleRange || !totalBars) return
      isDragging.current = true
      dragStartX.current = e.clientX
      dragStartRange.current = { ...visibleRange }
      e.preventDefault()
    },
    [visibleRange, totalBars]
  )

  const handleMouseMove = useCallback(
    e => {
      if (!isDragging.current || !canvasRef.current || !dragStartRange.current) return

      const rect = canvasRef.current.getBoundingClientRect()
      const dx = e.clientX - dragStartX.current
      const barsDelta = (dx / rect.width) * totalBars
      const rangeSize = dragStartRange.current.to - dragStartRange.current.from

      let newFrom = dragStartRange.current.from + barsDelta
      let newTo = dragStartRange.current.to + barsDelta

      // Clamp to bounds
      if (newFrom < 0) {
        newFrom = 0
        newTo = rangeSize
      }
      if (newTo > totalBars) {
        newTo = totalBars
        newFrom = totalBars - rangeSize
      }

      onRangeChange({ from: newFrom, to: newTo })
    },
    [totalBars, onRangeChange]
  )

  const handleMouseUp = useCallback(() => {
    isDragging.current = false
    dragStartRange.current = null
  }, [])

  // Click to jump
  const handleClick = useCallback(
    e => {
      if (!canvasRef.current || !visibleRange || !totalBars) return
      // Only handle click (not drag end)
      if (isDragging.current) return

      const rect = canvasRef.current.getBoundingClientRect()
      const clickX = e.clientX - rect.left
      const clickBar = (clickX / rect.width) * totalBars
      const rangeSize = visibleRange.to - visibleRange.from

      let newFrom = clickBar - rangeSize / 2
      let newTo = clickBar + rangeSize / 2

      // Clamp
      if (newFrom < 0) {
        newFrom = 0
        newTo = rangeSize
      }
      if (newTo > totalBars) {
        newTo = totalBars
        newFrom = totalBars - rangeSize
      }

      onRangeChange({ from: newFrom, to: newTo })
    },
    [visibleRange, totalBars, onRangeChange]
  )

  // Global mouse up listener for drag release
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      isDragging.current = false
      dragStartRange.current = null
    }
    const handleGlobalMouseMove = e => {
      handleMouseMove(e)
    }

    document.addEventListener('mouseup', handleGlobalMouseUp)
    document.addEventListener('mousemove', handleGlobalMouseMove)
    return () => {
      document.removeEventListener('mouseup', handleGlobalMouseUp)
      document.removeEventListener('mousemove', handleGlobalMouseMove)
    }
  }, [handleMouseMove])

  if (!data || data.length < 10) return null

  return (
    <div className="chart-minimap">
      <div className="minimap-label">
        <MapIcon size={10} />
        <span>Navigator</span>
      </div>
      <canvas
        ref={canvasRef}
        className="minimap-canvas"
        style={{ height: MINIMAP_HEIGHT }}
        onMouseDown={handleMouseDown}
        onClick={handleClick}
      />
    </div>
  )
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
  indicators = null, // Indicator data for overlays: { dates, sma50, sma200, rsi14, ... }
}) {
  const chartContainerRef = useRef(null)
  const chartRef = useRef(null)
  const candlestickSeriesRef = useRef(null)
  const volumeSeriesRef = useRef(null)
  // buyMarkersRef and sellMarkersRef available for future marker management
  const _buyMarkersRef = useRef(null)
  const _sellMarkersRef = useRef(null)
  const priceLinesRef = useRef([])
  const indicatorSeriesRef = useRef({}) // Refs for indicator line series
  // Oscillator panel refs - dynamic based on active oscillators
  const oscillatorPanelsRef = useRef({}) // { indicatorId: { container, chart, series } }
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [hoveredData, setHoveredData] = useState(null)
  const [hoveredTrade, setHoveredTrade] = useState(null)
  const [hoveredOscillatorData, setHoveredOscillatorData] = useState({}) // { indicatorId: value }
  // Overlay indicator visibility state (on main chart)
  const [visibleOverlays, setVisibleOverlays] = useState({
    sma50: true,
    sma200: true,
    bollingerBands: false,
  })
  // Active oscillator panels (shown below main chart)
  const [activeOscillators, setActiveOscillators] = useState([]) // Array of indicator IDs
  // Indicator menu dropdown state
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false)

  // Minimap state
  const [showMinimap, setShowMinimap] = useState(true)
  const [minimapVisibleRange, setMinimapVisibleRange] = useState(null)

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

  // Chart type state: 'candlestick' or 'line'
  const [chartType, setChartType] = useState('candlestick')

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

  // Trade lookup by date for tooltip display
  const tradesByDate = useMemo(() => {
    const map = new Map()
    const tradesList = filteredTrades.length > 0 ? filteredTrades : trades
    tradesList.forEach(trade => {
      const tradeDate = trade.executionDate || trade.date
      if (!tradeDate) return
      if (!map.has(tradeDate)) map.set(tradeDate, [])
      map.get(tradeDate).push(trade)
    })
    return map
  }, [filteredTrades, trades])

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

      // Enrich SELL markers with P&L info
      let markerText = `${trade.type} ${tradeQty > 0 ? tradeQty.toFixed(0) : ''} @ $${tradePrice.toFixed(2)}`
      if (trade.type === 'SELL' && trade.pnl !== undefined) {
        const pnlSign = trade.pnl >= 0 ? '+' : ''
        markerText += ` (${pnlSign}$${trade.pnl.toFixed(2)})`
      }

      const marker = {
        time: tradeDate,
        position: trade.type === 'BUY' ? 'belowBar' : 'aboveBar',
        // Use colors from CSS variables (supports colorblind mode)
        color: trade.type === 'BUY' ? colors.buyMarker : colors.sellMarker,
        shape: trade.type === 'BUY' ? 'arrowUp' : 'arrowDown',
        size: 2, // Larger markers for visibility
        text: markerText,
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

    // Get layout colors from CSS variables (resolved to actual values)
    const layoutColors = getChartLayoutColors()

    // Create chart with resolved color values (not CSS variables)
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: height,
      layout: {
        background: { type: 'solid', color: 'transparent' },
        textColor: layoutColors.textColor,
        fontSize: 12,
      },
      grid: {
        vertLines: { color: layoutColors.gridColor, style: 1 },
        horzLines: { color: layoutColors.gridColor, style: 1 },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: layoutColors.crosshairColor,
          width: 1,
          style: 2,
          labelBackgroundColor: layoutColors.labelBgColor,
        },
        horzLine: {
          color: layoutColors.crosshairColor,
          width: 1,
          style: 2,
          labelBackgroundColor: layoutColors.labelBgColor,
        },
      },
      rightPriceScale: {
        borderColor: layoutColors.borderColor,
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
        borderColor: layoutColors.borderColor,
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
      watermark: {
        visible: false,
      },
    })

    chartRef.current = chart

    // Get colors from CSS variables (supports colorblind mode)
    const colors = getChartColors()

    // Add main series (candlestick or line based on chartType)
    const formattedCandles = formatCandlestickData(filteredData)
    let mainSeries
    if (chartType === 'line') {
      mainSeries = chart.addLineSeries({
        color: colors.candleUp,
        lineWidth: 2,
        crosshairMarkerVisible: true,
        crosshairMarkerRadius: 4,
      })
      mainSeries.setData(formattedCandles.map(d => ({ time: d.time, value: d.close })))
    } else {
      mainSeries = chart.addCandlestickSeries({
        upColor: colors.candleUp,
        downColor: colors.candleDown,
        borderDownColor: colors.candleDown,
        borderUpColor: colors.candleUp,
        wickDownColor: colors.candleDown,
        wickUpColor: colors.candleUp,
      })
      mainSeries.setData(formattedCandles)
    }
    candlestickSeriesRef.current = mainSeries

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
      mainSeries.setMarkers(allMarkers)
    }

    // Add indicator overlay series
    if (indicators && indicators.dates) {
      const indicatorColors = {
        sma50: '#2196f3', // Blue
        sma200: '#ff9800', // Orange
        bollingerUpper: 'rgba(156, 39, 176, 0.5)', // Purple (transparent)
        bollingerMiddle: '#9c27b0', // Purple
        bollingerLower: 'rgba(156, 39, 176, 0.5)', // Purple (transparent)
      }

      // SMA 50 line
      if (visibleOverlays.sma50 && indicators.sma50) {
        const sma50Series = chart.addLineSeries({
          color: indicatorColors.sma50,
          lineWidth: 1,
          title: 'SMA 50',
          crosshairMarkerVisible: false,
          priceLineVisible: false,
          lastValueVisible: false,
        })
        const sma50Data = indicators.dates
          .map((date, i) => ({ time: date, value: indicators.sma50[i] }))
          .filter(d => d.value !== null && d.value !== undefined)
          .sort((a, b) => a.time.localeCompare(b.time))
        sma50Series.setData(sma50Data)
        indicatorSeriesRef.current.sma50 = sma50Series
      }

      // SMA 200 line
      if (visibleOverlays.sma200 && indicators.sma200) {
        const sma200Series = chart.addLineSeries({
          color: indicatorColors.sma200,
          lineWidth: 1,
          title: 'SMA 200',
          crosshairMarkerVisible: false,
          priceLineVisible: false,
          lastValueVisible: false,
        })
        const sma200Data = indicators.dates
          .map((date, i) => ({ time: date, value: indicators.sma200[i] }))
          .filter(d => d.value !== null && d.value !== undefined)
          .sort((a, b) => a.time.localeCompare(b.time))
        sma200Series.setData(sma200Data)
        indicatorSeriesRef.current.sma200 = sma200Series
      }

      // Bollinger Bands
      if (visibleOverlays.bollingerBands && indicators.bollingerUpper) {
        // Upper band
        const bbUpperSeries = chart.addLineSeries({
          color: indicatorColors.bollingerUpper,
          lineWidth: 1,
          lineStyle: 2, // Dashed
          crosshairMarkerVisible: false,
          priceLineVisible: false,
          lastValueVisible: false,
        })
        const bbUpperData = indicators.dates
          .map((date, i) => ({ time: date, value: indicators.bollingerUpper[i] }))
          .filter(d => d.value !== null && d.value !== undefined)
          .sort((a, b) => a.time.localeCompare(b.time))
        bbUpperSeries.setData(bbUpperData)

        // Lower band
        const bbLowerSeries = chart.addLineSeries({
          color: indicatorColors.bollingerLower,
          lineWidth: 1,
          lineStyle: 2,
          crosshairMarkerVisible: false,
          priceLineVisible: false,
          lastValueVisible: false,
        })
        const bbLowerData = indicators.dates
          .map((date, i) => ({ time: date, value: indicators.bollingerLower[i] }))
          .filter(d => d.value !== null && d.value !== undefined)
          .sort((a, b) => a.time.localeCompare(b.time))
        bbLowerSeries.setData(bbLowerData)

        indicatorSeriesRef.current.bollingerUpper = bbUpperSeries
        indicatorSeriesRef.current.bollingerLower = bbLowerSeries
      }
    }

    // Handle crosshair move for sync + trade tooltip
    chart.subscribeCrosshairMove(param => {
      if (param.time && onCrosshairMove) {
        onCrosshairMove(param.time)
      }

      if (param.point && param.seriesData) {
        const candleData = param.seriesData.get(mainSeries)
        if (candleData) {
          const closeVal = candleData.close ?? candleData.value
          const openVal = candleData.open ?? candleData.value
          setHoveredData({
            time: param.time,
            open: openVal,
            high: candleData.high ?? closeVal,
            low: candleData.low ?? closeVal,
            close: closeVal,
            change: (((closeVal - openVal) / openVal) * 100).toFixed(2),
          })
        }

        // Check for trade on this date for tooltip
        if (param.time && showTradeMarkers) {
          const dateStr =
            typeof param.time === 'string'
              ? param.time
              : `${param.time.year}-${String(param.time.month).padStart(2, '0')}-${String(param.time.day).padStart(2, '0')}`
          const tradesOnDate = tradesByDate.get(dateStr)
          if (tradesOnDate && tradesOnDate.length > 0) {
            setHoveredTrade({
              trades: tradesOnDate,
              x: param.point.x,
              y: param.point.y,
            })
          } else {
            setHoveredTrade(null)
          }
        }
      } else {
        setHoveredData(null)
        setHoveredTrade(null)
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

    // Sync minimap visible range with main chart
    const updateMinimapRange = () => {
      const range = chart.timeScale().getVisibleLogicalRange()
      if (range) {
        setMinimapVisibleRange(range)
      }
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(updateMinimapRange)
    // Initial sync
    requestAnimationFrame(updateMinimapRange)

    return () => {
      window.removeEventListener('resize', handleResize)
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(updateMinimapRange)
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
    indicators,
    visibleOverlays,
    chartType,
  ])

  // Handle synced time from external source
  useEffect(() => {
    if (syncedTime && chartRef.current) {
      chartRef.current.timeScale().scrollToPosition(-1, false)
    }
  }, [syncedTime])

  // Oscillator panels initialization and management
  useEffect(() => {
    // Clean up removed oscillators
    Object.keys(oscillatorPanelsRef.current).forEach(id => {
      if (!activeOscillators.includes(id)) {
        const panel = oscillatorPanelsRef.current[id]
        if (panel?.chart) {
          panel.chart.remove()
        }
        delete oscillatorPanelsRef.current[id]
      }
    })

    // Skip if no indicators data
    if (!indicators?.dates) return

    const layoutColors = getChartLayoutColors()

    // Create/update charts for each active oscillator
    activeOscillators.forEach(indicatorId => {
      const config = OSCILLATOR_INDICATORS[indicatorId]
      if (!config) return

      const panel = oscillatorPanelsRef.current[indicatorId]
      const container = panel?.container

      // Skip if container not ready or chart already exists
      if (!container) return
      if (panel?.chart) return

      // Create the oscillator chart
      const chart = createChart(container, {
        width: container.clientWidth,
        height: 120,
        layout: {
          background: { type: 'solid', color: 'transparent' },
          textColor: layoutColors.textColor,
        },
        grid: {
          vertLines: { color: layoutColors.gridColor, style: 1 },
          horzLines: { color: layoutColors.gridColor, style: 1 },
        },
        rightPriceScale: {
          autoScale: config.autoScale !== false,
          scaleMargins: { top: 0.05, bottom: 0.05 },
        },
        timeScale: {
          visible: false,
          borderVisible: false,
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: { color: layoutColors.crosshairColor, width: 1, style: 0 },
          horzLine: { color: layoutColors.crosshairColor, width: 1, style: 0 },
        },
        handleScroll: false,
        handleScale: false,
      })

      const seriesRefs = {}

      // Handle multi-series oscillators (MACD, Stochastic, ADX)
      if (config.series) {
        config.series.forEach(seriesConfig => {
          const data = indicators[seriesConfig.key]
          if (!data) return

          let series
          if (seriesConfig.type === 'histogram') {
            series = chart.addHistogramSeries({
              color: seriesConfig.color,
              priceFormat: { type: 'price', precision: 4, minMove: 0.0001 },
              priceLineVisible: false,
              lastValueVisible: false,
            })
          } else {
            series = chart.addLineSeries({
              color: seriesConfig.color,
              lineWidth: 2,
              crosshairMarkerVisible: true,
              priceLineVisible: false,
              lastValueVisible: seriesConfig.key === config.series[0].key,
            })
          }

          const formattedData = indicators.dates
            .map((date, i) => {
              const value = data[i]
              if (seriesConfig.type === 'histogram') {
                return {
                  time: date,
                  value: value,
                  color: value >= 0 ? '#22c55e' : '#ef4444',
                }
              }
              return { time: date, value: value }
            })
            .filter(d => d.value !== null && d.value !== undefined)
            .sort((a, b) => a.time.localeCompare(b.time))

          series.setData(formattedData)
          seriesRefs[seriesConfig.key] = series
        })
      } else {
        // Single series oscillator (RSI, Williams %R, CCI)
        const data = indicators[config.dataKey]
        if (!data) return

        const series = chart.addLineSeries({
          color: config.color,
          lineWidth: 2,
          crosshairMarkerVisible: true,
          priceLineVisible: false,
          lastValueVisible: true,
        })

        // Set fixed scale if specified
        if (config.min !== undefined && config.max !== undefined) {
          series.applyOptions({
            autoscaleInfoProvider: () => ({
              priceRange: {
                minValue: config.min,
                maxValue: config.max,
              },
            }),
          })
        }

        const formattedData = indicators.dates
          .map((date, i) => ({ time: date, value: data[i] }))
          .filter(d => d.value !== null && d.value !== undefined)
          .sort((a, b) => a.time.localeCompare(b.time))

        series.setData(formattedData)
        seriesRefs.main = series
      }

      // Add reference lines
      if (config.referenceLines) {
        const primarySeries = seriesRefs.main || Object.values(seriesRefs)[0]
        if (primarySeries) {
          config.referenceLines.forEach(refLine => {
            primarySeries.createPriceLine({
              price: refLine.price,
              color: refLine.color,
              lineWidth: 1,
              lineStyle: 2,
              axisLabelVisible: !!refLine.label,
              title: refLine.label || '',
            })
          })
        }
      }

      // Subscribe to crosshair for hover data
      const primarySeries = seriesRefs.main || Object.values(seriesRefs)[0]
      chart.subscribeCrosshairMove(param => {
        if (param.point && param.seriesData && primarySeries) {
          const value = param.seriesData.get(primarySeries)
          if (value !== undefined) {
            setHoveredOscillatorData(prev => ({
              ...prev,
              [indicatorId]: value.value,
            }))
          }
        } else {
          setHoveredOscillatorData(prev => ({
            ...prev,
            [indicatorId]: null,
          }))
        }
      })

      // Sync time scale with main chart
      if (chartRef.current) {
        const mainTimeScale = chartRef.current.timeScale()
        const oscTimeScale = chart.timeScale()

        const syncTimeScales = () => {
          const visibleRange = mainTimeScale.getVisibleLogicalRange()
          if (visibleRange) {
            oscTimeScale.setVisibleLogicalRange(visibleRange)
          }
        }

        mainTimeScale.subscribeVisibleLogicalRangeChange(syncTimeScales)
        syncTimeScales()
      }

      chart.timeScale().fitContent()

      // Store refs
      oscillatorPanelsRef.current[indicatorId] = {
        container,
        chart,
        series: seriesRefs,
      }
    })

    // Handle resize for all oscillator charts
    const handleResize = () => {
      Object.values(oscillatorPanelsRef.current).forEach(panel => {
        if (panel?.container && panel?.chart) {
          panel.chart.applyOptions({
            width: panel.container.clientWidth,
          })
        }
      })
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [activeOscillators, indicators, filteredData])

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

  // Handle minimap range change (user drags/clicks on minimap)
  const handleMinimapRangeChange = useCallback(range => {
    if (chartRef.current) {
      chartRef.current.timeScale().setVisibleLogicalRange(range)
    }
  }, [])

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

        {/* Indicator Controls */}
        {indicators && (
          <div className="indicator-controls">
            {/* Overlay Indicator Toggles */}
            <div className="indicator-toggles">
              {Object.entries(OVERLAY_INDICATORS).map(([id, config]) => (
                <button
                  key={id}
                  className={`indicator-toggle ${visibleOverlays[id] ? 'active' : ''}`}
                  onClick={() => setVisibleOverlays(prev => ({ ...prev, [id]: !prev[id] }))}
                  title={`Toggle ${config.label}`}
                  style={{ '--indicator-color': config.color }}
                >
                  {config.label.replace(' ', '').substring(0, 6)}
                </button>
              ))}
            </div>

            {/* Indicator Menu Dropdown */}
            <div className="indicator-menu-wrapper">
              <button
                className="indicator-menu-trigger"
                onClick={() => setShowIndicatorMenu(!showIndicatorMenu)}
                title="Add Indicators"
              >
                <Activity size={14} />
                Indicators
                <ChevronDown size={14} className={showIndicatorMenu ? 'rotated' : ''} />
              </button>

              {showIndicatorMenu && (
                <div className="indicator-menu-dropdown">
                  <div className="indicator-menu-section">
                    <div className="indicator-menu-title">Oscillators</div>
                    {Object.entries(OSCILLATOR_INDICATORS).map(([id, config]) => {
                      const isActive = activeOscillators.includes(id)
                      return (
                        <button
                          key={id}
                          className={`indicator-menu-item ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            if (isActive) {
                              setActiveOscillators(prev => prev.filter(i => i !== id))
                            } else {
                              setActiveOscillators(prev => [...prev, id])
                            }
                          }}
                          style={{ '--indicator-color': config.color }}
                        >
                          <span
                            className="indicator-color-dot"
                            style={{ backgroundColor: config.color }}
                          />
                          {config.label}
                          {isActive && <span className="indicator-check">✓</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Active Oscillator Pills */}
            {activeOscillators.length > 0 && (
              <div className="active-oscillators">
                {activeOscillators.map(id => {
                  const config = OSCILLATOR_INDICATORS[id]
                  return (
                    <span
                      key={id}
                      className="oscillator-pill"
                      style={{ '--indicator-color': config.color }}
                    >
                      {config.label}
                      <button
                        className="oscillator-remove"
                        onClick={() => setActiveOscillators(prev => prev.filter(i => i !== id))}
                        title={`Remove ${config.label}`}
                        aria-label={`Remove ${config.label}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        )}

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

        {/* Trade Tooltip on Hover */}
        {hoveredTrade && hoveredTrade.trades.length > 0 && (
          <div
            className="trade-tooltip"
            style={{
              left: Math.min(
                hoveredTrade.x + 12,
                (chartContainerRef.current?.clientWidth || 800) - 200
              ),
              top: Math.max(hoveredTrade.y - 10, 0),
            }}
          >
            {hoveredTrade.trades.map((trade, i) => {
              const tradePrice = trade.price || trade.executionPrice || 0
              const tradeQty = trade.quantity || trade.shares || 0
              return (
                <div key={i} className={`trade-tooltip-row ${trade.type.toLowerCase()}`}>
                  <span className="trade-tooltip-type">{trade.type}</span>
                  <span className="trade-tooltip-detail">
                    {tradeQty > 0 && `${tradeQty} shares @ `}${tradePrice.toFixed(2)}
                  </span>
                  {trade.type === 'SELL' && trade.pnl !== undefined && (
                    <span
                      className={`trade-tooltip-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}
                    >
                      {trade.pnl >= 0 ? '+' : ''}
                      {trade.pnl.toFixed(2)}
                      {trade.pnlPercent !== undefined && (
                        <small>
                          {' '}
                          ({trade.pnlPercent >= 0 ? '+' : ''}
                          {Number(trade.pnlPercent).toFixed(1)}%)
                        </small>
                      )}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="chart-controls">
          {/* Annotation Tools */}
          <div className="annotation-tools">
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.NONE)}
              className={activeTool === ANNOTATION_TOOLS.NONE ? 'active' : ''}
              data-tooltip="Select"
              aria-label="Select tool - cancel drawing"
            >
              <MousePointer size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.HORIZONTAL_LINE)}
              className={activeTool === ANNOTATION_TOOLS.HORIZONTAL_LINE ? 'active' : ''}
              data-tooltip="Horizontal Line"
              aria-label="Add Horizontal Line"
            >
              <Minus size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.TREND_LINE)}
              className={activeTool === ANNOTATION_TOOLS.TREND_LINE ? 'active' : ''}
              data-tooltip="Trend Line"
              aria-label="Add Trend Line - click twice to draw"
            >
              <TrendLine size={16} />
            </button>
            <button
              onClick={() => setActiveTool(ANNOTATION_TOOLS.TEXT)}
              className={activeTool === ANNOTATION_TOOLS.TEXT ? 'active' : ''}
              data-tooltip="Text"
              aria-label="Add Text Annotation"
            >
              <Type size={16} />
            </button>
            {annotations.length > 0 && (
              <button
                onClick={handleClearAnnotations}
                className="clear-annotations"
                data-tooltip="Clear All"
                aria-label="Clear All Annotations"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
          <div className="control-divider" />
          {/* Chart Type Toggle */}
          <button
            onClick={() => setChartType('candlestick')}
            className={chartType === 'candlestick' ? 'active' : ''}
            data-tooltip="Candlestick"
            aria-label="Candlestick Chart"
          >
            <BarChart2 size={16} />
          </button>
          <button
            onClick={() => setChartType('line')}
            className={chartType === 'line' ? 'active' : ''}
            data-tooltip="Line"
            aria-label="Line Chart"
          >
            <Activity size={16} />
          </button>
          <div className="control-divider" />
          {/* Zoom Controls */}
          <button onClick={handleZoomIn} data-tooltip="Zoom In" aria-label="Zoom In">
            <ZoomIn size={16} />
          </button>
          <button onClick={handleZoomOut} data-tooltip="Zoom Out" aria-label="Zoom Out">
            <ZoomOut size={16} />
          </button>
          <button onClick={handleReset} data-tooltip="Reset" aria-label="Reset View">
            <RotateCcw size={16} />
          </button>
          <button
            onClick={handleFullscreen}
            data-tooltip="Fullscreen"
            aria-label="Toggle Fullscreen"
          >
            <Maximize2 size={16} />
          </button>
          <button
            onClick={() => setShowMinimap(prev => !prev)}
            data-tooltip={showMinimap ? 'Hide Navigator' : 'Show Navigator'}
            aria-label="Toggle chart navigator"
            className={showMinimap ? 'active' : ''}
          >
            <MapIcon size={16} />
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
          {chartType === 'candlestick' && (
            <>
              <span className="legend-item">
                <span className="legend-candle bullish"></span>
                Bullish
              </span>
              <span className="legend-item">
                <span className="legend-candle bearish"></span>
                Bearish
              </span>
            </>
          )}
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

      {/* Chart Minimap Navigator */}
      {showMinimap && filteredData.length >= 10 && (
        <ChartMinimap
          data={filteredData}
          totalBars={filteredData.length}
          visibleRange={minimapVisibleRange}
          onRangeChange={handleMinimapRangeChange}
        />
      )}

      {/* Oscillator Panels */}
      {activeOscillators.map(indicatorId => {
        const config = OSCILLATOR_INDICATORS[indicatorId]
        if (!config) return null

        // Check if indicator data exists
        const hasData = config.series
          ? config.series.some(s => indicators?.[s.key])
          : indicators?.[config.dataKey]

        if (!hasData) return null

        const hoveredValue = hoveredOscillatorData[indicatorId]

        return (
          <div key={indicatorId} className="oscillator-panel">
            <div className="oscillator-header">
              <span className="oscillator-title" style={{ color: config.color }}>
                {config.label}
              </span>
              {hoveredValue !== null && hoveredValue !== undefined && (
                <span
                  className={`oscillator-value ${
                    config.referenceLines
                      ? hoveredValue >= (config.referenceLines[0]?.price || 70)
                        ? 'overbought'
                        : hoveredValue <=
                            (config.referenceLines[config.referenceLines.length - 1]?.price || 30)
                          ? 'oversold'
                          : ''
                      : ''
                  }`}
                >
                  {typeof hoveredValue === 'number' ? hoveredValue.toFixed(2) : '--'}
                </span>
              )}
              <button
                className="oscillator-close"
                onClick={() => setActiveOscillators(prev => prev.filter(i => i !== indicatorId))}
                title={`Close ${config.label}`}
                aria-label={`Close ${config.label}`}
              >
                <X size={14} />
              </button>
            </div>
            <div
              ref={el => {
                if (!oscillatorPanelsRef.current[indicatorId]) {
                  oscillatorPanelsRef.current[indicatorId] = {}
                }
                oscillatorPanelsRef.current[indicatorId].container = el
              }}
              className="oscillator-chart-container"
            />
          </div>
        )
      })}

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
