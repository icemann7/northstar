/**
 * Performance Metrics Module
 * Calculates risk-adjusted returns and trading statistics
 * All formulas follow industry standards (CFA/quantitative finance)
 */

import {
  mean as _mean,
  standardDeviation as _standardDeviation,
  correlation as _correlation,
} from './mathUtils'

// Re-export so existing consumers (e.g. metrics.test.js) keep working
export const standardDeviation = _standardDeviation
export const correlation = (r1, r2) => {
  const raw = _correlation(r1, r2)
  return raw === 0 ? 0 : Number(raw.toFixed(2))
}

// Risk-free rate assumption (annualized, e.g., 3-month T-bill)
const RISK_FREE_RATE = 0.05

// Trading days per year (for annualization)
const TRADING_DAYS_PER_YEAR = 252

/**
 * Calculate total return percentage
 *
 * @param {number} initialCapital - Starting capital
 * @param {number} finalValue - Ending portfolio value
 * @returns {number} Total return as percentage
 */
export function totalReturn(initialCapital, finalValue) {
  if (initialCapital <= 0) return 0
  return ((finalValue - initialCapital) / initialCapital) * 100
}

/**
 * Calculate Compound Annual Growth Rate (CAGR)
 *
 * @param {number} initialCapital - Starting capital
 * @param {number} finalValue - Ending portfolio value
 * @param {number} tradingDays - Number of trading days in backtest
 * @returns {number} CAGR as percentage
 */
export function cagr(initialCapital, finalValue, tradingDays) {
  if (initialCapital <= 0 || tradingDays <= 0) return 0
  if (tradingDays < 5) return 0 // Too few days for meaningful annualization
  const years = tradingDays / TRADING_DAYS_PER_YEAR
  const result = (Math.pow(finalValue / initialCapital, 1 / years) - 1) * 100
  // Cap at reasonable bounds to prevent display overflow
  if (!isFinite(result)) return 0
  return Math.max(-100, Math.min(result, 100000))
}

/**
 * Calculate daily returns from equity curve
 *
 * @param {number[]} equityCurve - Array of portfolio values over time
 * @returns {number[]} Array of daily return percentages
 */
export function dailyReturns(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) return []

  const returns = []
  for (let i = 1; i < equityCurve.length; i++) {
    const ret = (equityCurve[i] - equityCurve[i - 1]) / equityCurve[i - 1]
    returns.push(ret)
  }
  return returns
}

// standardDeviation is now imported from ./mathUtils and re-exported above

/**
 * Calculate Sharpe Ratio (annualized)
 * Formula: (Portfolio Return - Risk-Free Rate) / Portfolio Std Dev
 * Annualized by multiplying by sqrt(252)
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {number} riskFreeRate - Annual risk-free rate (default 0.05)
 * @returns {number} Annualized Sharpe Ratio
 */
export function sharpeRatio(equityCurve, riskFreeRate = RISK_FREE_RATE) {
  const returns = dailyReturns(equityCurve)
  if (returns.length < 2) return 0

  const avgDailyReturn = returns.reduce((a, b) => a + b, 0) / returns.length
  const dailyRiskFreeRate = riskFreeRate / TRADING_DAYS_PER_YEAR
  const stdDev = standardDeviation(returns)

  if (stdDev === 0) return 0

  const dailySharpe = (avgDailyReturn - dailyRiskFreeRate) / stdDev
  const annualizedSharpe = dailySharpe * Math.sqrt(TRADING_DAYS_PER_YEAR)

  return Number(annualizedSharpe.toFixed(2))
}

/**
 * Calculate Sortino Ratio (uses downside deviation only)
 * Better measure of risk-adjusted return for strategies with asymmetric returns
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {number} riskFreeRate - Annual risk-free rate
 * @returns {number} Annualized Sortino Ratio
 */
export function sortinoRatio(equityCurve, riskFreeRate = RISK_FREE_RATE) {
  const returns = dailyReturns(equityCurve)
  if (returns.length < 2) return 0

  const avgDailyReturn = returns.reduce((a, b) => a + b, 0) / returns.length
  const dailyRiskFreeRate = riskFreeRate / TRADING_DAYS_PER_YEAR

  // Calculate downside deviation (only negative returns)
  const negativeReturns = returns.filter(r => r < dailyRiskFreeRate)
  if (negativeReturns.length === 0) return Infinity

  const downsideSquares = negativeReturns.map(r => Math.pow(r - dailyRiskFreeRate, 2))
  const downsideDeviation = Math.sqrt(downsideSquares.reduce((a, b) => a + b, 0) / returns.length)

  if (downsideDeviation === 0) return 0

  const dailySortino = (avgDailyReturn - dailyRiskFreeRate) / downsideDeviation
  return Number((dailySortino * Math.sqrt(TRADING_DAYS_PER_YEAR)).toFixed(2))
}

/**
 * Calculate Maximum Drawdown
 * The largest peak-to-trough decline in portfolio value
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @returns {Object} { maxDrawdown: percentage, peakDate: index, troughDate: index }
 */
export function maxDrawdown(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) {
    return { maxDrawdown: 0, peakIndex: 0, troughIndex: 0 }
  }

  let maxDD = 0
  let peak = equityCurve[0]
  let peakIndex = 0
  let troughIndex = 0
  let currentPeakIndex = 0

  for (let i = 1; i < equityCurve.length; i++) {
    if (equityCurve[i] > peak) {
      peak = equityCurve[i]
      currentPeakIndex = i
    }

    const drawdown = (peak - equityCurve[i]) / peak

    if (drawdown > maxDD) {
      maxDD = drawdown
      peakIndex = currentPeakIndex
      troughIndex = i
    }
  }

  // Clamp drawdown — cannot exceed 100% (total loss)
  maxDD = Math.min(maxDD, 1.0)

  return {
    maxDrawdown: Number((maxDD * 100).toFixed(2)),
    peakIndex,
    troughIndex,
  }
}

