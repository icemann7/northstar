/**
 * Technical Indicators Module
 * All calculations match standard implementations (verified against TradingView)
 *
 * Each function takes an array of price bars and returns calculated values
 * Bars should be sorted oldest to newest
 *
 * Features:
 * - Standard indicators (SMA, EMA, RSI, MACD, etc.)
 * - Multi-timeframe support (Weekly, Monthly resampling)
 */

/**
 * Timeframe definitions for multi-timeframe analysis
 */
export const TIMEFRAMES = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
}

/**
 * Resample daily bars to weekly bars
 * @param {Array} dailyBars - Array of daily OHLCV bars
 * @returns {Array} Array of weekly OHLCV bars
 */
export function resampleToWeekly(dailyBars) {
  if (!dailyBars || dailyBars.length === 0) return []

  const weeklyBars = []
  let currentWeek = null
  let weekBar = null

  for (const bar of dailyBars) {
    const date = new Date(bar.date)
    // Get week number (ISO week)
    const weekStart = getWeekStart(date)
    const weekKey = weekStart.toISOString().split('T')[0]

    if (currentWeek !== weekKey) {
      // Start new week
      if (weekBar) {
        weeklyBars.push(weekBar)
      }
      currentWeek = weekKey
      weekBar = {
        date: weekKey,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume || 0,
      }
    } else {
      // Update current week
      weekBar.high = Math.max(weekBar.high, bar.high)
      weekBar.low = Math.min(weekBar.low, bar.low)
      weekBar.close = bar.close
      weekBar.volume += bar.volume || 0
    }
  }

  // Don't forget the last week
  if (weekBar) {
    weeklyBars.push(weekBar)
  }

  return weeklyBars
}

/**
 * Resample daily bars to monthly bars
 * @param {Array} dailyBars - Array of daily OHLCV bars
 * @returns {Array} Array of monthly OHLCV bars
 */
export function resampleToMonthly(dailyBars) {
  if (!dailyBars || dailyBars.length === 0) return []

  const monthlyBars = []
  let currentMonth = null
  let monthBar = null

  for (const bar of dailyBars) {
    const date = new Date(bar.date)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

    if (currentMonth !== monthKey) {
      // Start new month
      if (monthBar) {
        monthlyBars.push(monthBar)
      }
      currentMonth = monthKey
      monthBar = {
        date: `${monthKey}-01`,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume || 0,
      }
    } else {
      // Update current month
      monthBar.high = Math.max(monthBar.high, bar.high)
      monthBar.low = Math.min(monthBar.low, bar.low)
      monthBar.close = bar.close
      monthBar.volume += bar.volume || 0
    }
  }

  // Don't forget the last month
  if (monthBar) {
    monthlyBars.push(monthBar)
  }

  return monthlyBars
}

/**
 * Get the start of the week (Monday) for a given date
 */
function getWeekStart(date) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) // Adjust for Monday
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Expand higher timeframe indicator values to daily timeframe
 * Maps each daily bar to its corresponding higher TF value
 *
 * @param {Array} dailyBars - Original daily bars
 * @param {Array} htfBars - Higher timeframe bars (weekly/monthly)
 * @param {Array} htfIndicator - Indicator values on higher timeframe
 * @param {string} timeframe - 'weekly' or 'monthly'
 * @returns {Array} Indicator values aligned to daily bars
 */
