/**
 * Walk-Forward Validation Module
 * Prevents overfitting by testing strategies on out-of-sample data
 *
 * Key concepts:
 * - In-sample: Data used to develop/optimize strategy
 * - Out-of-sample: Unseen data used to validate strategy
 * - Robustness: How well in-sample performance holds on out-of-sample data
 */

import { runBacktest } from './engine'
// Metrics are calculated via runBacktest results

/**
 * Split date range into in-sample and out-of-sample periods
 *
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {number} inSampleRatio - Ratio of data for in-sample (default 0.7)
 * @returns {Object} { inSample: { start, end }, outOfSample: { start, end } }
 */
export function splitDateRange(startDate, endDate, inSampleRatio = 0.7) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const totalDays = (end - start) / (1000 * 60 * 60 * 24)
  const inSampleDays = Math.floor(totalDays * inSampleRatio)

  const inSampleEnd = new Date(start)
  inSampleEnd.setDate(inSampleEnd.getDate() + inSampleDays)

  const outOfSampleStart = new Date(inSampleEnd)
  outOfSampleStart.setDate(outOfSampleStart.getDate() + 1)

  return {
    inSample: {
      start: startDate,
      end: inSampleEnd.toISOString().split('T')[0],
    },
    outOfSample: {
      start: outOfSampleStart.toISOString().split('T')[0],
      end: endDate,
    },
  }
}

/**
 * Run walk-forward validation
 * Tests strategy on in-sample data, then validates on out-of-sample
 *
 * @param {Object} config - Backtest configuration
 * @param {Object} options - Validation options
 * @returns {Promise<Object>} Validation results
 */
export async function runWalkForwardValidation(config, options = {}) {
  const { inSampleRatio = 0.7, onProgress } = options

  const { startDate, endDate } = config
  const periods = splitDateRange(startDate, endDate, inSampleRatio)

  onProgress?.({
    step: 'in_sample',
    message: 'Running in-sample backtest...',
    progress: 10,
  })

  // Run in-sample backtest
  const inSampleResults = await runBacktest({
    ...config,
    startDate: periods.inSample.start,
    endDate: periods.inSample.end,
    onProgress: p =>
      onProgress?.({
        ...p,
        progress: 10 + p.progress * 0.35,
      }),
  })

  onProgress?.({
    step: 'out_of_sample',
    message: 'Running out-of-sample validation...',
    progress: 50,
  })

  // Run out-of-sample backtest
  const outOfSampleResults = await runBacktest({
    ...config,
    startDate: periods.outOfSample.start,
    endDate: periods.outOfSample.end,
    onProgress: p =>
      onProgress?.({
        ...p,
        progress: 50 + p.progress * 0.35,
      }),
  })

  onProgress?.({
    step: 'analysis',
    message: 'Analyzing robustness...',
    progress: 90,
  })

  // Calculate robustness metrics
  const robustness = calculateRobustness(inSampleResults, outOfSampleResults)

  onProgress?.({
    step: 'complete',
    message: 'Validation complete',
    progress: 100,
  })

  return {
    inSample: {
      period: periods.inSample,
      results: inSampleResults,
    },
    outOfSample: {
      period: periods.outOfSample,
      results: outOfSampleResults,
    },
    robustness,
    warnings: generateWarnings(robustness, inSampleResults, outOfSampleResults),
  }
}

/**
 * Calculate robustness metrics comparing in-sample to out-of-sample
 */
