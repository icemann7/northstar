/**
 * Market Regime Detection Module
 * Detects market regimes (bull, bear, sideways, high/low volatility)
 * and segments strategy performance by regime
 */

/**
 * Regime type constants
 */
export const REGIME_TYPES = {
  BULL: 'bull',
  BEAR: 'bear',
  SIDEWAYS: 'sideways',
  HIGH_VOLATILITY: 'high_volatility',
  LOW_VOLATILITY: 'low_volatility'
}

/**
 * Regime colors for UI
 */
export const REGIME_COLORS = {
  [REGIME_TYPES.BULL]: 'var(--accent-green)',
  [REGIME_TYPES.BEAR]: 'var(--accent-red)',
  [REGIME_TYPES.SIDEWAYS]: 'var(--accent-yellow)',
  [REGIME_TYPES.HIGH_VOLATILITY]: 'var(--accent-orange)',
  [REGIME_TYPES.LOW_VOLATILITY]: 'var(--accent-primary)'
}

/**
 * Calculate Simple Moving Average
 * @param {number[]} data - Array of values
 * @param {number} period - SMA period
 * @returns {number[]} Array of SMA values (null for insufficient data)
 */
function calculateSMA(data, period) {
  const sma = []
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      sma.push(null)
    } else {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)
      sma.push(sum / period)
    }
  }
  return sma
}

/**
 * Calculate Average True Range (ATR)
 * @param {Object[]} priceData - Array of { high, low, close } objects
 * @param {number} period - ATR period
 * @returns {number[]} Array of ATR values
 */
function calculateATR(priceData, period) {
  const trueRanges = []

  for (let i = 0; i < priceData.length; i++) {
    const current = priceData[i]
    const high = current.high || current.close
    const low = current.low || current.close
    const close = current.close

    if (i === 0) {
      trueRanges.push(high - low)
    } else {
      const prevClose = priceData[i - 1].close
      const tr = Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
      )
      trueRanges.push(tr)
    }
  }

  // Calculate ATR as EMA of true ranges
  const atr = []
  for (let i = 0; i < trueRanges.length; i++) {
    if (i < period - 1) {
      atr.push(null)
    } else if (i === period - 1) {
      const sum = trueRanges.slice(0, period).reduce((a, b) => a + b, 0)
      atr.push(sum / period)
    } else {
      const prevATR = atr[i - 1]
      atr.push((prevATR * (period - 1) + trueRanges[i]) / period)
    }
  }

  return atr
}

/**
 * Calculate slope of SMA over a period
 * @param {number[]} sma - Array of SMA values
 * @param {number} lookback - Lookback period for slope calculation
 * @returns {number[]} Array of slope values (percentage change)
 */
function calculateSlopes(sma, lookback) {
  const slopes = []

  for (let i = 0; i < sma.length; i++) {
    if (i < lookback || sma[i] === null || sma[i - lookback] === null) {
      slopes.push(null)
    } else {
      const slope = (sma[i] - sma[i - lookback]) / sma[i - lookback]
      slopes.push(slope)
    }
  }

  return slopes
}

/**
 * Calculate average of valid numbers in array
 * @param {number[]} arr - Array of numbers (may contain null)
 * @returns {number} Average value
 */
function average(arr) {
  const valid = arr.filter(v => v !== null && !isNaN(v))
  if (valid.length === 0) return 0
  return valid.reduce((a, b) => a + b, 0) / valid.length
}

/**
 * Detect market regimes from price data
 * @param {Object[]} priceData - Array of price bars with date, open, high, low, close, volume
 * @param {Object} options - Detection options
 * @returns {Object[]} Array of regime objects for each day
 */
export function detectMarketRegimes(priceData, options = {}) {
  const {
    trendPeriod = 50,
    volatilityPeriod = 20,
    slopeLookback = 10,
    trendThreshold = 0.002,
    volatilityThreshold = 1.5
  } = options

  if (!priceData || priceData.length < trendPeriod + slopeLookback) {
    return []
  }

  const regimes = []

  // Calculate trend using SMA slope
  const closes = priceData.map(d => d.close || d.price)
  const sma = calculateSMA(closes, trendPeriod)
  const smaSlopes = calculateSlopes(sma, slopeLookback)

  // Calculate volatility using ATR
  const atrValues = calculateATR(priceData, volatilityPeriod)
  const avgATR = average(atrValues.filter(v => v !== null))

  for (let i = 0; i < priceData.length; i++) {
    const slope = smaSlopes[i]
    const atr = atrValues[i]

    // Skip if insufficient data
    if (slope === null || atr === null) {
      regimes.push({
        date: priceData[i].date || priceData[i].timestamp,
        trend: null,
        volatility: null,
        combined: null
      })
      continue
    }

    // Determine trend regime
    let trendRegime
    if (slope > trendThreshold) {
      trendRegime = REGIME_TYPES.BULL
    } else if (slope < -trendThreshold) {
      trendRegime = REGIME_TYPES.BEAR
    } else {
      trendRegime = REGIME_TYPES.SIDEWAYS
    }

    // Determine volatility regime
    const volatilityRatio = atr / avgATR
    let volatilityRegime
    if (volatilityRatio > volatilityThreshold) {
      volatilityRegime = REGIME_TYPES.HIGH_VOLATILITY
    } else if (volatilityRatio < 1 / volatilityThreshold) {
      volatilityRegime = REGIME_TYPES.LOW_VOLATILITY
    } else {
      volatilityRegime = 'normal'
    }

    regimes.push({
      date: priceData[i].date || priceData[i].timestamp,
      trend: trendRegime,
      volatility: volatilityRegime,
      combined: `${trendRegime}_${volatilityRegime}`,
      smaSlope: Number((slope * 100).toFixed(3)),
      volatilityRatio: Number(volatilityRatio.toFixed(2))
    })
  }

  return regimes
}