export function expandToDaily(dailyBars, htfBars, htfIndicator, timeframe) {
  if (!dailyBars || !htfBars || !htfIndicator) return []

  const result = new Array(dailyBars.length).fill(null)

  // Create a map of higher TF dates to indicator values
  const htfMap = new Map()
  for (let i = 0; i < htfBars.length; i++) {
    htfMap.set(htfBars[i].date, htfIndicator[i])
  }

  // Map daily bars to their corresponding HTF indicator value
  for (let i = 0; i < dailyBars.length; i++) {
    const date = new Date(dailyBars[i].date)
    let htfDate

    if (timeframe === TIMEFRAMES.WEEKLY) {
      const weekStart = getWeekStart(date)
      htfDate = weekStart.toISOString().split('T')[0]
    } else if (timeframe === TIMEFRAMES.MONTHLY) {
      htfDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
    }

    // Use the HTF value, or look backwards for the most recent value
    if (htfMap.has(htfDate)) {
      result[i] = htfMap.get(htfDate)
    } else {
      // Find the most recent HTF value before this date
      for (let j = htfBars.length - 1; j >= 0; j--) {
        if (new Date(htfBars[j].date) <= date) {
          result[i] = htfIndicator[j]
          break
        }
      }
    }
  }

  return result
}

/**
 * Simple Moving Average (SMA)
 * Formula: Sum of prices over period / period
 *
 * @param {number[]} prices - Array of prices (typically close prices)
 * @param {number} period - Number of periods to average
 * @returns {number[]} Array of SMA values (first period-1 values are null)
 */
export function sma(prices, period) {
  if (!prices || prices.length < period) {
    return []
  }

  const result = new Array(prices.length).fill(null)

  for (let i = period - 1; i < prices.length; i++) {
    let sum = 0
    for (let j = 0; j < period; j++) {
      sum += prices[i - j]
    }
    result[i] = sum / period
  }

  return result
}

/**
 * Exponential Moving Average (EMA)
 * Formula: Price * k + EMA(prev) * (1 - k), where k = 2 / (period + 1)
 *
 * @param {number[]} prices - Array of prices
 * @param {number} period - EMA period
 * @returns {number[]} Array of EMA values
 */
export function ema(prices, period) {
  if (!prices || prices.length < period) {
    return []
  }

  const result = new Array(prices.length).fill(null)
  const multiplier = 2 / (period + 1)

  // First EMA is SMA of first 'period' values
  let sum = 0
  for (let i = 0; i < period; i++) {
    sum += prices[i]
  }
  result[period - 1] = sum / period

  // Calculate subsequent EMAs
  for (let i = period; i < prices.length; i++) {
    result[i] = (prices[i] - result[i - 1]) * multiplier + result[i - 1]
  }

  return result
}

/**
 * Relative Strength Index (RSI)
 * Formula: 100 - (100 / (1 + RS)), where RS = Average Gain / Average Loss
 * Uses Wilder's smoothing method (exponential)
 *
 * @param {number[]} prices - Array of prices (typically close)
 * @param {number} period - RSI period (typically 14)
 * @returns {number[]} Array of RSI values (0-100)
 */
export function rsi(prices, period = 14) {
  if (!prices || prices.length < period + 1) {
    return []
  }

  const result = new Array(prices.length).fill(null)
  const gains = []
  const losses = []

  // Calculate price changes
  for (let i = 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1]
    gains.push(change > 0 ? change : 0)
    losses.push(change < 0 ? Math.abs(change) : 0)
  }

  // First average gain/loss is simple average
  let avgGain = 0
  let avgLoss = 0
  for (let i = 0; i < period; i++) {
    avgGain += gains[i]
    avgLoss += losses[i]
  }
  avgGain /= period
  avgLoss /= period

  // First RSI value
  if (avgLoss === 0) {
    result[period] = 100
  } else {
    const rs = avgGain / avgLoss
    result[period] = 100 - 100 / (1 + rs)
  }

  // Subsequent RSI values using Wilder's smoothing
  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period

    if (avgLoss === 0) {
      result[i + 1] = 100
    } else {
      const rs = avgGain / avgLoss
      result[i + 1] = 100 - 100 / (1 + rs)
    }
  }

  return result
}

/**
 * True Range
 * Formula: Max of (High - Low, |High - Previous Close|, |Low - Previous Close|)
 *
 * @param {Object[]} bars - Array of OHLC bars
 * @returns {number[]} Array of True Range values
 */