/**
 * Calculate Calmar Ratio
 * Formula: CAGR / Max Drawdown
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {number} tradingDays - Number of trading days
 * @returns {number} Calmar Ratio
 */
export function calmarRatio(equityCurve, tradingDays) {
  if (!equityCurve || equityCurve.length < 2) return 0

  const initialCapital = equityCurve[0]
  const finalValue = equityCurve[equityCurve.length - 1]
  const cagrValue = cagr(initialCapital, finalValue, tradingDays)
  const { maxDrawdown: maxDD } = maxDrawdown(equityCurve)

  // Zero drawdown with positive returns is exceptional performance
  if (maxDD === 0) {
    return cagrValue > 0 ? Infinity : 0
  }
  return Number((cagrValue / maxDD).toFixed(2))
}

/**
 * Calculate trade statistics from completed trades
 *
 * IMPORTANT: Only SELL trades represent completed round-trips with realized P&L.
 * BUY trades are entry points and don't have realized P&L.
 * Win rate and all P&L-related stats are calculated from completed round-trips only.
 *
 * @param {Object[]} trades - Array of trade objects (both BUY and SELL)
 * @returns {Object} Trade statistics
 */
export function tradeStatistics(trades) {
  if (!trades || trades.length === 0) {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      avgWin: 0,
      avgLoss: 0,
      largestWin: 0,
      largestLoss: 0,
      profitFactor: 0,
      expectancy: 0,
      avgTrade: 0,
      avgHoldingDays: 0,
    }
  }

  // Only count SELL trades as completed round-trips (they have realized P&L)
  // BUY trades are entries and don't have pnl property
  const completedTrades = trades.filter(t => t.type === 'SELL' && t.pnl !== undefined)

  if (completedTrades.length === 0) {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      avgWin: 0,
      avgLoss: 0,
      largestWin: 0,
      largestLoss: 0,
      profitFactor: 0,
      expectancy: 0,
      avgTrade: 0,
      avgHoldingDays: 0,
    }
  }

  const winners = completedTrades.filter(t => t.pnl > 0)
  const losers = completedTrades.filter(t => t.pnl < 0)

  const totalTrades = completedTrades.length
  const winningTrades = winners.length
  const losingTrades = losers.length
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0

  const grossProfit = winners.reduce((sum, t) => sum + t.pnl, 0)
  const grossLoss = Math.abs(losers.reduce((sum, t) => sum + t.pnl, 0))

  const avgWin = winningTrades > 0 ? grossProfit / winningTrades : 0
  const avgLoss = losingTrades > 0 ? -grossLoss / losingTrades : 0

  const largestWin = winners.length > 0 ? Math.max(...winners.map(t => t.pnl)) : 0
  const largestLoss = losers.length > 0 ? Math.min(...losers.map(t => t.pnl)) : 0

  // Profit Factor: ratio of gross profit to gross loss
  // If no losses, show Infinity (will be displayed as "N/A" in UI)
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0

  const totalPnL = completedTrades.reduce((sum, t) => sum + t.pnl, 0)
  const avgTrade = totalTrades > 0 ? totalPnL / totalTrades : 0

  // Expectancy = (Win Rate * Avg Win) + (Loss Rate * Avg Loss)
  // Note: avgLoss is already negative
  const expectancy = (winRate / 100) * avgWin + (1 - winRate / 100) * avgLoss

  // Calculate average holding period in days
  // Match each SELL trade with its corresponding BUY trade to compute holding duration
  let totalHoldingDays = 0
  let holdingCount = 0

  const buyTrades = trades.filter(t => t.type === 'BUY')

  for (const sellTrade of completedTrades) {
    // Find the most recent BUY trade for this symbol that occurred before the SELL
    const matchingBuy = buyTrades.find(
      buy =>
        buy.symbol === sellTrade.symbol &&
        new Date(buy.executionDate) <= new Date(sellTrade.executionDate)
    )

    if (matchingBuy) {
      const entryDate = new Date(matchingBuy.executionDate)
      const exitDate = new Date(sellTrade.executionDate)
      const holdingDays = Math.max(1, Math.round((exitDate - entryDate) / (1000 * 60 * 60 * 24)))
      totalHoldingDays += holdingDays
      holdingCount++
    }
  }

  const avgHoldingDays = holdingCount > 0 ? Math.round(totalHoldingDays / holdingCount) : 0

  // Calculate total slippage costs from all trades
  const totalSlippageCosts = trades.reduce((sum, t) => sum + Math.abs(t.slippage || 0), 0)

  // Count total orders (all trades including both BUY and SELL)
  const totalOrders = trades.length

  return {
    totalTrades,
    totalOrders,
    winningTrades,
    losingTrades,
    winRate: Number(winRate.toFixed(1)),
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
    largestWin: Number(largestWin.toFixed(2)),
    largestLoss: Number(largestLoss.toFixed(2)),
    profitFactor: profitFactor === Infinity ? Infinity : Number(profitFactor.toFixed(2)),
    expectancy: Number(expectancy.toFixed(2)),
    avgTrade: Number(avgTrade.toFixed(2)),
    avgHoldingDays,
    totalSlippageCosts: Number(totalSlippageCosts.toFixed(2)),
  }
}

/**
 * Calculate monthly returns from equity curve
 *
 * @param {Object[]} equityWithDates - Array of { date: string, value: number }
 * @returns {Object[]} Array of { month: string, return: number }
 */