function calculateRobustness(inSample, outOfSample) {
  const isMetrics = inSample.metrics
  const oosMetrics = outOfSample.metrics

  // Return degradation - guard against undefined and zero
  const returnDegradation =
    isMetrics.totalReturn > 0 && oosMetrics?.totalReturn !== undefined
      ? ((isMetrics.totalReturn - oosMetrics.totalReturn) / isMetrics.totalReturn) * 100
      : 0

  // Sharpe degradation - guard against undefined and zero
  const sharpeDegradation =
    isMetrics.sharpeRatio > 0 && oosMetrics?.sharpeRatio !== undefined
      ? ((isMetrics.sharpeRatio - oosMetrics.sharpeRatio) / isMetrics.sharpeRatio) * 100
      : 0

  // Win rate degradation - guard against undefined and zero
  const winRateDegradation =
    isMetrics.winRate > 0 && oosMetrics?.winRate !== undefined
      ? ((isMetrics.winRate - oosMetrics.winRate) / isMetrics.winRate) * 100
      : 0

  // Drawdown comparison (worse is higher)
  const drawdownIncrease = Math.abs(oosMetrics.maxDrawdown) - Math.abs(isMetrics.maxDrawdown)

  // Overall robustness score (0-100, higher is better)
  let robustnessScore = 100

  // Penalize for return degradation
  if (returnDegradation > 0) {
    robustnessScore -= Math.min(returnDegradation * 0.5, 30)
  }

  // Penalize for Sharpe degradation
  if (sharpeDegradation > 0) {
    robustnessScore -= Math.min(sharpeDegradation * 0.3, 20)
  }

  // Penalize for win rate degradation
  if (winRateDegradation > 0) {
    robustnessScore -= Math.min(winRateDegradation * 0.2, 15)
  }

  // Penalize for increased drawdown
  if (drawdownIncrease > 0) {
    robustnessScore -= Math.min(drawdownIncrease * 2, 20)
  }

  // Bonus for out-of-sample profitability
  if (oosMetrics.totalReturn > 0) {
    robustnessScore = Math.min(robustnessScore + 10, 100)
  }

  // Penalty for out-of-sample loss
  if (oosMetrics.totalReturn < 0) {
    robustnessScore -= 20
  }

  robustnessScore = Math.max(0, Math.min(100, robustnessScore))

  return {
    score: Number(robustnessScore.toFixed(1)),
    grade: getRobustnessGrade(robustnessScore),
    returnDegradation: Number(returnDegradation.toFixed(1)),
    sharpeDegradation: Number(sharpeDegradation.toFixed(1)),
    winRateDegradation: Number(winRateDegradation.toFixed(1)),
    drawdownIncrease: Number(drawdownIncrease.toFixed(1)),
    comparison: {
      inSampleReturn: isMetrics.totalReturn,
      outOfSampleReturn: oosMetrics.totalReturn,
      inSampleSharpe: isMetrics.sharpeRatio,
      outOfSampleSharpe: oosMetrics.sharpeRatio,
      inSampleWinRate: isMetrics.winRate,
      outOfSampleWinRate: oosMetrics.winRate,
      inSampleDrawdown: isMetrics.maxDrawdown,
      outOfSampleDrawdown: oosMetrics.maxDrawdown,
    },
  }
}

/**
 * Get letter grade for robustness score
 */
function getRobustnessGrade(score) {
  if (score >= 90) return 'A'
  if (score >= 80) return 'B'
  if (score >= 70) return 'C'
  if (score >= 60) return 'D'
  return 'F'
}

/**
 * Generate warnings based on validation results
 */
function generateWarnings(robustness, inSample, outOfSample) {
  const warnings = []

  // Critical: Strategy loses money on out-of-sample
  if (outOfSample.metrics.totalReturn < 0) {
    warnings.push({
      level: 'critical',
      code: 'OOS_NEGATIVE_RETURN',
      message: 'Strategy fails on unseen data',
      detail: `Out-of-sample return: ${outOfSample.metrics.totalReturn.toFixed(1)}%. This strategy may be overfit to historical data and should not be used for live trading.`,
    })
  }

  // High: Sharpe ratio degrades significantly
  if (robustness.sharpeDegradation > 50) {
    warnings.push({
      level: 'high',
      code: 'SHARPE_DEGRADATION',
      message: 'Possible overfitting detected',
      detail: `Sharpe ratio dropped ${robustness.sharpeDegradation.toFixed(0)}% from in-sample to out-of-sample. The strategy's risk-adjusted returns may not persist.`,
    })
  }

  // Medium: Win rate drops significantly
  if (robustness.winRateDegradation > 20) {
    warnings.push({
      level: 'medium',
      code: 'WIN_RATE_DROP',
      message: 'Performance may not persist',
      detail: `Win rate dropped from ${inSample.metrics.winRate}% to ${outOfSample.metrics.winRate}%.`,
    })
  }

  // Medium: Drawdown increased significantly
  if (robustness.drawdownIncrease > 10) {
    warnings.push({
      level: 'medium',
      code: 'DRAWDOWN_INCREASE',
      message: 'Higher risk on unseen data',
      detail: `Maximum drawdown increased by ${robustness.drawdownIncrease.toFixed(1)}% on out-of-sample data.`,
    })
  }

  // Info: Limited sample size
  if (inSample.metrics.totalTrades < 30) {
    warnings.push({
      level: 'info',
      code: 'LIMITED_TRADES',
      message: 'Limited sample size',
      detail: `Only ${inSample.metrics.totalTrades} trades in backtest. Results may not be statistically significant. Consider using a longer date range.`,
    })
  }

  // Info: Very high in-sample Sharpe (suspicious)
  if (inSample.metrics.sharpeRatio > 3) {
    warnings.push({
      level: 'info',
      code: 'HIGH_SHARPE',
      message: 'Unusually high Sharpe ratio',
      detail: `In-sample Sharpe of ${inSample.metrics.sharpeRatio} is suspiciously high. This often indicates overfitting or data issues.`,
    })
  }

  return warnings
}