export function trueRange(bars) {
  if (!bars || bars.length < 2) {
    return []
  }

  const result = [bars[0].high - bars[0].low] // First TR is just High - Low

  for (let i = 1; i < bars.length; i++) {
    const high = bars[i].high
    const low = bars[i].low
    const prevClose = bars[i - 1].close

    const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose))
    result.push(tr)
  }

  return result
}

/**
 * Average True Range (ATR)
 * Formula: EMA of True Range (Wilder's smoothing)
 *
 * @param {Object[]} bars - Array of OHLC bars
 * @param {number} period - ATR period (typically 14)
 * @returns {number[]} Array of ATR values
 */
export function atr(bars, period = 14) {
  const tr = trueRange(bars)
  if (tr.length < period) {
    return []
  }

  const result = new Array(bars.length).fill(null)

  // First ATR is simple average of first 'period' TRs
  let sum = 0
  for (let i = 0; i < period; i++) {
    sum += tr[i]
  }
  result[period - 1] = sum / period

  // Subsequent ATRs using Wilder's smoothing
  for (let i = period; i < tr.length; i++) {
    result[i] = (result[i - 1] * (period - 1) + tr[i]) / period
  }

  return result
}

/**
 * Bollinger Bands
 * Formula: Middle = SMA(period), Upper = Middle + (stdDev * multiplier), Lower = Middle - (stdDev * multiplier)
 *
 * @param {number[]} prices - Array of prices
 * @param {number} period - SMA period (typically 20)
 * @param {number} multiplier - Standard deviation multiplier (typically 2)
 * @returns {Object} { upper: number[], middle: number[], lower: number[] }
 */
export function bollingerBands(prices, period = 20, multiplier = 2) {
  if (!prices || prices.length < period) {
    return { upper: [], middle: [], lower: [] }
  }

  const middle = sma(prices, period)
  const upper = new Array(prices.length).fill(null)
  const lower = new Array(prices.length).fill(null)

  for (let i = period - 1; i < prices.length; i++) {
    // Calculate standard deviation
    const slice = prices.slice(i - period + 1, i + 1)
    const mean = middle[i]
    let sumSquaredDiff = 0
    for (const price of slice) {
      sumSquaredDiff += Math.pow(price - mean, 2)
    }
    const stdDev = Math.sqrt(sumSquaredDiff / period)

    upper[i] = mean + stdDev * multiplier
    lower[i] = mean - stdDev * multiplier
  }

  return { upper, middle, lower }
}

/**
 * MACD (Moving Average Convergence Divergence)
 * Formula: MACD Line = EMA(12) - EMA(26), Signal = EMA(9) of MACD, Histogram = MACD - Signal
 *
 * @param {number[]} prices - Array of prices
 * @param {number} fastPeriod - Fast EMA period (typically 12)
 * @param {number} slowPeriod - Slow EMA period (typically 26)
 * @param {number} signalPeriod - Signal EMA period (typically 9)
 * @returns {Object} { macd: number[], signal: number[], histogram: number[] }
 */
export function macd(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  if (!prices || prices.length < slowPeriod + signalPeriod) {
    return { macd: [], signal: [], histogram: [] }
  }

  const fastEma = ema(prices, fastPeriod)
  const slowEma = ema(prices, slowPeriod)

  // Calculate MACD line
  const macdLine = new Array(prices.length).fill(null)
  for (let i = slowPeriod - 1; i < prices.length; i++) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      macdLine[i] = fastEma[i] - slowEma[i]
    }
  }

  // Calculate signal line (EMA of MACD)
  const validMacd = macdLine.filter(v => v !== null)
  const signalEma = ema(validMacd, signalPeriod)

  const signal = new Array(prices.length).fill(null)
  let signalIdx = 0
  for (let i = 0; i < prices.length; i++) {
    if (macdLine[i] !== null && signalIdx < signalEma.length) {
      signal[i] = signalEma[signalIdx]
      signalIdx++
    }
  }

  // Calculate histogram
  const histogram = new Array(prices.length).fill(null)
  for (let i = 0; i < prices.length; i++) {
    if (macdLine[i] !== null && signal[i] !== null) {
      histogram[i] = macdLine[i] - signal[i]
    }
  }

  return { macd: macdLine, signal, histogram }
}