export function monthlyReturns(equityWithDates) {
  if (!equityWithDates || equityWithDates.length < 2) return []

  const monthlyData = new Map()

  // Group by month
  for (const point of equityWithDates) {
    const month = point.date.substring(0, 7) // YYYY-MM
    if (!monthlyData.has(month)) {
      monthlyData.set(month, { first: point.value, last: point.value })
    } else {
      monthlyData.get(month).last = point.value
    }
  }

  // Calculate returns
  const returns = []
  let prevValue = null

  for (const [month, data] of monthlyData) {
    if (prevValue !== null) {
      const ret = ((data.last - prevValue) / prevValue) * 100
      returns.push({ month, return: Number(ret.toFixed(2)) })
    }
    prevValue = data.last
  }

  return returns
}

/**
 * Calculate Value at Risk (VaR)
 * The maximum expected loss at a given confidence level
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {number} confidenceLevel - Confidence level (default 0.95 = 95%)
 * @returns {number} VaR as a positive percentage (expected loss)
 */
export function valueAtRisk(equityCurve, confidenceLevel = 0.95) {
  const returns = dailyReturns(equityCurve)
  if (returns.length < 2) return 0

  // Sort returns ascending (worst to best)
  const sortedReturns = [...returns].sort((a, b) => a - b)

  // Find the percentile index
  const index = Math.floor((1 - confidenceLevel) * sortedReturns.length)
  const varValue = sortedReturns[index] || sortedReturns[0]

  // Return as positive percentage (represents potential loss)
  return Number((Math.abs(varValue) * 100).toFixed(2))
}

/**
 * Calculate Conditional Value at Risk (CVaR / Expected Shortfall)
 * The expected loss given that losses exceed VaR threshold
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {number} confidenceLevel - Confidence level (default 0.95)
 * @returns {number} CVaR as a positive percentage
 */
export function conditionalVaR(equityCurve, confidenceLevel = 0.95) {
  const returns = dailyReturns(equityCurve)
  if (returns.length < 2) return 0

  // Sort returns ascending
  const sortedReturns = [...returns].sort((a, b) => a - b)

  // Find returns below VaR threshold
  const cutoffIndex = Math.floor((1 - confidenceLevel) * sortedReturns.length)
  const tailReturns = sortedReturns.slice(0, Math.max(cutoffIndex, 1))

  // Calculate average of tail returns
  const avgTailReturn = tailReturns.reduce((a, b) => a + b, 0) / tailReturns.length

  return Number((Math.abs(avgTailReturn) * 100).toFixed(2))
}

/**
 * Calculate Beta (market sensitivity)
 * Measures how the strategy moves relative to the benchmark
 *
 * @param {number[]} strategyReturns - Array of strategy returns
 * @param {number[]} benchmarkReturns - Array of benchmark returns
 * @returns {number} Beta coefficient
 */
export function beta(strategyReturns, benchmarkReturns) {
  if (!strategyReturns || !benchmarkReturns || strategyReturns.length < 2) return 0
  if (strategyReturns.length !== benchmarkReturns.length) return 0

  const n = strategyReturns.length
  const meanStrategy = strategyReturns.reduce((a, b) => a + b, 0) / n
  const meanBenchmark = benchmarkReturns.reduce((a, b) => a + b, 0) / n

  let covariance = 0
  let benchmarkVariance = 0

  for (let i = 0; i < n; i++) {
    const strategyDiff = strategyReturns[i] - meanStrategy
    const benchmarkDiff = benchmarkReturns[i] - meanBenchmark
    covariance += strategyDiff * benchmarkDiff
    benchmarkVariance += benchmarkDiff * benchmarkDiff
  }

  covariance /= n
  benchmarkVariance /= n

  if (benchmarkVariance === 0) return 0
  return Number((covariance / benchmarkVariance).toFixed(2))
}

/**
 * Calculate Alpha (Jensen's Alpha)
 * Measures excess return relative to expected return given beta
 *
 * @param {number[]} strategyReturns - Array of strategy returns
 * @param {number[]} benchmarkReturns - Array of benchmark returns
 * @param {number} riskFreeRate - Annual risk-free rate
 * @returns {number} Annualized alpha as percentage
 */
export function alpha(strategyReturns, benchmarkReturns, riskFreeRate = RISK_FREE_RATE) {
  if (!strategyReturns || !benchmarkReturns || strategyReturns.length < 2) return 0

  const betaValue = beta(strategyReturns, benchmarkReturns)
  const dailyRf = riskFreeRate / TRADING_DAYS_PER_YEAR

  const avgStrategyReturn = strategyReturns.reduce((a, b) => a + b, 0) / strategyReturns.length
  const avgBenchmarkReturn = benchmarkReturns.reduce((a, b) => a + b, 0) / benchmarkReturns.length

  // Daily alpha
  const dailyAlpha = avgStrategyReturn - dailyRf - betaValue * (avgBenchmarkReturn - dailyRf)

  // Annualize
  const annualizedAlpha = dailyAlpha * TRADING_DAYS_PER_YEAR * 100
  return Number(annualizedAlpha.toFixed(2))
}

/**
 * Calculate Recovery Factor
 * Net profit divided by maximum drawdown - measures efficiency of risk-taking
 *
 * @param {number} netProfit - Total net profit
 * @param {number} maxDrawdownValue - Maximum drawdown percentage (positive)
 * @returns {number} Recovery factor
 */
export function recoveryFactor(netProfit, maxDrawdownValue) {
  if (!maxDrawdownValue || maxDrawdownValue === 0) return 0
  return Number((netProfit / maxDrawdownValue).toFixed(2))
}

/**
 * Calculate consecutive loss statistics
 * Tracks the maximum consecutive losing trades and related metrics
 *
 * @param {Object[]} trades - Array of trade objects
 * @returns {Object} Consecutive loss statistics
 */