/**
 * Run rolling window walk-forward analysis
 * More rigorous than single split - tests multiple periods
 *
 * @param {Object} config - Backtest configuration
 * @param {Object} options - Options including windowCount
 * @returns {Promise<Object>} Rolling validation results
 */
export async function runRollingValidation(config, options = {}) {
  const { windowCount = 4, trainRatio = 0.7, onProgress } = options

  const { startDate, endDate } = config
  const start = new Date(startDate)
  const end = new Date(endDate)
  const totalDays = (end - start) / (1000 * 60 * 60 * 24)

  // Calculate window size
  const windowDays = Math.floor(totalDays / windowCount)
  const trainDays = Math.floor(windowDays * trainRatio)
  const testDays = windowDays - trainDays

  const windowResults = []

  for (let i = 0; i < windowCount - 1; i++) {
    const windowStart = new Date(start)
    windowStart.setDate(windowStart.getDate() + i * testDays)

    const trainEnd = new Date(windowStart)
    trainEnd.setDate(trainEnd.getDate() + trainDays)

    const testStart = new Date(trainEnd)
    testStart.setDate(testStart.getDate() + 1)

    const testEnd = new Date(testStart)
    testEnd.setDate(testEnd.getDate() + testDays)

    // Don't exceed end date
    if (testEnd > end) {
      testEnd.setTime(end.getTime())
    }

    onProgress?.({
      step: `window_${i + 1}`,
      message: `Testing window ${i + 1} of ${windowCount - 1}...`,
      progress: (i / (windowCount - 1)) * 80 + 10,
    })

    try {
      // Run test period only (we're validating, not optimizing)
      const testResults = await runBacktest({
        ...config,
        startDate: testStart.toISOString().split('T')[0],
        endDate: testEnd.toISOString().split('T')[0],
      })

      windowResults.push({
        window: i + 1,
        period: {
          start: testStart.toISOString().split('T')[0],
          end: testEnd.toISOString().split('T')[0],
        },
        return: testResults.metrics.totalReturn,
        sharpe: testResults.metrics.sharpeRatio,
        winRate: testResults.metrics.winRate,
        trades: testResults.metrics.totalTrades,
      })
    } catch (error) {
      windowResults.push({
        window: i + 1,
        error: error.message,
      })
    }
  }

  // Calculate aggregate metrics
  const validWindows = windowResults.filter(w => !w.error)
  const avgReturn = validWindows.reduce((sum, w) => sum + w.return, 0) / validWindows.length
  const avgSharpe = validWindows.reduce((sum, w) => sum + w.sharpe, 0) / validWindows.length
  const avgWinRate = validWindows.reduce((sum, w) => sum + w.winRate, 0) / validWindows.length
  const profitableWindows = validWindows.filter(w => w.return > 0).length

  onProgress?.({
    step: 'complete',
    message: 'Rolling validation complete',
    progress: 100,
  })

  return {
    windowCount: windowCount - 1,
    windowResults,
    aggregate: {
      avgReturn: Number(avgReturn.toFixed(2)),
      avgSharpe: Number(avgSharpe.toFixed(2)),
      avgWinRate: Number(avgWinRate.toFixed(1)),
      profitableWindows,
      profitableRatio: Number(((profitableWindows / validWindows.length) * 100).toFixed(0)),
    },
    consistency: profitableWindows / validWindows.length >= 0.7 ? 'good' : 'poor',
    warnings:
      validWindows.length < 3
        ? [
            {
              level: 'info',
              code: 'FEW_WINDOWS',
              message: 'Limited validation windows',
              detail: 'Consider using a longer date range for more robust validation.',
            },
          ]
        : [],
  }
}

// ============================================================================
// Results Validation - Sanity checks for backtest results
// ============================================================================

/**
 * Minimum trades for statistical significance per strategy type
 */
const EXPECTED_TRADE_RANGES = {
  rsi_momentum: {
    min: 1,
    typical: 5,
    message: 'RSI 30/70 generates few signals on typical stocks',
  },
  rsi_aggressive: {
    min: 3,
    typical: 15,
    message: 'RSI 20/80 should generate more frequent signals',
  },
  ma_crossover: { min: 1, typical: 3, message: 'MA 50/200 only signals on major trend changes' },
  ma_crossover_fast: {
    min: 3,
    typical: 15,
    message: 'MA 20/50 should generate more frequent signals',
  },
  breakout: { min: 1, typical: 10, message: 'Breakout frequency varies by market conditions' },
  mean_reversion: {
    min: 5,
    typical: 25,
    message: 'Mean reversion typically generates 10-30 trades/year',
  },
  trend_following: { min: 3, typical: 10, message: 'Trend following signals on confirmed trends' },
}

