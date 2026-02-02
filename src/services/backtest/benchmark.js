/**
 * Benchmark Comparison Module
 * Compare strategy performance against market benchmarks
 */

import { fetchHistoricalData } from '../historicalData'
import { dailyReturns, totalReturn, sharpeRatio, maxDrawdown, cagr } from './metrics'

/**
 * Available benchmark definitions
 */
export const BENCHMARKS = {
  SPY: {
    id: 'SPY',
    symbol: 'SPY',
    name: 'S&P 500 ETF',
    description: 'Tracks the S&P 500 index',
    assetType: 'stock',
    defaultFor: 'stock'
  },
  QQQ: {
    id: 'QQQ',
    symbol: 'QQQ',
    name: 'Nasdaq 100 ETF',
    description: 'Tracks the Nasdaq 100 index',
    assetType: 'stock'
  },
  DIA: {
    id: 'DIA',
    symbol: 'DIA',
    name: 'Dow Jones ETF',
    description: 'Tracks the Dow Jones Industrial Average',
    assetType: 'stock'
  },
  IWM: {
    id: 'IWM',
    symbol: 'IWM',
    name: 'Russell 2000 ETF',
    description: 'Tracks the Russell 2000 small-cap index',
    assetType: 'stock'
  },
  BTC: {
    id: 'BTC',
    symbol: 'bitcoin',
    name: 'Bitcoin',
    description: 'Bitcoin cryptocurrency',
    assetType: 'crypto',
    defaultFor: 'crypto'
  },
  ETH: {
    id: 'ETH',
    symbol: 'ethereum',
    name: 'Ethereum',
    description: 'Ethereum cryptocurrency',
    assetType: 'crypto'
  }
}

/**
 * Get default benchmark for an asset type
 *
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Object} Default benchmark for the asset type
 */
export function getDefaultBenchmark(assetType) {
  const benchmark = Object.values(BENCHMARKS).find(b => b.defaultFor === assetType)
  return benchmark || BENCHMARKS.SPY
}

/**
 * Get benchmarks for a specific asset type
 *
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Object[]} Array of available benchmarks
 */
export function getBenchmarksForAssetType(assetType) {
  return Object.values(BENCHMARKS).filter(b => b.assetType === assetType)
}

/**
 * Fetch benchmark data
 *
 * @param {string} benchmarkId - Benchmark identifier
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @returns {Promise<Object>} Benchmark data with prices and calculated metrics
 */
export async function fetchBenchmarkData(benchmarkId, startDate, endDate) {
  const benchmark = BENCHMARKS[benchmarkId]
  if (!benchmark) {
    throw new Error(`Unknown benchmark: ${benchmarkId}`)
  }

  const data = await fetchHistoricalData(
    benchmark.symbol,
    startDate,
    endDate,
    { assetType: benchmark.assetType }
  )

  if (!data || !data.data || data.data.length === 0) {
    throw new Error(`No data available for benchmark ${benchmarkId}`)
  }

  return {
    benchmark,
    data: data.data,
    symbol: benchmark.symbol
  }
}

/**
 * Calculate benchmark equity curve (buy-and-hold)
 *
 * @param {Object[]} data - Array of OHLCV bars
 * @param {number} initialCapital - Starting capital
 * @returns {Object} Equity curve and metrics
 */
export function calculateBenchmarkEquity(data, initialCapital) {
  if (!data || data.length === 0) {
    return {
      equityCurve: [],
      equityWithDates: [],
      metrics: null
    }
  }

  const startPrice = data[0].close
  const shares = initialCapital / startPrice

  const equityCurve = data.map(bar => shares * bar.close)
  const equityWithDates = data.map(bar => ({
    date: bar.date,
    value: shares * bar.close
  }))

  const finalValue = equityCurve[equityCurve.length - 1]
  const tradingDays = data.length
  const { maxDrawdown: maxDD } = maxDrawdown(equityCurve)

  return {
    equityCurve,
    equityWithDates,
    metrics: {
      totalReturn: totalReturn(initialCapital, finalValue),
      cagr: cagr(initialCapital, finalValue, tradingDays),
      sharpeRatio: sharpeRatio(equityCurve),
      maxDrawdown: -maxDD,
      finalValue,
      tradingDays
    }
  }
}

/**
 * Compare strategy to benchmark
 *
 * @param {Object} strategyResults - Strategy backtest results
 * @param {Object} benchmarkData - Benchmark data and equity
 * @returns {Object} Comparison metrics
 */