export function consecutiveLossStats(trades) {
  const completedTrades = trades.filter(t => t.type === 'SELL' && t.pnl !== undefined)

  if (completedTrades.length === 0) {
    return {
      maxConsecutiveLosses: 0,
      maxConsecutiveWins: 0,
      currentStreak: 0,
      currentStreakType: 'none',
      avgLossStreak: 0,
      avgWinStreak: 0,
    }
  }

  let maxConsecutiveLosses = 0
  let maxConsecutiveWins = 0
  let currentLossStreak = 0
  let currentWinStreak = 0
  const lossStreaks = []
  const winStreaks = []

  for (const trade of completedTrades) {
    if (trade.pnl < 0) {
      currentLossStreak++
      if (currentWinStreak > 0) {
        winStreaks.push(currentWinStreak)
        currentWinStreak = 0
      }
      maxConsecutiveLosses = Math.max(maxConsecutiveLosses, currentLossStreak)
    } else if (trade.pnl > 0) {
      currentWinStreak++
      if (currentLossStreak > 0) {
        lossStreaks.push(currentLossStreak)
        currentLossStreak = 0
      }
      maxConsecutiveWins = Math.max(maxConsecutiveWins, currentWinStreak)
    }
  }

  // Capture final streaks
  if (currentLossStreak > 0) lossStreaks.push(currentLossStreak)
  if (currentWinStreak > 0) winStreaks.push(currentWinStreak)

  const avgLossStreak =
    lossStreaks.length > 0 ? lossStreaks.reduce((a, b) => a + b, 0) / lossStreaks.length : 0
  const avgWinStreak =
    winStreaks.length > 0 ? winStreaks.reduce((a, b) => a + b, 0) / winStreaks.length : 0

  // Determine current streak
  let currentStreak = 0
  let currentStreakType = 'none'
  if (currentLossStreak > 0) {
    currentStreak = currentLossStreak
    currentStreakType = 'loss'
  } else if (currentWinStreak > 0) {
    currentStreak = currentWinStreak
    currentStreakType = 'win'
  }

  return {
    maxConsecutiveLosses,
    maxConsecutiveWins,
    currentStreak,
    currentStreakType,
    avgLossStreak: Number(avgLossStreak.toFixed(1)),
    avgWinStreak: Number(avgWinStreak.toFixed(1)),
  }
}

/**
 * Calculate Ulcer Index
 * Measures downside volatility using squared drawdowns
 * Lower is better (less pain)
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @returns {number} Ulcer Index
 */
export function ulcerIndex(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) return 0

  let peak = equityCurve[0]
  let sumSquaredDrawdowns = 0

  for (let i = 0; i < equityCurve.length; i++) {
    if (equityCurve[i] > peak) {
      peak = equityCurve[i]
    }
    const drawdown = ((peak - equityCurve[i]) / peak) * 100
    sumSquaredDrawdowns += drawdown * drawdown
  }

  return Number(Math.sqrt(sumSquaredDrawdowns / equityCurve.length).toFixed(2))
}

// correlation is now imported from ./mathUtils and re-exported above (with .toFixed(2) wrapper)

/**
 * Calculate Information Ratio
 * Measures risk-adjusted excess return relative to benchmark
 *
 * @param {number[]} strategyReturns - Strategy returns
 * @param {number[]} benchmarkReturns - Benchmark returns
 * @returns {number} Annualized Information Ratio
 */
export function informationRatio(strategyReturns, benchmarkReturns) {
  if (!strategyReturns || !benchmarkReturns || strategyReturns.length < 2) return 0
  if (strategyReturns.length !== benchmarkReturns.length) return 0

  // Calculate tracking difference (excess returns)
  const excessReturns = strategyReturns.map((r, i) => r - benchmarkReturns[i])

  const avgExcess = excessReturns.reduce((a, b) => a + b, 0) / excessReturns.length
  const trackingError = standardDeviation(excessReturns)

  if (trackingError === 0) return 0

  // Annualize
  const annualizedIR = (avgExcess / trackingError) * Math.sqrt(TRADING_DAYS_PER_YEAR)
  return Number(annualizedIR.toFixed(2))
}

/**
 * Calculate Drawdown Duration statistics
 * Measures how long drawdowns last on average and maximum
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @returns {Object} Drawdown duration statistics
 */
export function drawdownDuration(equityCurve) {
  if (!equityCurve || equityCurve.length < 2) {
    return { maxDuration: 0, avgDuration: 0, currentDuration: 0 }
  }

  let peak = equityCurve[0]
  let currentDuration = 0
  let maxDuration = 0
  const durations = []

  for (let i = 0; i < equityCurve.length; i++) {
    if (equityCurve[i] >= peak) {
      // New high reached
      if (currentDuration > 0) {
        durations.push(currentDuration)
      }
      peak = equityCurve[i]
      currentDuration = 0
    } else {
      // In drawdown
      currentDuration++
      maxDuration = Math.max(maxDuration, currentDuration)
    }
  }

  const avgDuration =
    durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0

  return {
    maxDuration,
    avgDuration: Math.round(avgDuration),
    currentDuration,
  }
}

/**
 * Calculate all performance metrics for a backtest result
 *
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {Object[]} trades - Array of trade objects
 * @param {number} initialCapital - Starting capital
 * @param {number} tradingDays - Number of trading days in backtest
 * @param {Object} options - Optional parameters (benchmarkReturns, etc.)
 * @returns {Object} All performance metrics
 */