/**
 * Validate backtest results and return warnings
 * @param {Object} results - Backtest results object
 * @param {Object} config - Backtest configuration
 * @returns {Object} Validation result with warnings and errors
 */
export function validateBacktestResults(results, config = {}) {
  const warnings = []
  const errors = []
  const suggestions = []

  if (!results) {
    errors.push({
      type: 'NO_RESULTS',
      message: 'No backtest results available.',
      severity: 'error',
    })
    return { warnings, errors, suggestions, isValid: false }
  }

  const {
    totalTrades = 0,
    winRate = 0,
    profitFactor = 0,
    sharpeRatio = 0,
    totalReturn = 0,
    maxDrawdown = 0,
  } = results

  const { strategyId, yearsInTest = 1 } = config

  // === Trade Count Validation ===

  // Zero trades is always a problem
  if (totalTrades === 0) {
    errors.push({
      type: 'NO_TRADES',
      message:
        'No trades were generated. Check strategy parameters, date range, or symbol selection.',
      severity: 'error',
    })
    suggestions.push(
      'Try extending the date range or using a more active strategy like Mean Reversion.'
    )
  }

  // Low trade count based on strategy type
  if (totalTrades > 0 && strategyId && EXPECTED_TRADE_RANGES[strategyId]) {
    const expected = EXPECTED_TRADE_RANGES[strategyId]
    const expectedMinTotal = expected.min * yearsInTest
    const expectedTypicalTotal = expected.typical * yearsInTest

    if (totalTrades < expectedMinTotal) {
      warnings.push({
        type: 'LOW_TRADE_COUNT',
        message: `Only ${totalTrades} trade${totalTrades > 1 ? 's' : ''} generated. ${expected.message}`,
        severity: 'warning',
      })

      if (strategyId === 'rsi_momentum') {
        suggestions.push(
          'Consider using RSI Aggressive (20/80 thresholds) for more frequent signals.'
        )
      } else if (strategyId === 'ma_crossover') {
        suggestions.push('Consider using MA Crossover Fast (20/50) for more frequent signals.')
      }
    } else if (totalTrades < expectedTypicalTotal / 2) {
      warnings.push({
        type: 'BELOW_TYPICAL_TRADES',
        message: `Trade count (${totalTrades}) is below typical for this strategy. Results may vary.`,
        severity: 'info',
      })
    }
  }

  // === Statistical Significance ===

  // Win rate with very few trades
  if (winRate === 100 && totalTrades < 10) {
    warnings.push({
      type: 'INSUFFICIENT_SAMPLE',
      message: `100% win rate with only ${totalTrades} trade${totalTrades > 1 ? 's' : ''} is not statistically significant.`,
      severity: 'warning',
    })
    suggestions.push('Extend the date range to capture more trades for reliable statistics.')
  }

  // Win rate of 0% with few trades
  if (winRate === 0 && totalTrades > 0 && totalTrades < 10) {
    warnings.push({
      type: 'ALL_LOSING_TRADES',
      message: `All ${totalTrades} trade${totalTrades > 1 ? 's' : ''} were losing. Sample size is too small to draw conclusions.`,
      severity: 'warning',
    })
  }

  // === Metric Reasonableness ===

  // Suspicious Profit Factor
  if (profitFactor > 10 && totalTrades < 20) {
    warnings.push({
      type: 'SUSPICIOUS_PROFIT_FACTOR',
      message: `Profit Factor of ${profitFactor > 100 ? '∞' : profitFactor.toFixed(2)} with only ${totalTrades} trades suggests insufficient data.`,
      severity: 'warning',
    })
  }

  // Infinite Profit Factor (no losing trades) - this is handled in UI as "N/A"
  if (profitFactor === Infinity) {
    warnings.push({
      type: 'NO_LOSING_TRADES',
      message:
        'No losing trades means Profit Factor is undefined. More trades needed for meaningful analysis.',
      severity: 'info',
    })
  }

  // Very high Sharpe Ratio with few trades
  if (sharpeRatio > 3 && totalTrades < 20) {
    warnings.push({
      type: 'SUSPICIOUS_SHARPE',
      message: `Sharpe Ratio of ${sharpeRatio.toFixed(2)} with few trades may indicate overfitting or lucky timing.`,
      severity: 'warning',
    })
  }

  // Negative Sharpe with positive returns (this should be rare if math is correct)
  if (sharpeRatio < 0 && totalReturn > 5) {
    warnings.push({
      type: 'SHARPE_RETURN_MISMATCH',
      message: `Negative Sharpe (${sharpeRatio.toFixed(2)}) despite ${totalReturn.toFixed(1)}% return indicates high volatility.`,
      severity: 'info',
    })
  }

  // === Risk Warnings ===

  // Severe drawdown
  if (Math.abs(maxDrawdown) > 50) {
    warnings.push({
      type: 'SEVERE_DRAWDOWN',
      message: `Maximum drawdown of ${maxDrawdown.toFixed(1)}% is severe. Consider adding risk management (stop-loss).`,
      severity: 'warning',
    })
    suggestions.push('Enable stop-loss in Advanced Settings to limit potential losses.')
  }

  // High volatility indicator (very negative Sharpe)
  if (sharpeRatio < -0.5) {
    warnings.push({
      type: 'HIGH_VOLATILITY',
      message: `Sharpe Ratio of ${sharpeRatio.toFixed(2)} indicates high risk-adjusted losses.`,
      severity: 'warning',
    })
  }

  return {
    warnings,
    errors,
    suggestions,
    isValid: errors.length === 0,
    hasWarnings: warnings.length > 0,
    summary: generateValidationSummary(errors, warnings, suggestions),
  }
}