/**
 * Standard Deviation
 *
 * @param {number[]} prices - Array of prices
 * @param {number} period - Period for calculation
 * @returns {number[]} Array of standard deviation values
 */
export function standardDeviation(prices, period) {
  if (!prices || prices.length < period) {
    return []
  }

  const result = new Array(prices.length).fill(null)
  const smaValues = sma(prices, period)

  for (let i = period - 1; i < prices.length; i++) {
    const slice = prices.slice(i - period + 1, i + 1)
    const mean = smaValues[i]
    let sumSquaredDiff = 0
    for (const price of slice) {
      sumSquaredDiff += Math.pow(price - mean, 2)
    }
    result[i] = Math.sqrt(sumSquaredDiff / period)
  }

  return result
}

/**
 * Highest High over period (for breakout strategies)
 *
 * @param {number[]} highs - Array of high prices
 * @param {number} period - Lookback period
 * @returns {number[]} Array of highest high values
 */
export function highestHigh(highs, period) {
  if (!highs || highs.length < period) {
    return []
  }

  const result = new Array(highs.length).fill(null)

  for (let i = period - 1; i < highs.length; i++) {
    let max = highs[i]
    for (let j = 1; j < period; j++) {
      if (highs[i - j] > max) {
        max = highs[i - j]
      }
    }
    result[i] = max
  }

  return result
}

/**
 * Lowest Low over period (for breakout strategies)
 *
 * @param {number[]} lows - Array of low prices
 * @param {number} period - Lookback period
 * @returns {number[]} Array of lowest low values
 */
export function lowestLow(lows, period) {
  if (!lows || lows.length < period) {
    return []
  }

  const result = new Array(lows.length).fill(null)

  for (let i = period - 1; i < lows.length; i++) {
    let min = lows[i]
    for (let j = 1; j < period; j++) {
      if (lows[i - j] < min) {
        min = lows[i - j]
      }
    }
    result[i] = min
  }

  return result
}

/**
 * Stochastic Oscillator
 * Formula: %K = (Close - Lowest Low) / (Highest High - Lowest Low) * 100
 *          %D = SMA of %K
 *
 * @param {Object[]} bars - Array of OHLCV bars
 * @param {number} kPeriod - %K lookback period (typically 14)
 * @param {number} dPeriod - %D smoothing period (typically 3)
 * @returns {Object} { k: number[], d: number[] }
 */
export function stochastic(bars, kPeriod = 14, dPeriod = 3) {
  if (!bars || bars.length < kPeriod) {
    return { k: [], d: [] }
  }

  const k = new Array(bars.length).fill(null)

  for (let i = kPeriod - 1; i < bars.length; i++) {
    let highestHigh = bars[i].high
    let lowestLow = bars[i].low

    for (let j = 1; j < kPeriod; j++) {
      if (bars[i - j].high > highestHigh) highestHigh = bars[i - j].high
      if (bars[i - j].low < lowestLow) lowestLow = bars[i - j].low
    }

    const range = highestHigh - lowestLow
    k[i] = range === 0 ? 50 : ((bars[i].close - lowestLow) / range) * 100
  }

  // %D is SMA of %K
  const validK = k.filter(v => v !== null)
  const dSma = sma(validK, dPeriod)

  const d = new Array(bars.length).fill(null)
  let dIdx = 0
  for (let i = 0; i < bars.length; i++) {
    if (k[i] !== null && dIdx < dSma.length) {
      d[i] = dSma[dIdx]
      dIdx++
    }
  }

  return { k, d }
}

