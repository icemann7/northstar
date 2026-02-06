/**
 * Stress Testing Module
 *
 * Tests strategy performance during known historical crisis periods
 * to evaluate resilience and risk management under extreme conditions.
 */

import { maxDrawdown as calcMaxDrawdown } from './metrics'

/**
 * Predefined historical crisis periods for stress testing
 */
export const CRISIS_PERIODS = [
  {
    id: 'gfc_2008',
    name: '2008 Financial Crisis',
    description: 'Global financial crisis triggered by subprime mortgage collapse',
    start: '2008-09-01',
    end: '2009-03-31',
    benchmarkImpact: -46.9, // S&P 500 peak to trough
    severity: 'extreme',
  },
  {
    id: 'flash_crash_2010',
    name: '2010 Flash Crash',
    description: 'Rapid market crash and recovery within minutes',
    start: '2010-05-01',
    end: '2010-05-31',
    benchmarkImpact: -9.2,
    severity: 'high',
  },
  {
    id: 'euro_debt_2011',
    name: '2011 European Debt Crisis',
    description: 'European sovereign debt concerns spread globally',
    start: '2011-07-01',
    end: '2011-10-31',
    benchmarkImpact: -19.4,
    severity: 'moderate',
  },
  {
    id: 'china_crash_2015',
    name: '2015 China Market Crash',
    description: 'Chinese stock market crash rippled globally',
    start: '2015-08-01',
    end: '2015-09-30',
    benchmarkImpact: -12.4,
    severity: 'moderate',
  },
  {
    id: 'covid_crash_2020',
    name: 'COVID-19 Crash',
    description: 'Rapid market decline due to pandemic fears',
    start: '2020-02-19',
    end: '2020-03-23',
    benchmarkImpact: -33.9,
    severity: 'extreme',
  },
  {
    id: 'fed_hikes_2022',
    name: '2022 Fed Rate Hikes',
    description: 'Aggressive rate hikes caused market decline',
    start: '2022-01-01',
    end: '2022-10-31',
    benchmarkImpact: -25.4,
    severity: 'high',
  },
]

/**
 * Get crisis periods that overlap with backtest date range
 *
 * @param {string} startDate - Backtest start date (YYYY-MM-DD)
 * @param {string} endDate - Backtest end date (YYYY-MM-DD)
 * @returns {Object[]} Array of applicable crisis periods
 */
export function getApplicableCrisisPeriods(startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)

  return CRISIS_PERIODS.filter(crisis => {
    const crisisStart = new Date(crisis.start)
    const crisisEnd = new Date(crisis.end)

    // Check if crisis period overlaps with backtest period
    return crisisStart <= end && crisisEnd >= start
  })
}

/**
 * Extract equity data for a specific date range
 *
 * @param {Object[]} equityWithDates - Array of { date, equity } objects
 * @param {string} startDate - Period start date (YYYY-MM-DD)
 * @param {string} endDate - Period end date (YYYY-MM-DD)
 * @returns {Object[]} Filtered equity data
 */
function extractPeriodData(equityWithDates, startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)

  return equityWithDates.filter(point => {
    const pointDate = new Date(point.date)
    return pointDate >= start && pointDate <= end
  })
}

/**
 * Calculate stress test metrics for a single crisis period
 *
 * @param {Object[]} periodData - Equity data for the period
 * @param {Object[]} allTrades - All trades from backtest
 * @param {Object} crisis - Crisis period definition
 * @returns {Object} Metrics for this crisis period
 */