export function calculateAllMetrics(
  equityCurve,
  trades,
  initialCapital,
  tradingDays,
  options = {}
) {
  const finalValue = equityCurve[equityCurve.length - 1]
  const tradeStats = tradeStatistics(trades)
  const { maxDrawdown: maxDD, peakIndex, troughIndex } = maxDrawdown(equityCurve)
  const consecutiveStats = consecutiveLossStats(trades)
  const ddDuration = drawdownDuration(equityCurve)

  // Calculate returns for advanced metrics
  const strategyReturns = dailyReturns(equityCurve)

  // Base metrics
  const metrics = {
    // Returns
    totalReturn: Number(totalReturn(initialCapital, finalValue).toFixed(2)),
    cagr: Number(cagr(initialCapital, finalValue, tradingDays).toFixed(2)),
    initialCapital,
    finalValue: Number(finalValue.toFixed(2)),
    totalProfit: Number((finalValue - initialCapital).toFixed(2)),

    // Risk Metrics
    sharpeRatio: sharpeRatio(equityCurve),
    sortinoRatio: sortinoRatio(equityCurve),
    maxDrawdown: -maxDD, // Return as negative percentage
    calmarRatio: calmarRatio(equityCurve, tradingDays),

    // Advanced Risk Metrics
    valueAtRisk: valueAtRisk(equityCurve, 0.95),
    conditionalVaR: conditionalVaR(equityCurve, 0.95),
    ulcerIndex: ulcerIndex(equityCurve),
    recoveryFactor: recoveryFactor(finalValue - initialCapital, maxDD),

    // Drawdown Duration
    maxDrawdownDuration: ddDuration.maxDuration,
    avgDrawdownDuration: ddDuration.avgDuration,
    currentDrawdownDuration: ddDuration.currentDuration,

    // Trade Statistics
    ...tradeStats,

    // Consecutive Trade Statistics
    ...consecutiveStats,

    // Additional Info
    tradingDays,
    maxDrawdownPeakIndex: peakIndex,
    maxDrawdownTroughIndex: troughIndex,
  }

  // Add benchmark comparison metrics if benchmark returns provided
  if (options.benchmarkReturns && options.benchmarkReturns.length > 0) {
    const benchReturns = options.benchmarkReturns
    // Align lengths if necessary
    const minLength = Math.min(strategyReturns.length, benchReturns.length)
    const alignedStrategy = strategyReturns.slice(0, minLength)
    const alignedBenchmark = benchReturns.slice(0, minLength)

    metrics.alpha = alpha(alignedStrategy, alignedBenchmark)
    metrics.beta = beta(alignedStrategy, alignedBenchmark)
    metrics.correlation = correlation(alignedStrategy, alignedBenchmark)
    metrics.informationRatio = informationRatio(alignedStrategy, alignedBenchmark)
  }

  return metrics
}

/**
 * Calculate Omega Ratio
 * Probability-weighted ratio of gains vs losses relative to threshold
 * Higher is better; > 1 indicates positive expected returns above threshold
 *
 * @param {number[]} returns - Array of returns (decimal)
 * @param {number} threshold - Minimum acceptable return threshold (default 0)
 * @returns {number} Omega ratio
 */
export function omegaRatio(returns, threshold = 0) {
  if (!returns || returns.length < 2) return 0

  let gains = 0
  let losses = 0

  for (const r of returns) {
    if (r > threshold) {
      gains += r - threshold
    } else {
      losses += threshold - r
    }
  }

  if (losses === 0) return gains > 0 ? Infinity : 1
  return Number((gains / losses).toFixed(2))
}

/**
 * Calculate Tail Ratio
 * Right tail (95th percentile) / Left tail (5th percentile)
 * Measures asymmetry of return distribution
 * > 1 indicates positive skew (larger upside than downside)
 *
 * @param {number[]} returns - Array of returns (decimal)
 * @param {number} percentile - Percentile for tails (default 5)
 * @returns {number} Tail ratio
 */
export function tailRatio(returns, percentile = 5) {
  if (!returns || returns.length < 20) return 1

  const sorted = [...returns].sort((a, b) => a - b)
  const n = sorted.length

  const leftIndex = Math.floor((n * percentile) / 100)
  const rightIndex = Math.floor((n * (100 - percentile)) / 100)

  const leftTail = Math.abs(sorted[leftIndex])
  const rightTail = sorted[rightIndex]

  if (leftTail === 0) return rightTail > 0 ? Infinity : 1
  return Number((rightTail / leftTail).toFixed(2))
}

/**
 * Detailed win/loss streak analysis
 * @param {Object[]} trades - Array of trade objects with pnl
 * @returns {Object} Streak analysis results
 */