/**
 * Average Directional Index (ADX)
 * Measures trend strength regardless of direction
 *
 * @param {Object[]} bars - Array of OHLCV bars
 * @param {number} period - ADX period (typically 14)
 * @returns {Object} { adx: number[], plusDI: number[], minusDI: number[] }
 */
export function adx(bars, period = 14) {
  if (!bars || bars.length < period + 1) {
    return { adx: [], plusDI: [], minusDI: [] }
  }

  const tr = trueRange(bars)
  const plusDM = new Array(bars.length).fill(0)
  const minusDM = new Array(bars.length).fill(0)

  // Calculate +DM and -DM
  for (let i = 1; i < bars.length; i++) {
    const upMove = bars[i].high - bars[i - 1].high
    const downMove = bars[i - 1].low - bars[i].low

    if (upMove > downMove && upMove > 0) {
      plusDM[i] = upMove
    }
    if (downMove > upMove && downMove > 0) {
      minusDM[i] = downMove
    }
  }

  // Smooth TR, +DM, -DM using Wilder's smoothing
  const smoothTR = new Array(bars.length).fill(null)
  const smoothPlusDM = new Array(bars.length).fill(null)
  const smoothMinusDM = new Array(bars.length).fill(null)

  // Initial values are sum of first 'period' values
  let sumTR = 0,
    sumPlusDM = 0,
    sumMinusDM = 0
  for (let i = 0; i < period; i++) {
    sumTR += tr[i]
    sumPlusDM += plusDM[i]
    sumMinusDM += minusDM[i]
  }
  smoothTR[period - 1] = sumTR
  smoothPlusDM[period - 1] = sumPlusDM
  smoothMinusDM[period - 1] = sumMinusDM

  // Subsequent values using Wilder's smoothing
  for (let i = period; i < bars.length; i++) {
    smoothTR[i] = smoothTR[i - 1] - smoothTR[i - 1] / period + tr[i]
    smoothPlusDM[i] = smoothPlusDM[i - 1] - smoothPlusDM[i - 1] / period + plusDM[i]
    smoothMinusDM[i] = smoothMinusDM[i - 1] - smoothMinusDM[i - 1] / period + minusDM[i]
  }

  // Calculate +DI and -DI
  const plusDI = new Array(bars.length).fill(null)
  const minusDI = new Array(bars.length).fill(null)
  const dx = new Array(bars.length).fill(null)

  for (let i = period - 1; i < bars.length; i++) {
    if (smoothTR[i] !== null && smoothTR[i] !== 0) {
      plusDI[i] = (smoothPlusDM[i] / smoothTR[i]) * 100
      minusDI[i] = (smoothMinusDM[i] / smoothTR[i]) * 100

      const diSum = plusDI[i] + minusDI[i]
      dx[i] = diSum === 0 ? 0 : (Math.abs(plusDI[i] - minusDI[i]) / diSum) * 100
    }
  }

  // Calculate ADX as smoothed DX
  const adxResult = new Array(bars.length).fill(null)
  let sumDX = 0
  let dxCount = 0

  for (let i = period - 1; i < bars.length && dxCount < period; i++) {
    if (dx[i] !== null) {
      sumDX += dx[i]
      dxCount++
    }
  }

  const firstAdxIdx = period - 1 + period - 1
  if (firstAdxIdx < bars.length) {
    adxResult[firstAdxIdx] = sumDX / period

    for (let i = firstAdxIdx + 1; i < bars.length; i++) {
      if (dx[i] !== null && adxResult[i - 1] !== null) {
        adxResult[i] = (adxResult[i - 1] * (period - 1) + dx[i]) / period
      }
    }
  }

  return { adx: adxResult, plusDI, minusDI }
}

