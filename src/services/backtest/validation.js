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