export function streakAnalysis(trades) {
  if (!trades || trades.length === 0) {
    return {
      maxWinStreak: 0,
      maxLossStreak: 0,
      avgWinStreak: 0,
      avgLossStreak: 0,
      currentStreak: 0,
      currentStreakType: null,
      winStreakDistribution: {},
      lossStreakDistribution: {},
      pnlDuringMaxWinStreak: 0,
      pnlDuringMaxLossStreak: 0,
      avgRecoveryFromLossStreak: 0,
    }
  }

  const winStreaks = []
  const lossStreaks = []
  let currentWinStreak = 0
  let currentLossStreak = 0
  let currentWinStreakPnl = 0
  let currentLossStreakPnl = 0
  let maxWinStreakPnl = 0
  let maxLossStreakPnl = 0

  // Recovery tracking
  const recoveryTrades = []
  let inRecovery = false
  let recoveryStart = 0

  for (let i = 0; i < trades.length; i++) {
    const trade = trades[i]
    const pnl = trade.pnl || 0
    const isWin = pnl >= 0

    if (isWin) {
      // End loss streak if any
      if (currentLossStreak > 0) {
        lossStreaks.push(currentLossStreak)
        if (Math.abs(currentLossStreakPnl) > Math.abs(maxLossStreakPnl)) {
          maxLossStreakPnl = currentLossStreakPnl
        }
        inRecovery = true
        recoveryStart = i
      }
      currentLossStreak = 0
      currentLossStreakPnl = 0

      // Continue win streak
      currentWinStreak++
      currentWinStreakPnl += pnl

      // Check recovery
      if (inRecovery) {
        recoveryTrades.push(i - recoveryStart)
        inRecovery = false
      }
    } else {
      // End win streak if any
      if (currentWinStreak > 0) {
        winStreaks.push(currentWinStreak)
        if (currentWinStreakPnl > maxWinStreakPnl) {
          maxWinStreakPnl = currentWinStreakPnl
        }
      }
      currentWinStreak = 0
      currentWinStreakPnl = 0

      // Continue loss streak
      currentLossStreak++
      currentLossStreakPnl += pnl
    }
  }

  // Handle final streak
  if (currentWinStreak > 0) winStreaks.push(currentWinStreak)
  if (currentLossStreak > 0) lossStreaks.push(currentLossStreak)

  // Calculate distributions
  const winStreakDist = {}
  winStreaks.forEach(s => {
    winStreakDist[s] = (winStreakDist[s] || 0) + 1
  })

  const lossStreakDist = {}
  lossStreaks.forEach(s => {
    lossStreakDist[s] = (lossStreakDist[s] || 0) + 1
  })

  const avgRecovery =
    recoveryTrades.length > 0
      ? recoveryTrades.reduce((a, b) => a + b, 0) / recoveryTrades.length
      : 0

  return {
    maxWinStreak: Math.max(...winStreaks, 0),
    maxLossStreak: Math.max(...lossStreaks, 0),
    avgWinStreak:
      winStreaks.length > 0
        ? Number((winStreaks.reduce((a, b) => a + b, 0) / winStreaks.length).toFixed(1))
        : 0,
    avgLossStreak:
      lossStreaks.length > 0
        ? Number((lossStreaks.reduce((a, b) => a + b, 0) / lossStreaks.length).toFixed(1))
        : 0,
    currentStreak: currentWinStreak > 0 ? currentWinStreak : -currentLossStreak,
    currentStreakType: currentWinStreak > 0 ? 'win' : currentLossStreak > 0 ? 'loss' : null,
    winStreakDistribution: winStreakDist,
    lossStreakDistribution: lossStreakDist,
    pnlDuringMaxWinStreak: Number(maxWinStreakPnl.toFixed(2)),
    pnlDuringMaxLossStreak: Number(maxLossStreakPnl.toFixed(2)),
    avgRecoveryFromLossStreak: Number(avgRecovery.toFixed(1)),
  }
}

/**
 * Calculate time in market (percentage of days with open positions)
 * Matches BUY/SHORT trades with subsequent SELL/COVER trades by symbol
 * to determine actual holding periods.
 * @param {Object[]} trades - Array of trade objects with type, symbol, executionDate
 * @param {Object[]} equityWithDates - Array of { date, value }
 * @returns {number} Percentage of time in market (0-100)
 */
export function timeInMarket(trades, equityWithDates) {
  if (!trades?.length || !equityWithDates?.length) {
    return 0
  }

  const tradeDates = new Set()
  const tradesBySymbol = new Map()

  // Group trades by symbol
  for (const trade of trades) {
    if (!tradesBySymbol.has(trade.symbol)) {
      tradesBySymbol.set(trade.symbol, [])
    }
    tradesBySymbol.get(trade.symbol).push(trade)
  }

  // Match BUY/SHORT with SELL/COVER to calculate holding periods
  for (const [, symbolTrades] of tradesBySymbol) {
    const sorted = [...symbolTrades].sort(
      (a, b) => new Date(a.executionDate) - new Date(b.executionDate)
    )

    let entryDate = null

    for (const trade of sorted) {
      if (trade.type === 'BUY' || trade.type === 'SHORT') {
        entryDate = trade.executionDate
      } else if ((trade.type === 'SELL' || trade.type === 'COVER') && entryDate) {
        // Add all dates in the holding period
        const start = new Date(entryDate)
        const end = new Date(trade.executionDate)
        const current = new Date(start)

        while (current <= end) {
          tradeDates.add(current.toISOString().split('T')[0])
          current.setDate(current.getDate() + 1)
        }
        entryDate = null
      }
    }

    // Handle open positions (entry without exit)
    if (entryDate) {
      const start = new Date(entryDate)
      const end = new Date(equityWithDates[equityWithDates.length - 1].date)
      const current = new Date(start)

      while (current <= end) {
        tradeDates.add(current.toISOString().split('T')[0])
        current.setDate(current.getDate() + 1)
      }
    }
  }

  const totalDays = equityWithDates.length
  const daysInMarket = tradeDates.size

  return Number(((daysInMarket / totalDays) * 100).toFixed(1))
}

/**
 * Calculate exposure analysis
 * @param {Object[]} equityWithDates - Array of { date, value }
 * @param {Map} dailyPositions - Map of date -> positions
 * @param {number} initialCapital - Starting capital
 * @returns {Object} Exposure statistics
 */