/**
 * Group consecutive days of same regime into segments
 * @param {Object[]} regimes - Array of regime objects from detectMarketRegimes
 * @returns {Object[]} Array of regime segments
 */
export function generateRegimeTimeline(regimes) {
  if (!regimes || regimes.length === 0) return []

  const segments = []
  let currentSegment = null

  for (const regime of regimes) {
    if (!regime.trend) continue

    if (!currentSegment || currentSegment.type !== regime.trend) {
      if (currentSegment) {
        segments.push(currentSegment)
      }
      currentSegment = {
        type: regime.trend,
        startDate: regime.date,
        endDate: regime.date,
        days: 1
      }
    } else {
      currentSegment.endDate = regime.date
      currentSegment.days++
    }
  }

  if (currentSegment) {
    segments.push(currentSegment)
  }

  return segments
}

/**
 * Calculate performance metrics for trades within a regime
 * @param {Object[]} trades - Array of trade objects
 * @returns {Object} Performance metrics
 */
function calculateRegimeMetrics(trades) {
  if (!trades || trades.length === 0) {
    return {
      tradeCount: 0,
      winRate: 0,
      avgReturn: 0,
      totalReturn: 0,
      profitFactor: 0,
      avgWin: 0,
      avgLoss: 0
    }
  }

  const wins = trades.filter(t => (t.pnl || 0) >= 0)
  const losses = trades.filter(t => (t.pnl || 0) < 0)

  const totalPnl = trades.reduce((sum, t) => sum + (t.pnl || 0), 0)
  const grossProfit = wins.reduce((sum, t) => sum + (t.pnl || 0), 0)
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + (t.pnl || 0), 0))

  const avgPnlPercent = trades.reduce((sum, t) => sum + (t.pnlPercent || 0), 0) / trades.length

  return {
    tradeCount: trades.length,
    winRate: Number(((wins.length / trades.length) * 100).toFixed(1)),
    avgReturn: Number(avgPnlPercent.toFixed(2)),
    totalReturn: Number(totalPnl.toFixed(2)),
    profitFactor: grossLoss === 0 ? (grossProfit > 0 ? Infinity : 0) : Number((grossProfit / grossLoss).toFixed(2)),
    avgWin: wins.length > 0 ? Number((grossProfit / wins.length).toFixed(2)) : 0,
    avgLoss: losses.length > 0 ? Number((grossLoss / losses.length).toFixed(2)) : 0
  }
}

/**
 * Segment strategy performance by market regime
 * @param {Object[]} trades - Array of trade objects with executionDate
 * @param {Object[]} regimes - Array of regime objects from detectMarketRegimes
 * @returns {Object} Performance breakdown by regime
 */
export function segmentPerformanceByRegime(trades, regimes) {
  if (!trades || !regimes || trades.length === 0 || regimes.length === 0) {
    return {}
  }

  // Create a map of date -> regime
  const regimeByDate = new Map()
  for (const regime of regimes) {
    if (regime.trend) {
      const dateStr = new Date(regime.date).toISOString().split('T')[0]
      regimeByDate.set(dateStr, regime)
    }
  }

  // Group trades by regime
  const tradesByRegime = {
    [REGIME_TYPES.BULL]: [],
    [REGIME_TYPES.BEAR]: [],
    [REGIME_TYPES.SIDEWAYS]: []
  }

  for (const trade of trades) {
    const tradeDateStr = new Date(trade.executionDate).toISOString().split('T')[0]
    const regime = regimeByDate.get(tradeDateStr)

    if (regime && regime.trend && tradesByRegime[regime.trend]) {
      tradesByRegime[regime.trend].push(trade)
    }
  }

  // Calculate metrics for each regime
  const performance = {}
  for (const [regime, regimeTrades] of Object.entries(tradesByRegime)) {
    if (regimeTrades.length > 0) {
      performance[regime] = calculateRegimeMetrics(regimeTrades)
    }
  }

  return performance
}