export function compareStrategyToBenchmark(strategyResults, benchmarkData) {
  const strategyEquity = strategyResults.equityCurve || []
  const benchmarkEquity = benchmarkData.equityCurve || []

  if (strategyEquity.length === 0 || benchmarkEquity.length === 0) {
    return null
  }

  // Get daily returns
  const strategyReturns = dailyReturns(strategyEquity)
  const benchmarkReturns = dailyReturns(benchmarkEquity)

  // Align lengths if necessary
  const minLength = Math.min(strategyReturns.length, benchmarkReturns.length)
  const alignedStrategy = strategyReturns.slice(0, minLength)
  const alignedBenchmark = benchmarkReturns.slice(0, minLength)

  // Calculate comparative metrics
  const alpha = calculateAlpha(alignedStrategy, alignedBenchmark)
  const beta = calculateBeta(alignedStrategy, alignedBenchmark)
  const correlation = calculateCorrelation(alignedStrategy, alignedBenchmark)
  const informationRatio = calculateInformationRatio(alignedStrategy, alignedBenchmark)
  const trackingError = calculateTrackingError(alignedStrategy, alignedBenchmark)

  // Calculate excess return
  const strategyTotalReturn = strategyResults.metrics?.totalReturn || 0
  const benchmarkTotalReturn = benchmarkData.metrics?.totalReturn || 0
  const excessReturn = strategyTotalReturn - benchmarkTotalReturn

  return {
    // Strategy metrics
    strategyReturn: strategyTotalReturn,
    strategySharp: strategyResults.metrics?.sharpeRatio || 0,
    strategyMaxDD: strategyResults.metrics?.maxDrawdown || 0,

    // Benchmark metrics
    benchmarkReturn: benchmarkTotalReturn,
    benchmarkSharpe: benchmarkData.metrics?.sharpeRatio || 0,
    benchmarkMaxDD: benchmarkData.metrics?.maxDrawdown || 0,

    // Comparative metrics
    excessReturn,
    alpha,
    beta,
    correlation,
    informationRatio,
    trackingError,

    // Outperformance indicators
    outperformedReturn: excessReturn > 0,
    outperformedRisk: Math.abs(strategyResults.metrics?.maxDrawdown || 0) < Math.abs(benchmarkData.metrics?.maxDrawdown || 0),
    outperformedSharpe: (strategyResults.metrics?.sharpeRatio || 0) > (benchmarkData.metrics?.sharpeRatio || 0)
  }
}

/**
 * Calculate Beta (market sensitivity)
 */
function calculateBeta(strategyReturns, benchmarkReturns) {
  if (strategyReturns.length < 2) return 1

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

  if (benchmarkVariance === 0) return 1
  return Number((covariance / benchmarkVariance).toFixed(2))
}

/**
 * Calculate Alpha (Jensen's Alpha)
 */
function calculateAlpha(strategyReturns, benchmarkReturns, riskFreeRate = 0.05) {
  if (strategyReturns.length < 2) return 0

  const betaValue = calculateBeta(strategyReturns, benchmarkReturns)
  const dailyRf = riskFreeRate / 252

  const avgStrategyReturn = strategyReturns.reduce((a, b) => a + b, 0) / strategyReturns.length
  const avgBenchmarkReturn = benchmarkReturns.reduce((a, b) => a + b, 0) / benchmarkReturns.length

  const dailyAlpha = avgStrategyReturn - dailyRf - betaValue * (avgBenchmarkReturn - dailyRf)
  const annualizedAlpha = dailyAlpha * 252 * 100

  return Number(annualizedAlpha.toFixed(2))
}

/**
 * Calculate Correlation
 */
function calculateCorrelation(returns1, returns2) {
  if (returns1.length < 2) return 0

  const n = returns1.length
  const mean1 = returns1.reduce((a, b) => a + b, 0) / n
  const mean2 = returns2.reduce((a, b) => a + b, 0) / n

  let covariance = 0
  let variance1 = 0
  let variance2 = 0

  for (let i = 0; i < n; i++) {
    const diff1 = returns1[i] - mean1
    const diff2 = returns2[i] - mean2
    covariance += diff1 * diff2
    variance1 += diff1 * diff1
    variance2 += diff2 * diff2
  }

  const denominator = Math.sqrt(variance1 * variance2)
  if (denominator === 0) return 0

  return Number((covariance / denominator).toFixed(2))
}

/**
 * Calculate Information Ratio
 */
function calculateInformationRatio(strategyReturns, benchmarkReturns) {
  if (strategyReturns.length < 2) return 0

  const excessReturns = strategyReturns.map((r, i) => r - benchmarkReturns[i])
  const avgExcess = excessReturns.reduce((a, b) => a + b, 0) / excessReturns.length
  const trackingErr = calculateTrackingError(strategyReturns, benchmarkReturns)

  if (trackingErr === 0) return 0
  return Number(((avgExcess / trackingErr) * Math.sqrt(252)).toFixed(2))
}

/**
 * Calculate Tracking Error
 */
function calculateTrackingError(strategyReturns, benchmarkReturns) {
  if (strategyReturns.length < 2) return 0

  const excessReturns = strategyReturns.map((r, i) => r - benchmarkReturns[i])
  const mean = excessReturns.reduce((a, b) => a + b, 0) / excessReturns.length
  const squaredDiffs = excessReturns.map(r => Math.pow(r - mean, 2))
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / excessReturns.length

  return Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2))
}

/**
 * Run a complete benchmark comparison
 *
 * @param {Object} strategyResults - Strategy backtest results
 * @param {string} benchmarkId - Benchmark identifier
 * @param {number} initialCapital - Initial capital for benchmark
 * @returns {Promise<Object>} Complete comparison results
 */
export async function runBenchmarkComparison(strategyResults, benchmarkId, initialCapital) {
  const startDate = strategyResults.startDate
  const endDate = strategyResults.endDate

  // Fetch benchmark data
  const benchmarkResult = await fetchBenchmarkData(benchmarkId, startDate, endDate)

  // Calculate benchmark equity
  const benchmarkEquity = calculateBenchmarkEquity(benchmarkResult.data, initialCapital)

  // Compare strategy to benchmark
  const comparison = compareStrategyToBenchmark(strategyResults, benchmarkEquity)

  return {
    benchmark: benchmarkResult.benchmark,
    benchmarkData: benchmarkResult.data,
    benchmarkEquity: benchmarkEquity.equityCurve,
    benchmarkEquityWithDates: benchmarkEquity.equityWithDates,
    benchmarkMetrics: benchmarkEquity.metrics,
    comparison
  }
}