export function exposureAnalysis(equityWithDates, _dailyPositions, _initialCapital) {
  if (!equityWithDates || equityWithDates.length === 0) {
    return {
      avgExposure: 0,
      maxExposure: 0,
      minExposure: 0,
      exposureVolatility: 0,
    }
  }

  // If we don't have daily positions, estimate from equity movements
  const exposures = []

  for (let i = 1; i < equityWithDates.length; i++) {
    const dailyChange = Math.abs(equityWithDates[i].value - equityWithDates[i - 1].value)
    const avgValue = (equityWithDates[i].value + equityWithDates[i - 1].value) / 2
    // Estimate exposure from daily volatility (rough approximation)
    const impliedExposure = dailyChange / avgValue > 0.001 ? 100 : 0
    exposures.push(impliedExposure)
  }

  if (exposures.length === 0) {
    return {
      avgExposure: 0,
      maxExposure: 0,
      minExposure: 0,
      exposureVolatility: 0,
    }
  }

  const avgExposure = exposures.reduce((a, b) => a + b, 0) / exposures.length
  const maxExposure = Math.max(...exposures)
  const minExposure = Math.min(...exposures)
  const expStdDev = standardDeviation(exposures.map(e => e / 100))

  return {
    avgExposure: Number(avgExposure.toFixed(1)),
    maxExposure: Number(maxExposure.toFixed(1)),
    minExposure: Number(minExposure.toFixed(1)),
    exposureVolatility: Number((expStdDev * 100).toFixed(1)),
  }
}

/**
 * Calculate Kurtosis (measure of tail risk)
 * Higher kurtosis = fatter tails = more extreme events
 * @param {number[]} returns - Array of returns
 * @returns {number} Excess kurtosis (normal distribution = 0)
 */
export function kurtosis(returns) {
  if (!returns || returns.length < 4) return 0

  const n = returns.length
  const mean = returns.reduce((a, b) => a + b, 0) / n
  const stdDev = standardDeviation(returns)

  if (stdDev === 0) return 0

  const fourthMoment = returns.reduce((sum, r) => sum + Math.pow((r - mean) / stdDev, 4), 0) / n
  const excessKurtosis = fourthMoment - 3 // Subtract 3 for excess kurtosis

  return Number(excessKurtosis.toFixed(2))
}

/**
 * Calculate Skewness (measure of return distribution asymmetry)
 * Positive skew = longer right tail, Negative skew = longer left tail
 * @param {number[]} returns - Array of returns
 * @returns {number} Skewness
 */
export function skewness(returns) {
  if (!returns || returns.length < 3) return 0

  const n = returns.length
  const mean = returns.reduce((a, b) => a + b, 0) / n
  const stdDev = standardDeviation(returns)

  if (stdDev === 0) return 0

  const thirdMoment = returns.reduce((sum, r) => sum + Math.pow((r - mean) / stdDev, 3), 0) / n

  return Number(thirdMoment.toFixed(2))
}

/**
 * Calculate Gain-to-Pain ratio
 * Sum of all returns / Absolute sum of negative returns
 * @param {number[]} returns - Array of returns
 * @returns {number} Gain-to-Pain ratio
 */
export function gainToPainRatio(returns) {
  if (!returns || returns.length === 0) return 0

  const totalReturn = returns.reduce((a, b) => a + b, 0)
  const pain = returns.filter(r => r < 0).reduce((a, b) => a + Math.abs(b), 0)

  if (pain === 0) return totalReturn > 0 ? Infinity : 0
  return Number((totalReturn / pain).toFixed(2))
}

/**
 * Calculate Profit Factor (from returns)
 * Gross profits / Gross losses
 * @param {number[]} returns - Array of returns
 * @returns {number} Profit factor
 */
export function profitFactorFromReturns(returns) {
  if (!returns || returns.length === 0) return 0

  const grossProfit = returns.filter(r => r > 0).reduce((a, b) => a + b, 0)
  const grossLoss = Math.abs(returns.filter(r => r < 0).reduce((a, b) => a + b, 0))

  if (grossLoss === 0) return grossProfit > 0 ? Infinity : 0
  return Number((grossProfit / grossLoss).toFixed(2))
}

/**
 * Enhanced metrics calculation including new institutional metrics
 * @param {number[]} equityCurve - Array of portfolio values
 * @param {Object[]} trades - Array of trade objects
 * @param {number} initialCapital - Starting capital
 * @param {number} tradingDays - Number of trading days
 * @param {Object} options - Additional options
 * @returns {Object} Extended metrics object
 */
export function calculateExtendedMetrics(
  equityCurve,
  trades,
  initialCapital,
  tradingDays,
  options = {}
) {
  // Get base metrics
  const baseMetrics = calculateAllMetrics(equityCurve, trades, initialCapital, tradingDays, options)

  // Calculate returns for extended metrics
  const returns = dailyReturns(equityCurve)

  // Add extended metrics
  const extendedMetrics = {
    ...baseMetrics,

    // Distribution metrics
    omegaRatio: omegaRatio(returns),
    tailRatio: tailRatio(returns),
    skewness: skewness(returns),
    kurtosis: kurtosis(returns),
    gainToPainRatio: gainToPainRatio(returns),

    // Streak analysis
    streakAnalysis: streakAnalysis(trades),

    // Time analysis
    timeInMarket: timeInMarket(trades, options.equityWithDates),

    // Exposure analysis
    exposureAnalysis: exposureAnalysis(
      options.equityWithDates,
      options.dailyPositions,
      initialCapital
    ),
  }

  return extendedMetrics
}

// ============================================================================
// ROLLING WINDOW METRICS
// Calculate performance metrics over rolling time windows to understand
// consistency and performance variation over time
// ============================================================================

/**
 * Calculate annualized return from an equity curve window
 * @param {number[]} equityWindow - Array of portfolio values for the window
 * @returns {number} Annualized return as decimal
 */
function annualizedReturnFromWindow(equityWindow) {
  if (!equityWindow || equityWindow.length < 2) return 0
  const startValue = equityWindow[0]
  const endValue = equityWindow[equityWindow.length - 1]
  const days = equityWindow.length
  const years = days / TRADING_DAYS_PER_YEAR
  if (years <= 0 || startValue <= 0) return 0
  return Math.pow(endValue / startValue, 1 / years) - 1
}