function calculateCrisisMetrics(periodData, allTrades, crisis) {
  if (!periodData || periodData.length < 2) {
    return {
      crisisId: crisis.id,
      crisisName: crisis.name,
      hasData: false,
      error: 'Insufficient data for this period',
    }
  }

  const startEquity = periodData[0].equity
  const endEquity = periodData[periodData.length - 1].equity

  // Calculate period return
  const periodReturn = ((endEquity - startEquity) / startEquity) * 100

  // Calculate max drawdown during period
  const equityCurve = periodData.map(p => p.equity)
  const { maxDrawdown: maxDD, maxDrawdownDuration } = calcMaxDrawdown(equityCurve)

  // Filter trades within crisis period
  const crisisStart = new Date(crisis.start)
  const crisisEnd = new Date(crisis.end)
  const periodTrades = allTrades.filter(trade => {
    const tradeDate = new Date(trade.executionDate || trade.date)
    return tradeDate >= crisisStart && tradeDate <= crisisEnd
  })

  // Count wins and losses
  const sellTrades = periodTrades.filter(t => t.type === 'SELL')
  const wins = sellTrades.filter(t => (t.pnl || 0) > 0).length
  const _losses = sellTrades.filter(t => (t.pnl || 0) <= 0).length
  const winRate = sellTrades.length > 0 ? (wins / sellTrades.length) * 100 : null

  // Calculate volatility (standard deviation of daily returns)
  const dailyReturns = []
  for (let i = 1; i < periodData.length; i++) {
    const prevEquity = periodData[i - 1].equity
    const currEquity = periodData[i].equity
    if (prevEquity > 0) {
      dailyReturns.push((currEquity - prevEquity) / prevEquity)
    }
  }
  const avgReturn = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length
  const variance =
    dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / dailyReturns.length
  const volatility = Math.sqrt(variance) * Math.sqrt(252) * 100 // Annualized

  // Determine result status
  let status = 'survived'
  let statusMessage = ''

  if (periodReturn < crisis.benchmarkImpact * 1.5) {
    status = 'failed'
    statusMessage = 'Significantly underperformed benchmark'
  } else if (periodReturn < crisis.benchmarkImpact) {
    status = 'warning'
    statusMessage = 'Underperformed benchmark'
  } else if (periodReturn > crisis.benchmarkImpact + 10) {
    status = 'outperformed'
    statusMessage = 'Significantly outperformed benchmark'
  } else if (periodReturn > crisis.benchmarkImpact) {
    status = 'survived'
    statusMessage = 'Outperformed benchmark'
  } else {
    status = 'survived'
    statusMessage = 'Matched benchmark performance'
  }

  // Calculate relative performance vs benchmark
  const relativePerformance = periodReturn - crisis.benchmarkImpact

  return {
    crisisId: crisis.id,
    crisisName: crisis.name,
    crisisDescription: crisis.description,
    severity: crisis.severity,
    hasData: true,
    period: {
      start: crisis.start,
      end: crisis.end,
      daysInPeriod: periodData.length,
    },
    metrics: {
      periodReturn: parseFloat(periodReturn.toFixed(2)),
      maxDrawdown: parseFloat(maxDD.toFixed(2)),
      maxDrawdownDuration,
      volatility: parseFloat(volatility.toFixed(2)),
      tradesExecuted: periodTrades.length,
      sellTrades: sellTrades.length,
      winRate: winRate !== null ? parseFloat(winRate.toFixed(1)) : null,
    },
    benchmark: {
      benchmarkReturn: crisis.benchmarkImpact,
      relativePerformance: parseFloat(relativePerformance.toFixed(2)),
    },
    status,
    statusMessage,
  }
}

/**
 * Run stress test analysis on backtest results
 *
 * @param {Object} backtestResults - Full backtest results
 * @param {Object} options - Options
 * @param {string} options.startDate - Backtest start date
 * @param {string} options.endDate - Backtest end date
 * @returns {Object} Stress test results
 */
export function runStressTest(backtestResults, options = {}) {
  const { startDate, endDate } = options

  // Get applicable crisis periods
  const applicablePeriods = getApplicableCrisisPeriods(startDate, endDate)

  if (applicablePeriods.length === 0) {
    return {
      error: 'No crisis periods overlap with backtest date range',
      testedPeriods: [],
      summary: null,
      overallScore: null,
    }
  }

  const equityWithDates = backtestResults.equityWithDates || []
  const trades = backtestResults.trades || []

  if (equityWithDates.length === 0) {
    return {
      error: 'No equity curve data available for stress testing',
      testedPeriods: [],
      summary: null,
      overallScore: null,
    }
  }

  // Test each crisis period
  const testedPeriods = applicablePeriods.map(crisis => {
    const periodData = extractPeriodData(equityWithDates, crisis.start, crisis.end)
    return calculateCrisisMetrics(periodData, trades, crisis)
  })

  // Calculate summary statistics
  const validResults = testedPeriods.filter(p => p.hasData)

  if (validResults.length === 0) {
    return {
      error: 'No valid data for any crisis periods',
      testedPeriods,
      summary: null,
      overallScore: null,
    }
  }

  // Count results by status
  const statusCounts = {
    outperformed: validResults.filter(r => r.status === 'outperformed').length,
    survived: validResults.filter(r => r.status === 'survived').length,
    warning: validResults.filter(r => r.status === 'warning').length,
    failed: validResults.filter(r => r.status === 'failed').length,
  }

  // Calculate average metrics across crises
  const avgReturn =
    validResults.reduce((sum, r) => sum + r.metrics.periodReturn, 0) / validResults.length
  const avgDrawdown =
    validResults.reduce((sum, r) => sum + r.metrics.maxDrawdown, 0) / validResults.length
  const avgRelativePerf =
    validResults.reduce((sum, r) => sum + r.benchmark.relativePerformance, 0) / validResults.length

  // Calculate overall stress test score (0-100)
  // Based on: survival rate, relative performance, drawdown control
  let score = 50 // Base score

  // Bonus for outperformance/survival
  score += statusCounts.outperformed * 15
  score += statusCounts.survived * 10
  score -= statusCounts.warning * 10
  score -= statusCounts.failed * 25

  // Adjust for relative performance
  if (avgRelativePerf > 10) score += 15
  else if (avgRelativePerf > 5) score += 10
  else if (avgRelativePerf > 0) score += 5
  else if (avgRelativePerf < -10) score -= 15
  else if (avgRelativePerf < -5) score -= 10
  else if (avgRelativePerf < 0) score -= 5

  // Clamp score to 0-100
  score = Math.max(0, Math.min(100, score))

  const summary = {
    totalCrisesTested: validResults.length,
    statusCounts,
    averageReturn: parseFloat(avgReturn.toFixed(2)),
    averageDrawdown: parseFloat(avgDrawdown.toFixed(2)),
    averageRelativePerformance: parseFloat(avgRelativePerf.toFixed(2)),
    survivalRate: parseFloat(
      (((statusCounts.outperformed + statusCounts.survived) / validResults.length) * 100).toFixed(1)
    ),
    interpretation: getScoreInterpretation(score),
  }

  return {
    testedPeriods,
    summary,
    overallScore: Math.round(score),
  }
}