/**
 * Commodity Channel Index (CCI)
 * Formula: (Typical Price - SMA(TP)) / (0.015 * Mean Deviation)
 *
 * @param {Object[]} bars - Array of OHLCV bars
 * @param {number} period - CCI period (typically 20)
 * @returns {number[]} Array of CCI values
 */
export function cci(bars, period = 20) {
  if (!bars || bars.length < period) {
    return []
  }

  // Calculate Typical Price: (High + Low + Close) / 3
  const tp = bars.map(b => (b.high + b.low + b.close) / 3)
  const tpSma = sma(tp, period)

  const result = new Array(bars.length).fill(null)

  for (let i = period - 1; i < bars.length; i++) {
    const slice = tp.slice(i - period + 1, i + 1)
    const mean = tpSma[i]

    // Calculate Mean Deviation
    let sumDev = 0
    for (const val of slice) {
      sumDev += Math.abs(val - mean)
    }
    const meanDev = sumDev / period

    if (meanDev === 0) {
      result[i] = 0
    } else {
      result[i] = (tp[i] - mean) / (0.015 * meanDev)
    }
  }

  return result
}

/**
 * Williams %R
 * Formula: (Highest High - Close) / (Highest High - Lowest Low) * -100
 *
 * @param {Object[]} bars - Array of OHLCV bars
 * @param {number} period - Lookback period (typically 14)
 * @returns {number[]} Array of Williams %R values (-100 to 0)
 */
export function williamsR(bars, period = 14) {
  if (!bars || bars.length < period) {
    return []
  }

  const result = new Array(bars.length).fill(null)

  for (let i = period - 1; i < bars.length; i++) {
    let highestHigh = bars[i].high
    let lowestLow = bars[i].low

    for (let j = 1; j < period; j++) {
      if (bars[i - j].high > highestHigh) highestHigh = bars[i - j].high
      if (bars[i - j].low < lowestLow) lowestLow = bars[i - j].low
    }

    const range = highestHigh - lowestLow
    result[i] = range === 0 ? -50 : ((highestHigh - bars[i].close) / range) * -100
  }

  return result
}

/**
 * On Balance Volume (OBV)
 * Cumulative volume indicator based on price direction
 *
 * @param {Object[]} bars - Array of OHLCV bars with volume
 * @returns {number[]} Array of OBV values
 */
export function obv(bars) {
  if (!bars || bars.length < 2) {
    return []
  }

  const result = new Array(bars.length).fill(null)
  result[0] = bars[0].volume || 0

  for (let i = 1; i < bars.length; i++) {
    const volume = bars[i].volume || 0
    const prevClose = bars[i - 1].close
    const currClose = bars[i].close

    if (currClose > prevClose) {
      result[i] = result[i - 1] + volume
    } else if (currClose < prevClose) {
      result[i] = result[i - 1] - volume
    } else {
      result[i] = result[i - 1]
    }
  }

  return result
}

/**
 * Volume Weighted Average Price (VWAP)
 * Cumulative (Price * Volume) / Cumulative Volume
 *
 * @param {Object[]} bars - Array of OHLCV bars with volume
 * @returns {number[]} Array of VWAP values
 */
export function vwap(bars) {
  if (!bars || bars.length < 1) {
    return []
  }

  const result = new Array(bars.length).fill(null)
  let cumulativeTPV = 0
  let cumulativeVolume = 0

  for (let i = 0; i < bars.length; i++) {
    const typicalPrice = (bars[i].high + bars[i].low + bars[i].close) / 3
    const volume = bars[i].volume || 0

    cumulativeTPV += typicalPrice * volume
    cumulativeVolume += volume

    result[i] = cumulativeVolume === 0 ? typicalPrice : cumulativeTPV / cumulativeVolume
  }

  return result
}

/**
 * Calculate all indicators for a given dataset
 * Convenience function for backtesting
 *
 * @param {Object[]} bars - Array of OHLCV bars
 * @returns {Object} Object containing all calculated indicators
 */