/**
 * Calculate annualized volatility from daily returns
 * @param {number[]} returns - Array of daily returns
 * @returns {number} Annualized volatility as decimal
 */
function annualizedVolatilityFromReturns(returns) {
  if (!returns || returns.length < 2) return 0
  const stdDev = standardDeviation(returns)
  return stdDev * Math.sqrt(TRADING_DAYS_PER_YEAR)
}

/**
 * Calculate max drawdown for an equity window
 * @param {number[]} equityWindow - Array of portfolio values
 * @returns {number} Max drawdown as decimal (positive value)
 */
function maxDrawdownFromWindow(equityWindow) {
  if (!equityWindow || equityWindow.length < 2) return 0

  let maxDD = 0
  let peak = equityWindow[0]

  for (let i = 1; i < equityWindow.length; i++) {
    if (equityWindow[i] > peak) {
      peak = equityWindow[i]
    }
    const drawdown = (peak - equityWindow[i]) / peak
    maxDD = Math.max(maxDD, drawdown)
  }

  return maxDD
}

/**
 * Calculate rolling metrics for a single window size
 * Returns arrays of metric values over time
 *
 * @param {Object[]} equityWithDates - Array of { date: string, value: number }
 * @param {number} windowSize - Number of days in the rolling window
 * @param {number} riskFreeRate - Annual risk-free rate for Sharpe calculation
 * @returns {Object} Rolling metrics arrays
 */
export function calculateRollingMetrics(
  equityWithDates,
  windowSize = 252,
  riskFreeRate = RISK_FREE_RATE
) {
  if (!equityWithDates || equityWithDates.length <= windowSize) {
    return {
      dates: [],
      rollingSharpe: [],
      rollingReturns: [],
      rollingVolatility: [],
      rollingMaxDrawdown: [],
    }
  }

  const results = {
    dates: [],
    rollingSharpe: [],
    rollingReturns: [],
    rollingVolatility: [],
    rollingMaxDrawdown: [],
  }

  // Slide the window across the equity curve
  for (let i = windowSize; i < equityWithDates.length; i++) {
    // Extract window data
    const windowData = equityWithDates.slice(i - windowSize, i)
    const windowValues = windowData.map(d => d.value)
    const windowReturns = dailyReturns(windowValues)

    // Calculate metrics for this window
    const annReturn = annualizedReturnFromWindow(windowValues)
    const annVolatility = annualizedVolatilityFromReturns(windowReturns)
    const windowMaxDD = maxDrawdownFromWindow(windowValues)

    // Calculate Sharpe ratio for window
    const avgDailyReturn =
      windowReturns.length > 0 ? windowReturns.reduce((a, b) => a + b, 0) / windowReturns.length : 0
    const dailyRf = riskFreeRate / TRADING_DAYS_PER_YEAR
    const dailyStdDev = standardDeviation(windowReturns)
    const windowSharpe =
      dailyStdDev > 0
        ? ((avgDailyReturn - dailyRf) / dailyStdDev) * Math.sqrt(TRADING_DAYS_PER_YEAR)
        : 0

    // Store results
    results.dates.push(equityWithDates[i].date)
    results.rollingSharpe.push(Number(windowSharpe.toFixed(2)))
    results.rollingReturns.push(Number((annReturn * 100).toFixed(2)))
    results.rollingVolatility.push(Number((annVolatility * 100).toFixed(2)))
    results.rollingMaxDrawdown.push(Number((windowMaxDD * 100).toFixed(2)))
  }

  return results
}

/**
 * Calculate rolling metrics for multiple window sizes
 * Common windows: 63 days (~3 months), 126 days (~6 months), 252 days (~1 year)
 *
 * @param {Object[]} equityWithDates - Array of { date: string, value: number }
 * @param {number[]} windows - Array of window sizes in days
 * @param {number} riskFreeRate - Annual risk-free rate
 * @returns {Object} Object with rolling metrics for each window size
 */
export function calculateRollingWindows(
  equityWithDates,
  windows = [63, 126, 252],
  riskFreeRate = RISK_FREE_RATE
) {
  if (!equityWithDates || equityWithDates.length === 0) {
    return {}
  }

  const result = {}

  for (const windowSize of windows) {
    const key = `${windowSize}d`
    result[key] = calculateRollingMetrics(equityWithDates, windowSize, riskFreeRate)
  }

  return result
}

/**
 * Get rolling metrics summary statistics
 * Useful for understanding the distribution of rolling metrics
 *
 * @param {Object} rollingMetrics - Output from calculateRollingMetrics
 * @returns {Object} Summary statistics for each metric
 */
export function getRollingMetricsSummary(rollingMetrics) {
  if (!rollingMetrics || !rollingMetrics.rollingSharpe) {
    return null
  }

  const calculateStats = arr => {
    if (!arr || arr.length === 0) return { min: 0, max: 0, mean: 0, median: 0, stdDev: 0 }

    const sorted = [...arr].sort((a, b) => a - b)
    const n = arr.length
    const mean = arr.reduce((a, b) => a + b, 0) / n
    const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)]

    const squaredDiffs = arr.map(x => Math.pow(x - mean, 2))
    const stdDev = Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / n)

    return {
      min: Number(sorted[0].toFixed(2)),
      max: Number(sorted[n - 1].toFixed(2)),
      mean: Number(mean.toFixed(2)),
      median: Number(median.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      percentPositive: Number(((arr.filter(x => x > 0).length / n) * 100).toFixed(1)),
    }
  }

  return {
    sharpe: calculateStats(rollingMetrics.rollingSharpe),
    returns: calculateStats(rollingMetrics.rollingReturns),
    volatility: calculateStats(rollingMetrics.rollingVolatility),
    maxDrawdown: calculateStats(rollingMetrics.rollingMaxDrawdown),
  }
}