/**
 * Get human-readable interpretation of stress test score
 *
 * @param {number} score - Stress test score (0-100)
 * @returns {Object} Interpretation with label and description
 */
function getScoreInterpretation(score) {
  if (score >= 80) {
    return {
      label: 'Excellent Resilience',
      description:
        'Strategy demonstrated strong performance across historical crises with significant outperformance vs benchmark.',
      color: 'green',
    }
  } else if (score >= 60) {
    return {
      label: 'Good Resilience',
      description:
        'Strategy survived most crisis periods with acceptable drawdowns and outperformed benchmark.',
      color: 'green',
    }
  } else if (score >= 40) {
    return {
      label: 'Moderate Resilience',
      description:
        'Strategy showed mixed results during crises. Consider risk management improvements.',
      color: 'yellow',
    }
  } else if (score >= 20) {
    return {
      label: 'Poor Resilience',
      description:
        'Strategy suffered significant losses during multiple crisis periods. High risk profile.',
      color: 'red',
    }
  } else {
    return {
      label: 'Very Poor Resilience',
      description:
        'Strategy failed during most crisis periods. Requires fundamental review of risk management.',
      color: 'red',
    }
  }
}

/**
 * Get recommendations based on stress test results
 *
 * @param {Object} stressTestResults - Results from runStressTest
 * @returns {Object[]} Array of recommendations
 */
export function getStressTestRecommendations(stressTestResults) {
  const recommendations = []

  if (!stressTestResults || stressTestResults.error) {
    return [
      {
        type: 'info',
        message: 'Run a longer backtest to include historical crisis periods for stress testing.',
      },
    ]
  }

  const { testedPeriods, summary: _summary, overallScore } = stressTestResults

  // Check for failed periods
  const failedPeriods = testedPeriods.filter(p => p.status === 'failed')
  if (failedPeriods.length > 0) {
    recommendations.push({
      type: 'warning',
      message: `Strategy failed during ${failedPeriods.map(p => p.crisisName).join(', ')}. Consider adding stop-loss protection.`,
      priority: 'high',
    })
  }

  // Check drawdowns
  const highDrawdownPeriods = testedPeriods.filter(p => p.hasData && p.metrics.maxDrawdown > 30)
  if (highDrawdownPeriods.length > 0) {
    recommendations.push({
      type: 'warning',
      message: `Experienced >30% drawdown during ${highDrawdownPeriods.length} crisis period(s). Consider reducing position sizes.`,
      priority: 'high',
    })
  }

  // Check volatility
  const highVolPeriods = testedPeriods.filter(p => p.hasData && p.metrics.volatility > 50)
  if (highVolPeriods.length > 0) {
    recommendations.push({
      type: 'info',
      message:
        'High volatility during some crisis periods. Consider volatility-based position sizing.',
      priority: 'medium',
    })
  }

  // Positive recommendations
  const outperformedPeriods = testedPeriods.filter(p => p.status === 'outperformed')
  if (outperformedPeriods.length > 0) {
    recommendations.push({
      type: 'success',
      message: `Strong performance during ${outperformedPeriods.map(p => p.crisisName).join(', ')}.`,
      priority: 'low',
    })
  }

  // Overall score recommendation
  if (overallScore >= 70) {
    recommendations.push({
      type: 'success',
      message: 'Strategy shows good resilience to market stress. Continue monitoring risk metrics.',
      priority: 'low',
    })
  } else if (overallScore < 40) {
    recommendations.push({
      type: 'error',
      message:
        'Low stress test score indicates high risk during market downturns. Review strategy fundamentals.',
      priority: 'critical',
    })
  }

  return recommendations.sort((a, b) => {
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
    return priorityOrder[a.priority] - priorityOrder[b.priority]
  })
}

export default {
  CRISIS_PERIODS,
  getApplicableCrisisPeriods,
  runStressTest,
  getStressTestRecommendations,
}