/**
 * Calculate regime statistics
 * @param {Object[]} regimes - Array of regime objects
 * @returns {Object} Regime statistics
 */
export function calculateRegimeStatistics(regimes) {
  if (!regimes || regimes.length === 0) {
    return {
      totalDays: 0,
      bullDays: 0,
      bearDays: 0,
      sidewaysDays: 0,
      highVolDays: 0,
      lowVolDays: 0,
      bullPercentage: 0,
      bearPercentage: 0,
      sidewaysPercentage: 0
    }
  }

  const validRegimes = regimes.filter(r => r.trend !== null)
  const totalDays = validRegimes.length

  const bullDays = validRegimes.filter(r => r.trend === REGIME_TYPES.BULL).length
  const bearDays = validRegimes.filter(r => r.trend === REGIME_TYPES.BEAR).length
  const sidewaysDays = validRegimes.filter(r => r.trend === REGIME_TYPES.SIDEWAYS).length
  const highVolDays = validRegimes.filter(r => r.volatility === REGIME_TYPES.HIGH_VOLATILITY).length
  const lowVolDays = validRegimes.filter(r => r.volatility === REGIME_TYPES.LOW_VOLATILITY).length

  return {
    totalDays,
    bullDays,
    bearDays,
    sidewaysDays,
    highVolDays,
    lowVolDays,
    bullPercentage: Number(((bullDays / totalDays) * 100).toFixed(1)),
    bearPercentage: Number(((bearDays / totalDays) * 100).toFixed(1)),
    sidewaysPercentage: Number(((sidewaysDays / totalDays) * 100).toFixed(1)),
    highVolPercentage: Number(((highVolDays / totalDays) * 100).toFixed(1)),
    lowVolPercentage: Number(((lowVolDays / totalDays) * 100).toFixed(1))
  }
}

/**
 * Complete regime analysis combining detection and performance segmentation
 * @param {Object[]} priceData - Array of price bars
 * @param {Object[]} trades - Array of trade objects
 * @param {Object} options - Detection options
 * @returns {Object} Complete regime analysis results
 */
export function runRegimeAnalysis(priceData, trades, options = {}) {
  // Detect regimes
  const regimes = detectMarketRegimes(priceData, options)

  // Generate timeline for visualization
  const timeline = generateRegimeTimeline(regimes)

  // Calculate regime statistics
  const statistics = calculateRegimeStatistics(regimes)

  // Segment performance by regime
  const performance = segmentPerformanceByRegime(trades, regimes)

  // Find best and worst performing regimes
  let bestRegime = null
  let bestRegimeReturn = -Infinity
  let worstRegime = null
  let worstRegimeReturn = Infinity

  for (const [regime, metrics] of Object.entries(performance)) {
    if (metrics.avgReturn > bestRegimeReturn) {
      bestRegimeReturn = metrics.avgReturn
      bestRegime = regime
    }
    if (metrics.avgReturn < worstRegimeReturn) {
      worstRegimeReturn = metrics.avgReturn
      worstRegime = regime
    }
  }

  // Calculate overall market correlation
  // (how much strategy performance depends on market direction)
  let marketCorrelation = 0
  if (performance[REGIME_TYPES.BULL] && performance[REGIME_TYPES.BEAR]) {
    const bullReturn = performance[REGIME_TYPES.BULL].avgReturn
    const bearReturn = performance[REGIME_TYPES.BEAR].avgReturn
    // Simple directional correlation: positive if performs well in bull, poorly in bear
    marketCorrelation = (bullReturn - bearReturn) / (Math.abs(bullReturn) + Math.abs(bearReturn) + 0.001)
  }

  return {
    regimes,
    timeline,
    statistics,
    performance,
    bestRegime,
    bestRegimeReturn: Number(bestRegimeReturn.toFixed(2)),
    worstRegime,
    worstRegimeReturn: Number(worstRegimeReturn.toFixed(2)),
    marketCorrelation: Number(marketCorrelation.toFixed(2)),
    // Helper for UI
    regimeTypes: REGIME_TYPES,
    regimeColors: REGIME_COLORS
  }
}

/**
 * Format regime name for display
 * @param {string} regime - Regime type constant
 * @returns {string} Human-readable name
 */
export function formatRegimeName(regime) {
  const names = {
    [REGIME_TYPES.BULL]: 'Bull Market',
    [REGIME_TYPES.BEAR]: 'Bear Market',
    [REGIME_TYPES.SIDEWAYS]: 'Sideways',
    [REGIME_TYPES.HIGH_VOLATILITY]: 'High Volatility',
    [REGIME_TYPES.LOW_VOLATILITY]: 'Low Volatility'
  }
  return names[regime] || regime
}