export function calculateAllIndicators(bars, options = {}) {
  const {
    includeMultiTimeframe = true,
    customSmaPeriods = [],
    rsiPeriod = 14, // Allow configurable RSI period (default: 14)
  } = options

  const closes = bars.map(b => b.close)
  const highs = bars.map(b => b.high)
  const lows = bars.map(b => b.low)

  // Calculate ADX and stochastic
  const adxResult = adx(bars, 14)
  const stochResult = stochastic(bars, 14, 3)

  const indicators = {
    sma20: sma(closes, 20),
    sma50: sma(closes, 50),
    sma200: sma(closes, 200),
    ema12: ema(closes, 12),
    ema26: ema(closes, 26),
    rsi14: rsi(closes, rsiPeriod), // Use configurable RSI period
    rsiPeriod: rsiPeriod, // Store the period used for display
    atr14: atr(bars, 14),
    bollingerBands: bollingerBands(closes, 20, 2),
    macd: macd(closes, 12, 26, 9),
    highest52Week: highestHigh(highs, 252),
    lowest52Week: lowestLow(lows, 252),
    // New indicators
    adx14: adxResult.adx,
    plusDI14: adxResult.plusDI,
    minusDI14: adxResult.minusDI,
    stochK: stochResult.k,
    stochD: stochResult.d,
    cci20: cci(bars, 20),
    williamsR14: williamsR(bars, 14),
    obv: obv(bars),
    vwap: vwap(bars),
  }

  // Calculate custom SMA periods if requested (for dynamic MA strategies)
  for (const period of customSmaPeriods) {
    const key = `sma${period}`
    if (!indicators[key]) {
      indicators[key] = sma(closes, period)
    }
  }

  // Calculate multi-timeframe indicators if enabled
  if (includeMultiTimeframe && bars.length >= 20) {
    // Weekly timeframe
    const weeklyBars = resampleToWeekly(bars)
    if (weeklyBars.length >= 4) {
      const weeklyCloses = weeklyBars.map(b => b.close)

      // Weekly RSI
      const weeklyRsi = rsi(weeklyCloses, 14)
      indicators.rsi14_weekly = expandToDaily(bars, weeklyBars, weeklyRsi, TIMEFRAMES.WEEKLY)

      // Weekly SMA
      const weeklySma20 = sma(weeklyCloses, 20)
      indicators.sma20_weekly = expandToDaily(bars, weeklyBars, weeklySma20, TIMEFRAMES.WEEKLY)

      // Weekly EMA
      const weeklyEma12 = ema(weeklyCloses, 12)
      indicators.ema12_weekly = expandToDaily(bars, weeklyBars, weeklyEma12, TIMEFRAMES.WEEKLY)

      // Weekly ADX
      const weeklyAdx = adx(weeklyBars, 14)
      indicators.adx14_weekly = expandToDaily(bars, weeklyBars, weeklyAdx.adx, TIMEFRAMES.WEEKLY)
    }

    // Monthly timeframe
    const monthlyBars = resampleToMonthly(bars)
    if (monthlyBars.length >= 3) {
      const monthlyCloses = monthlyBars.map(b => b.close)

      // Monthly RSI
      const monthlyRsi = rsi(monthlyCloses, 14)
      indicators.rsi14_monthly = expandToDaily(bars, monthlyBars, monthlyRsi, TIMEFRAMES.MONTHLY)

      // Monthly SMA
      const monthlySma12 = sma(monthlyCloses, 12)
      indicators.sma12_monthly = expandToDaily(bars, monthlyBars, monthlySma12, TIMEFRAMES.MONTHLY)

      // Monthly trend (above/below SMA)
      indicators.monthlyTrend = indicators.sma12_monthly.map((smaVal, i) =>
        smaVal && bars[i] ? (bars[i].close > smaVal ? 1 : -1) : 0
      )
    }
  }

  return indicators
}