/**
 * Generate a human-readable summary of validation results
 */
function generateValidationSummary(errors, warnings, _suggestions) {
  if (errors.length > 0) {
    return {
      status: 'error',
      title: 'Results Invalid',
      message: errors[0].message,
    }
  }

  if (warnings.filter(w => w.severity === 'warning').length > 0) {
    return {
      status: 'warning',
      title: 'Results May Be Unreliable',
      message: 'Some metrics may not be statistically significant. See warnings below.',
    }
  }

  if (warnings.length > 0) {
    return {
      status: 'info',
      title: 'Results Available',
      message: 'Review the information notices for context.',
    }
  }

  return {
    status: 'success',
    title: 'Results Valid',
    message: 'Backtest completed successfully with sufficient data for analysis.',
  }
}

/**
 * Calculate data quality metrics from OHLCV data
 * @param {Object} ohlcvData - OHLCV data by symbol
 * @param {string} startDate - Backtest start date
 * @param {string} endDate - Backtest end date
 * @returns {Object} Data quality metrics
 */
export function calculateDataQuality(ohlcvData, startDate, endDate) {
  if (!ohlcvData || Object.keys(ohlcvData).length === 0) {
    return null
  }

  const symbols = Object.keys(ohlcvData)
  let totalBars = 0
  const gaps = []

  // Calculate trading days expected (roughly 252 per year)
  const start = new Date(startDate)
  const end = new Date(endDate)
  const daysDiff = (end - start) / (1000 * 60 * 60 * 24)
  const expectedBars = Math.round((daysDiff / 365) * 252) * symbols.length

  // Count actual bars and detect gaps
  for (const symbol of symbols) {
    const data = ohlcvData[symbol]
    if (!data || !Array.isArray(data)) continue

    totalBars += data.length

    // Check for gaps (more than 5 calendar days between bars)
    for (let i = 1; i < data.length; i++) {
      const prevDate = new Date(data[i - 1].date)
      const currDate = new Date(data[i].date)
      const dayGap = (currDate - prevDate) / (1000 * 60 * 60 * 24)

      if (dayGap > 5) {
        // More than 5 days (accounting for weekends)
        gaps.push({
          symbol,
          start: data[i - 1].date,
          end: data[i].date,
          days: Math.round(dayGap),
          description: `${symbol}: ${Math.round(dayGap)} day gap (${data[i - 1].date} to ${data[i].date})`,
        })
      }
    }
  }

  // Get actual date range from data
  let actualStartDate = startDate
  let actualEndDate = endDate

  for (const symbol of symbols) {
    const data = ohlcvData[symbol]
    if (data && data.length > 0) {
      if (!actualStartDate || data[0].date < actualStartDate) {
        actualStartDate = data[0].date
      }
      if (!actualEndDate || data[data.length - 1].date > actualEndDate) {
        actualEndDate = data[data.length - 1].date
      }
    }
  }

  return {
    totalBars,
    expectedBars: Math.max(expectedBars, 1),
    startDate: actualStartDate,
    endDate: actualEndDate,
    gaps: gaps.slice(0, 5), // Limit to first 5 gaps
    dataSource: 'Yahoo Finance',
    symbols,
    lastUpdated: new Date().toLocaleString(),
  }
}
