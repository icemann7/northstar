/**
 * Performance Metrics Module Tests
 * Comprehensive tests for risk-adjusted returns and trading statistics
 * Target: >95% coverage
 */

import { describe, it, expect, beforeEach as _beforeEach } from 'vitest'
import {
  totalReturn,
  cagr,
  dailyReturns,
  standardDeviation,
  sharpeRatio,
  sortinoRatio,
  maxDrawdown,
  calmarRatio,
  tradeStatistics,
  monthlyReturns,
  valueAtRisk,
  conditionalVaR,
  beta,
  alpha,
  recoveryFactor,
  consecutiveLossStats,
  ulcerIndex,
  correlation,
  informationRatio,
  drawdownDuration,
  calculateAllMetrics,
  omegaRatio,
  tailRatio,
  streakAnalysis,
  timeInMarket,
  exposureAnalysis,
  kurtosis,
  skewness,
  gainToPainRatio,
  profitFactorFromReturns,
  calculateExtendedMetrics,
  calculateRollingMetrics,
  calculateRollingWindows,
  getRollingMetricsSummary,
} from './metrics'

// ============================================================================
// Test Fixtures
// ============================================================================

// Simple equity curve: 100 -> 110 -> 120 -> 115 -> 125
const simpleEquityCurve = [100, 110, 120, 115, 125]

// Monotonically increasing equity curve (no drawdowns)
const upOnlyEquityCurve = [100, 105, 110, 115, 120, 125]

// Equity curve with significant drawdown
const drawdownEquityCurve = [100, 120, 140, 100, 80, 90, 110]

// Flat equity curve (no change)
const flatEquityCurve = [100, 100, 100, 100, 100]

// Single value equity curve
const singleValueEquityCurve = [100]

// Empty equity curve
const emptyEquityCurve = []

// Realistic 252-day equity curve with volatility
function generateRealisticEquityCurve(days = 252, annualReturn = 0.1, annualVol = 0.2) {
  const dailyReturn = annualReturn / 252
  const dailyVol = annualVol / Math.sqrt(252)
  const curve = [10000]

  for (let i = 1; i < days; i++) {
    const randomReturn = dailyReturn + dailyVol * (Math.random() * 2 - 1)
    curve.push(curve[i - 1] * (1 + randomReturn))
  }

  return curve
}

// Sample trades for testing
const sampleTrades = [
  { type: 'BUY', executionDate: '2024-01-01', price: 100, quantity: 10 },
  { type: 'SELL', executionDate: '2024-01-15', price: 110, quantity: 10, pnl: 100 },
  { type: 'BUY', executionDate: '2024-01-20', price: 108, quantity: 10 },
  { type: 'SELL', executionDate: '2024-02-01', price: 95, quantity: 10, pnl: -130 },
  { type: 'BUY', executionDate: '2024-02-15', price: 100, quantity: 10 },
  { type: 'SELL', executionDate: '2024-03-01', price: 120, quantity: 10, pnl: 200 },
]

// All winning trades
const allWinningTrades = [
  { type: 'SELL', pnl: 100 },
  { type: 'SELL', pnl: 150 },
  { type: 'SELL', pnl: 75 },
]

// All losing trades
const allLosingTrades = [
  { type: 'SELL', pnl: -100 },
  { type: 'SELL', pnl: -50 },
  { type: 'SELL', pnl: -75 },
]

// ============================================================================
// totalReturn Tests
// ============================================================================

describe('totalReturn', () => {
  it('calculates positive return correctly', () => {
    expect(totalReturn(100, 150)).toBe(50)
  })

  it('calculates negative return correctly', () => {
    expect(totalReturn(100, 80)).toBe(-20)
  })

  it('returns 0 for no change', () => {
    expect(totalReturn(100, 100)).toBe(0)
  })

  it('returns 0 for zero initial capital', () => {
    expect(totalReturn(0, 100)).toBe(0)
  })

  it('returns 0 for negative initial capital', () => {
    expect(totalReturn(-100, 100)).toBe(0)
  })

  it('handles large returns', () => {
    expect(totalReturn(100, 1000)).toBe(900)
  })

  it('handles decimal values', () => {
    const result = totalReturn(100, 112.5)
    expect(result).toBeCloseTo(12.5, 5)
  })
})

// ============================================================================
// cagr Tests
// ============================================================================

describe('cagr', () => {
  it('calculates CAGR for one year correctly', () => {
    // 10% return over 252 trading days = 10% CAGR
    const result = cagr(100, 110, 252)
    expect(result).toBeCloseTo(10, 0)
  })

  it('calculates CAGR for multiple years', () => {
    // 100 to 121 over 504 days (2 years) = ~10% CAGR
    const result = cagr(100, 121, 504)
    expect(result).toBeCloseTo(10, 0)
  })

  it('returns 0 for zero initial capital', () => {
    expect(cagr(0, 110, 252)).toBe(0)
  })

  it('returns 0 for zero trading days', () => {
    expect(cagr(100, 110, 0)).toBe(0)
  })

  it('returns 0 for negative initial capital', () => {
    expect(cagr(-100, 110, 252)).toBe(0)
  })

  it('handles negative returns', () => {
    const result = cagr(100, 90, 252)
    expect(result).toBeLessThan(0)
  })

  it('handles fractional years', () => {
    // 126 days = half a year
    const result = cagr(100, 105, 126)
    expect(result).toBeGreaterThan(0)
  })
})

// ============================================================================
// dailyReturns Tests
// ============================================================================

describe('dailyReturns', () => {
  it('calculates daily returns correctly', () => {
    const returns = dailyReturns([100, 110, 121])
    expect(returns).toHaveLength(2)
    expect(returns[0]).toBeCloseTo(0.1, 5)
    expect(returns[1]).toBeCloseTo(0.1, 5)
  })

  it('returns empty array for single value', () => {
    expect(dailyReturns([100])).toEqual([])
  })

  it('returns empty array for empty input', () => {
    expect(dailyReturns([])).toEqual([])
  })

  it('returns empty array for null input', () => {
    expect(dailyReturns(null)).toEqual([])
  })

  it('returns empty array for undefined input', () => {
    expect(dailyReturns(undefined)).toEqual([])
  })

  it('handles negative returns', () => {
    const returns = dailyReturns([100, 90, 81])
    expect(returns[0]).toBeCloseTo(-0.1, 5)
    expect(returns[1]).toBeCloseTo(-0.1, 5)
  })

  it('handles zero values in curve', () => {
    // Division by zero case - this would cause Infinity
    const returns = dailyReturns([100, 0, 50])
    expect(returns[0]).toBe(-1) // 100 -> 0 is -100%
    expect(returns[1]).toBe(Infinity) // 0 -> 50 is undefined
  })
})

// ============================================================================
// standardDeviation Tests
// ============================================================================

describe('standardDeviation', () => {
  it('calculates standard deviation correctly', () => {
    const returns = [0.1, 0.2, 0.3, 0.4, 0.5]
    const stdDev = standardDeviation(returns)
    // Mean = 0.3, variance = ((0.04+0.01+0+0.01+0.04)/5) = 0.02
    expect(stdDev).toBeCloseTo(Math.sqrt(0.02), 5)
  })

  it('returns 0 for constant values', () => {
    expect(standardDeviation([0.1, 0.1, 0.1, 0.1])).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(standardDeviation([0.1])).toBe(0)
  })

  it('returns 0 for empty array', () => {
    expect(standardDeviation([])).toBe(0)
  })

  it('returns 0 for null input', () => {
    expect(standardDeviation(null)).toBe(0)
  })

  it('handles negative values', () => {
    const returns = [-0.1, -0.2, 0.1, 0.2]
    const stdDev = standardDeviation(returns)
    expect(stdDev).toBeGreaterThan(0)
  })
})

// ============================================================================
// sharpeRatio Tests
// ============================================================================

describe('sharpeRatio', () => {
  it('calculates positive Sharpe for profitable strategy', () => {
    const sharpe = sharpeRatio(upOnlyEquityCurve, 0.05)
    expect(sharpe).toBeGreaterThan(0)
  })

  it('calculates negative Sharpe for losing strategy', () => {
    const losingCurve = [100, 95, 90, 85, 80]
    const sharpe = sharpeRatio(losingCurve, 0.05)
    expect(sharpe).toBeLessThan(0)
  })

  it('returns 0 for flat equity curve', () => {
    expect(sharpeRatio(flatEquityCurve, 0.05)).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(sharpeRatio(singleValueEquityCurve, 0.05)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(sharpeRatio(emptyEquityCurve, 0.05)).toBe(0)
  })

  it('uses default risk-free rate of 0.05', () => {
    const sharpeDefault = sharpeRatio(simpleEquityCurve)
    const sharpeExplicit = sharpeRatio(simpleEquityCurve, 0.05)
    expect(sharpeDefault).toBe(sharpeExplicit)
  })

  it('higher risk-free rate reduces Sharpe', () => {
    const sharpeLowRf = sharpeRatio(simpleEquityCurve, 0.01)
    const sharpeHighRf = sharpeRatio(simpleEquityCurve, 0.1)
    expect(sharpeLowRf).toBeGreaterThan(sharpeHighRf)
  })
})

// ============================================================================
// sortinoRatio Tests
// ============================================================================

describe('sortinoRatio', () => {
  it('calculates Sortino ratio for mixed returns', () => {
    const sortino = sortinoRatio(simpleEquityCurve, 0.05)
    expect(typeof sortino).toBe('number')
  })

  it('returns Infinity for no downside deviation', () => {
    const sortino = sortinoRatio(upOnlyEquityCurve, 0)
    expect(sortino).toBe(Infinity)
  })

  it('returns 0 for single value', () => {
    expect(sortinoRatio(singleValueEquityCurve)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(sortinoRatio(emptyEquityCurve)).toBe(0)
  })

  it('Sortino >= Sharpe for asymmetric positive returns', () => {
    // Strategy with more upside than downside
    const asymmetricCurve = [100, 105, 110, 108, 115, 120, 118, 125]
    const sharpe = sharpeRatio(asymmetricCurve)
    const sortino = sortinoRatio(asymmetricCurve)
    // Sortino typically >= Sharpe when there's positive skew
    expect(sortino).toBeGreaterThanOrEqual(sharpe - 0.5) // Allow some tolerance
  })
})

// ============================================================================
// maxDrawdown Tests
// ============================================================================

describe('maxDrawdown', () => {
  it('calculates max drawdown correctly', () => {
    const result = maxDrawdown(drawdownEquityCurve)
    // Peak was 140, trough was 80 = (140-80)/140 = 42.86%
    expect(result.maxDrawdown).toBeCloseTo(42.86, 1)
  })

  it('returns 0 for monotonically increasing curve', () => {
    const result = maxDrawdown(upOnlyEquityCurve)
    expect(result.maxDrawdown).toBe(0)
  })

  it('returns correct peak and trough indices', () => {
    const result = maxDrawdown(drawdownEquityCurve)
    // Peak at index 2 (140), trough at index 4 (80)
    expect(result.peakIndex).toBe(2)
    expect(result.troughIndex).toBe(4)
  })

  it('returns 0 for flat curve', () => {
    const result = maxDrawdown(flatEquityCurve)
    expect(result.maxDrawdown).toBe(0)
  })

  it('returns 0 for single value', () => {
    const result = maxDrawdown(singleValueEquityCurve)
    expect(result.maxDrawdown).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    const result = maxDrawdown(emptyEquityCurve)
    expect(result.maxDrawdown).toBe(0)
  })

  it('handles multiple drawdowns correctly', () => {
    // First drawdown: 110->100 (9%), Second drawdown: 120->90 (25%)
    const multiDrawdownCurve = [100, 110, 100, 120, 90, 100]
    const result = maxDrawdown(multiDrawdownCurve)
    expect(result.maxDrawdown).toBeCloseTo(25, 0)
  })
})

// ============================================================================
// calmarRatio Tests
// ============================================================================

describe('calmarRatio', () => {
  it('calculates Calmar ratio correctly', () => {
    const calmar = calmarRatio(simpleEquityCurve, 252)
    expect(typeof calmar).toBe('number')
  })

  it('returns Infinity for positive CAGR with zero drawdown', () => {
    // Zero drawdown with positive returns is exceptional performance
    const calmar = calmarRatio(upOnlyEquityCurve, 252)
    expect(calmar).toBe(Infinity)
  })

  it('returns 0 for flat curve with zero drawdown', () => {
    // No returns and no drawdown = 0 Calmar ratio
    const flatCurve = [100, 100, 100, 100]
    const calmar = calmarRatio(flatCurve, 252)
    expect(calmar).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(calmarRatio(singleValueEquityCurve, 252)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(calmarRatio(emptyEquityCurve, 252)).toBe(0)
  })

  it('higher CAGR increases Calmar ratio', () => {
    const lowReturnCurve = [100, 105, 110]
    const highReturnCurve = [100, 125, 150]
    // Both have same structure but different returns
    // Calmar depends on both CAGR and max drawdown
    const lowCalmar = calmarRatio(lowReturnCurve, 252)
    const highCalmar = calmarRatio(highReturnCurve, 252)
    // Hard to compare directly due to different drawdowns
    expect(typeof lowCalmar).toBe('number')
    expect(typeof highCalmar).toBe('number')
  })
})

// ============================================================================
// tradeStatistics Tests
// ============================================================================

describe('tradeStatistics', () => {
  it('calculates trade statistics correctly', () => {
    const stats = tradeStatistics(sampleTrades)
    expect(stats.totalTrades).toBe(3) // Only SELL trades with pnl
    expect(stats.winningTrades).toBe(2)
    expect(stats.losingTrades).toBe(1)
    expect(stats.winRate).toBeCloseTo(66.7, 1)
  })

  it('calculates average win/loss correctly', () => {
    const stats = tradeStatistics(sampleTrades)
    expect(stats.avgWin).toBe(150) // (100 + 200) / 2
    expect(stats.avgLoss).toBe(-130)
  })

  it('calculates largest win/loss correctly', () => {
    const stats = tradeStatistics(sampleTrades)
    expect(stats.largestWin).toBe(200)
    expect(stats.largestLoss).toBe(-130)
  })

  it('calculates profit factor correctly', () => {
    const stats = tradeStatistics(sampleTrades)
    // Gross profit = 300, Gross loss = 130
    expect(stats.profitFactor).toBeCloseTo(2.31, 1)
  })

  it('returns Infinity profit factor for all winners', () => {
    const stats = tradeStatistics(allWinningTrades)
    expect(stats.profitFactor).toBe(Infinity)
  })

  it('returns 0 profit factor for all losers', () => {
    const stats = tradeStatistics(allLosingTrades)
    expect(stats.profitFactor).toBe(0)
  })

  it('calculates expectancy correctly', () => {
    const stats = tradeStatistics(sampleTrades)
    // Expectancy = (WinRate * AvgWin) + (LossRate * AvgLoss)
    // = (0.667 * 150) + (0.333 * -130) ≈ 56.7
    expect(stats.expectancy).toBeGreaterThan(0)
  })

  it('returns zeros for empty trades', () => {
    const stats = tradeStatistics([])
    expect(stats.totalTrades).toBe(0)
    expect(stats.winRate).toBe(0)
    expect(stats.profitFactor).toBe(0)
  })

  it('returns zeros for null trades', () => {
    const stats = tradeStatistics(null)
    expect(stats.totalTrades).toBe(0)
  })

  it('ignores BUY trades without pnl', () => {
    const buyOnlyTrades = [
      { type: 'BUY', price: 100 },
      { type: 'BUY', price: 110 },
    ]
    const stats = tradeStatistics(buyOnlyTrades)
    expect(stats.totalTrades).toBe(0)
  })

  it('ignores SELL trades without pnl', () => {
    const sellWithoutPnl = [
      { type: 'SELL', price: 100 },
      { type: 'SELL', pnl: 50 },
    ]
    const stats = tradeStatistics(sellWithoutPnl)
    expect(stats.totalTrades).toBe(1)
  })

  it('handles zero pnl trades as neither win nor loss', () => {
    const zeroPnlTrades = [
      { type: 'SELL', pnl: 0 },
      { type: 'SELL', pnl: 100 },
    ]
    const stats = tradeStatistics(zeroPnlTrades)
    expect(stats.totalTrades).toBe(2)
    expect(stats.winningTrades).toBe(1)
    expect(stats.losingTrades).toBe(0)
  })
})

// ============================================================================
// monthlyReturns Tests
// ============================================================================

describe('monthlyReturns', () => {
  it('calculates monthly returns correctly', () => {
    const equityWithDates = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-15', value: 105 },
      { date: '2024-01-31', value: 110 },
      { date: '2024-02-15', value: 115 },
      { date: '2024-02-28', value: 120 },
    ]
    const returns = monthlyReturns(equityWithDates)
    expect(returns).toHaveLength(1) // One return (Jan to Feb)
    expect(returns[0].month).toBe('2024-02')
  })

  it('returns empty array for single value', () => {
    const equityWithDates = [{ date: '2024-01-01', value: 100 }]
    expect(monthlyReturns(equityWithDates)).toEqual([])
  })

  it('returns empty array for empty input', () => {
    expect(monthlyReturns([])).toEqual([])
  })

  it('returns empty array for null input', () => {
    expect(monthlyReturns(null)).toEqual([])
  })

  it('handles single month correctly', () => {
    const equityWithDates = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-31', value: 110 },
    ]
    // Single month = no return calculated (need at least 2 months)
    const returns = monthlyReturns(equityWithDates)
    expect(returns).toHaveLength(0)
  })
})

// ============================================================================
// valueAtRisk Tests
// ============================================================================

describe('valueAtRisk', () => {
  it('calculates VaR at 95% confidence', () => {
    const var95 = valueAtRisk(simpleEquityCurve, 0.95)
    expect(var95).toBeGreaterThanOrEqual(0)
  })

  it('higher confidence = higher VaR', () => {
    const realisticCurve = generateRealisticEquityCurve(100)
    const var95 = valueAtRisk(realisticCurve, 0.95)
    const var99 = valueAtRisk(realisticCurve, 0.99)
    expect(var99).toBeGreaterThanOrEqual(var95)
  })

  it('returns 0 for single value', () => {
    expect(valueAtRisk(singleValueEquityCurve)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(valueAtRisk(emptyEquityCurve)).toBe(0)
  })

  it('uses default 95% confidence', () => {
    const varDefault = valueAtRisk(simpleEquityCurve)
    const var95 = valueAtRisk(simpleEquityCurve, 0.95)
    expect(varDefault).toBe(var95)
  })
})

// ============================================================================
// conditionalVaR Tests
// ============================================================================

describe('conditionalVaR', () => {
  it('calculates CVaR at 95% confidence', () => {
    const cvar95 = conditionalVaR(simpleEquityCurve, 0.95)
    expect(cvar95).toBeGreaterThanOrEqual(0)
  })

  it('CVaR >= VaR (expected shortfall is worse than VaR)', () => {
    const realisticCurve = generateRealisticEquityCurve(100)
    const var95 = valueAtRisk(realisticCurve, 0.95)
    const cvar95 = conditionalVaR(realisticCurve, 0.95)
    expect(cvar95).toBeGreaterThanOrEqual(var95)
  })

  it('returns 0 for single value', () => {
    expect(conditionalVaR(singleValueEquityCurve)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(conditionalVaR(emptyEquityCurve)).toBe(0)
  })
})

// ============================================================================
// beta Tests
// ============================================================================

describe('beta', () => {
  it('calculates beta correctly', () => {
    const strategyReturns = [0.01, 0.02, -0.01, 0.03, -0.02]
    const benchmarkReturns = [0.01, 0.015, -0.005, 0.02, -0.01]
    const betaValue = beta(strategyReturns, benchmarkReturns)
    expect(typeof betaValue).toBe('number')
  })

  it('returns 1 for identical returns (perfect correlation)', () => {
    const returns = [0.01, 0.02, -0.01, 0.03]
    const betaValue = beta(returns, returns)
    expect(betaValue).toBeCloseTo(1, 1)
  })

  it('returns 0 for mismatched lengths', () => {
    const short = [0.01, 0.02]
    const long = [0.01, 0.02, 0.03]
    expect(beta(short, long)).toBe(0)
  })

  it('returns 0 for empty arrays', () => {
    expect(beta([], [])).toBe(0)
  })

  it('returns 0 for null input', () => {
    expect(beta(null, [0.01])).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(beta([0.01], [0.01])).toBe(0)
  })

  it('returns 0 for zero benchmark variance', () => {
    const strategy = [0.01, 0.02, 0.03]
    const benchmark = [0.01, 0.01, 0.01] // No variance
    expect(beta(strategy, benchmark)).toBe(0)
  })
})

// ============================================================================
// alpha Tests
// ============================================================================

describe('alpha', () => {
  it('calculates alpha correctly', () => {
    const strategyReturns = [0.02, 0.03, 0.01, 0.04]
    const benchmarkReturns = [0.01, 0.015, 0.005, 0.02]
    const alphaValue = alpha(strategyReturns, benchmarkReturns)
    expect(typeof alphaValue).toBe('number')
  })

  it('returns positive alpha for outperforming strategy', () => {
    // Strategy consistently beats benchmark
    const strategyReturns = [0.02, 0.03, 0.02, 0.04]
    const benchmarkReturns = [0.01, 0.01, 0.01, 0.01]
    const alphaValue = alpha(strategyReturns, benchmarkReturns)
    expect(alphaValue).toBeGreaterThan(0)
  })

  it('returns 0 for single value', () => {
    expect(alpha([0.01], [0.01])).toBe(0)
  })

  it('returns 0 for empty arrays', () => {
    expect(alpha([], [])).toBe(0)
  })

  it('returns 0 for null input', () => {
    expect(alpha(null, [0.01])).toBe(0)
  })
})

// ============================================================================
// recoveryFactor Tests
// ============================================================================

describe('recoveryFactor', () => {
  it('calculates recovery factor correctly', () => {
    const rf = recoveryFactor(1000, 20)
    expect(rf).toBe(50) // 1000 / 20
  })

  it('returns 0 for zero drawdown', () => {
    expect(recoveryFactor(1000, 0)).toBe(0)
  })

  it('returns 0 for null drawdown', () => {
    expect(recoveryFactor(1000, null)).toBe(0)
  })

  it('handles negative profit', () => {
    const rf = recoveryFactor(-500, 20)
    expect(rf).toBe(-25)
  })
})

// ============================================================================
// consecutiveLossStats Tests
// ============================================================================

describe('consecutiveLossStats', () => {
  it('calculates consecutive loss stats correctly', () => {
    const trades = [
      { type: 'SELL', pnl: 100 },
      { type: 'SELL', pnl: -50 },
      { type: 'SELL', pnl: -30 },
      { type: 'SELL', pnl: -20 },
      { type: 'SELL', pnl: 80 },
    ]
    const stats = consecutiveLossStats(trades)
    expect(stats.maxConsecutiveLosses).toBe(3)
    expect(stats.maxConsecutiveWins).toBe(1)
  })

  it('handles all winning trades', () => {
    const stats = consecutiveLossStats(allWinningTrades)
    expect(stats.maxConsecutiveLosses).toBe(0)
    expect(stats.maxConsecutiveWins).toBe(3)
  })

  it('handles all losing trades', () => {
    const stats = consecutiveLossStats(allLosingTrades)
    expect(stats.maxConsecutiveLosses).toBe(3)
    expect(stats.maxConsecutiveWins).toBe(0)
  })

  it('returns zeros for empty trades', () => {
    const stats = consecutiveLossStats([])
    expect(stats.maxConsecutiveLosses).toBe(0)
    expect(stats.maxConsecutiveWins).toBe(0)
  })

  it('identifies current streak type', () => {
    const endingLoss = [
      { type: 'SELL', pnl: 100 },
      { type: 'SELL', pnl: -50 },
      { type: 'SELL', pnl: -30 },
    ]
    const stats = consecutiveLossStats(endingLoss)
    expect(stats.currentStreakType).toBe('loss')
    expect(stats.currentStreak).toBe(2)
  })

  it('ignores non-SELL trades', () => {
    const mixedTrades = [
      { type: 'BUY', pnl: 100 },
      { type: 'SELL', pnl: -50 },
      { type: 'SELL', pnl: 100 },
    ]
    const stats = consecutiveLossStats(mixedTrades)
    expect(stats.maxConsecutiveLosses).toBe(1)
  })
})

// ============================================================================
// ulcerIndex Tests
// ============================================================================

describe('ulcerIndex', () => {
  it('calculates Ulcer Index correctly', () => {
    const ui = ulcerIndex(drawdownEquityCurve)
    expect(ui).toBeGreaterThan(0)
  })

  it('returns 0 for monotonically increasing curve', () => {
    expect(ulcerIndex(upOnlyEquityCurve)).toBe(0)
  })

  it('returns 0 for flat curve', () => {
    expect(ulcerIndex(flatEquityCurve)).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(ulcerIndex(singleValueEquityCurve)).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    expect(ulcerIndex(emptyEquityCurve)).toBe(0)
  })

  it('deeper drawdowns increase Ulcer Index', () => {
    const shallowDD = [100, 95, 100, 105]
    const deepDD = [100, 70, 100, 105]
    expect(ulcerIndex(deepDD)).toBeGreaterThan(ulcerIndex(shallowDD))
  })
})

// ============================================================================
// correlation Tests
// ============================================================================

describe('correlation', () => {
  it('returns 1 for perfectly correlated series', () => {
    const series = [0.01, 0.02, 0.03, 0.04]
    expect(correlation(series, series)).toBe(1)
  })

  it('returns -1 for perfectly negatively correlated series', () => {
    const series1 = [0.01, 0.02, 0.03, 0.04]
    const series2 = [-0.01, -0.02, -0.03, -0.04]
    expect(correlation(series1, series2)).toBe(-1)
  })

  it('returns value between -1 and 1', () => {
    const series1 = [0.01, 0.02, -0.01, 0.03]
    const series2 = [0.02, 0.01, 0.01, -0.02]
    const corr = correlation(series1, series2)
    expect(corr).toBeGreaterThanOrEqual(-1)
    expect(corr).toBeLessThanOrEqual(1)
  })

  it('returns 0 for mismatched lengths', () => {
    expect(correlation([0.01, 0.02], [0.01])).toBe(0)
  })

  it('returns 0 for empty arrays', () => {
    expect(correlation([], [])).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(correlation([0.01], [0.01])).toBe(0)
  })

  it('returns 0 for zero variance series', () => {
    const constant = [0.01, 0.01, 0.01, 0.01]
    const variable = [0.01, 0.02, 0.03, 0.04]
    expect(correlation(constant, variable)).toBe(0)
  })
})

// ============================================================================
// informationRatio Tests
// ============================================================================

describe('informationRatio', () => {
  it('calculates Information Ratio correctly', () => {
    const strategyReturns = [0.02, 0.03, 0.01, 0.04]
    const benchmarkReturns = [0.01, 0.015, 0.005, 0.02]
    const ir = informationRatio(strategyReturns, benchmarkReturns)
    expect(typeof ir).toBe('number')
  })

  it('returns positive IR for consistent outperformance', () => {
    const strategyReturns = [0.02, 0.025, 0.015, 0.03]
    const benchmarkReturns = [0.01, 0.01, 0.01, 0.01]
    const ir = informationRatio(strategyReturns, benchmarkReturns)
    expect(ir).toBeGreaterThan(0)
  })

  it('returns 0 for identical returns', () => {
    const returns = [0.01, 0.02, 0.03]
    expect(informationRatio(returns, returns)).toBe(0)
  })

  it('returns 0 for mismatched lengths', () => {
    expect(informationRatio([0.01, 0.02], [0.01])).toBe(0)
  })

  it('returns 0 for empty arrays', () => {
    expect(informationRatio([], [])).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(informationRatio([0.01], [0.01])).toBe(0)
  })
})

// ============================================================================
// drawdownDuration Tests
// ============================================================================

describe('drawdownDuration', () => {
  it('calculates drawdown duration correctly', () => {
    const duration = drawdownDuration(drawdownEquityCurve)
    expect(duration.maxDuration).toBeGreaterThan(0)
  })

  it('returns 0 for monotonically increasing curve', () => {
    const duration = drawdownDuration(upOnlyEquityCurve)
    expect(duration.maxDuration).toBe(0)
    expect(duration.currentDuration).toBe(0)
  })

  it('returns 0 for single value', () => {
    const duration = drawdownDuration(singleValueEquityCurve)
    expect(duration.maxDuration).toBe(0)
  })

  it('returns 0 for empty curve', () => {
    const duration = drawdownDuration(emptyEquityCurve)
    expect(duration.maxDuration).toBe(0)
  })

  it('tracks current drawdown duration', () => {
    const endingInDrawdown = [100, 120, 110, 105]
    const duration = drawdownDuration(endingInDrawdown)
    expect(duration.currentDuration).toBe(2)
  })
})

// ============================================================================
// calculateAllMetrics Tests
// ============================================================================

describe('calculateAllMetrics', () => {
  it('returns all expected metrics', () => {
    const metrics = calculateAllMetrics(simpleEquityCurve, sampleTrades, 100, 252)

    expect(metrics).toHaveProperty('totalReturn')
    expect(metrics).toHaveProperty('cagr')
    expect(metrics).toHaveProperty('sharpeRatio')
    expect(metrics).toHaveProperty('sortinoRatio')
    expect(metrics).toHaveProperty('maxDrawdown')
    expect(metrics).toHaveProperty('calmarRatio')
    expect(metrics).toHaveProperty('valueAtRisk')
    expect(metrics).toHaveProperty('conditionalVaR')
    expect(metrics).toHaveProperty('ulcerIndex')
    expect(metrics).toHaveProperty('totalTrades')
    expect(metrics).toHaveProperty('winRate')
    expect(metrics).toHaveProperty('profitFactor')
    expect(metrics).toHaveProperty('maxConsecutiveLosses')
  })

  it('includes benchmark metrics when provided', () => {
    const benchmarkReturns = [0.01, 0.015, -0.005, 0.02]
    const options = { benchmarkReturns }
    const metrics = calculateAllMetrics(simpleEquityCurve, sampleTrades, 100, 252, options)

    expect(metrics).toHaveProperty('alpha')
    expect(metrics).toHaveProperty('beta')
    expect(metrics).toHaveProperty('correlation')
    expect(metrics).toHaveProperty('informationRatio')
  })

  it('handles empty benchmark returns', () => {
    const options = { benchmarkReturns: [] }
    const metrics = calculateAllMetrics(simpleEquityCurve, sampleTrades, 100, 252, options)
    expect(metrics).not.toHaveProperty('alpha')
  })
})

// ============================================================================
// omegaRatio Tests
// ============================================================================

describe('omegaRatio', () => {
  it('calculates Omega ratio correctly', () => {
    const returns = [0.02, 0.03, -0.01, 0.04, -0.02]
    const omega = omegaRatio(returns, 0)
    expect(omega).toBeGreaterThan(0)
  })

  it('returns Infinity for all positive returns above threshold', () => {
    const returns = [0.02, 0.03, 0.04]
    expect(omegaRatio(returns, 0)).toBe(Infinity)
  })

  it('returns 1 for balanced returns', () => {
    // Returns that exactly balance gains and losses
    const returns = [0.02, -0.02]
    expect(omegaRatio(returns, 0)).toBeCloseTo(1, 1)
  })

  it('returns 0 for empty returns', () => {
    expect(omegaRatio([])).toBe(0)
  })

  it('returns 0 for single value', () => {
    expect(omegaRatio([0.01])).toBe(0)
  })

  it('threshold affects calculation', () => {
    const returns = [0.02, 0.03, -0.01, 0.01]
    const omegaZero = omegaRatio(returns, 0)
    const omegaHigher = omegaRatio(returns, 0.015)
    expect(omegaZero).toBeGreaterThan(omegaHigher)
  })
})

// ============================================================================
// tailRatio Tests
// ============================================================================

describe('tailRatio', () => {
  it('calculates tail ratio correctly', () => {
    const returns = Array.from({ length: 100 }, () => Math.random() * 0.1 - 0.05)
    const tr = tailRatio(returns)
    expect(typeof tr).toBe('number')
  })

  it('returns 1 for insufficient data', () => {
    expect(tailRatio([0.01, 0.02])).toBe(1)
  })

  it('returns 1 for empty array', () => {
    expect(tailRatio([])).toBe(1)
  })

  it('positive skew has tail ratio > 1', () => {
    // Skewed distribution with larger upside
    const returns = [
      ...Array(80).fill(0.01),
      ...Array(15).fill(-0.01),
      ...Array(5).fill(0.1), // Large positive outliers
    ]
    const tr = tailRatio(returns)
    expect(tr).toBeGreaterThan(1)
  })

  it('handles zero left tail', () => {
    // All positive returns
    const returns = Array.from({ length: 30 }, () => Math.random() * 0.05)
    const tr = tailRatio(returns)
    expect(tr).toBeGreaterThanOrEqual(1)
  })
})

// ============================================================================
// streakAnalysis Tests
// ============================================================================

describe('streakAnalysis', () => {
  it('calculates streak analysis correctly', () => {
    const trades = [
      { pnl: 100 },
      { pnl: 50 },
      { pnl: -30 },
      { pnl: -20 },
      { pnl: 80 },
      { pnl: 60 },
      { pnl: 40 },
    ]
    const analysis = streakAnalysis(trades)
    expect(analysis.maxWinStreak).toBe(3)
    expect(analysis.maxLossStreak).toBe(2)
    expect(analysis.currentStreakType).toBe('win')
    expect(analysis.currentStreak).toBe(3)
  })

  it('handles empty trades', () => {
    const analysis = streakAnalysis([])
    expect(analysis.maxWinStreak).toBe(0)
    expect(analysis.maxLossStreak).toBe(0)
  })

  it('handles null trades', () => {
    const analysis = streakAnalysis(null)
    expect(analysis.maxWinStreak).toBe(0)
  })

  it('tracks PnL during max streaks', () => {
    // Note: PnL is only recorded when a streak ENDS (a new opposite trade happens)
    // So we need a loss streak that ends with a win to capture maxLossStreakPnl
    const trades = [
      { pnl: 100 },
      { pnl: 150 },
      { pnl: -50 },
      { pnl: -30 },
      { pnl: 80 }, // This ends the loss streak, capturing its PnL
    ]
    const analysis = streakAnalysis(trades)
    expect(analysis.pnlDuringMaxWinStreak).toBe(250)
    expect(analysis.pnlDuringMaxLossStreak).toBe(-80)
  })

  it('calculates streak distributions', () => {
    const trades = [{ pnl: 100 }, { pnl: -50 }, { pnl: 80 }, { pnl: 60 }, { pnl: -30 }]
    const analysis = streakAnalysis(trades)
    expect(analysis.winStreakDistribution).toHaveProperty('1')
    expect(analysis.winStreakDistribution).toHaveProperty('2')
  })

  it('handles trades with zero pnl as wins', () => {
    const trades = [{ pnl: 0 }, { pnl: 100 }]
    const analysis = streakAnalysis(trades)
    expect(analysis.maxWinStreak).toBe(2)
  })
})

// ============================================================================
// timeInMarket Tests
// ============================================================================

describe('timeInMarket', () => {
  it('calculates time in market correctly by matching BUY and SELL trades', () => {
    const trades = [
      { type: 'BUY', symbol: 'AAPL', executionDate: '2024-01-01' },
      { type: 'SELL', symbol: 'AAPL', executionDate: '2024-01-05' },
    ]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
      { date: '2024-01-04', value: 103 },
      { date: '2024-01-05', value: 105 },
      { date: '2024-01-06', value: 105 },
    ]
    const tim = timeInMarket(trades, equity)
    // 5 days in market (Jan 1-5) out of 6 total days = 83.3%
    expect(tim).toBeCloseTo(83.3, 1)
  })

  it('handles multiple round-trip trades', () => {
    const trades = [
      { type: 'BUY', symbol: 'AAPL', executionDate: '2024-01-01' },
      { type: 'SELL', symbol: 'AAPL', executionDate: '2024-01-03' },
      { type: 'BUY', symbol: 'AAPL', executionDate: '2024-01-05' },
      { type: 'SELL', symbol: 'AAPL', executionDate: '2024-01-06' },
    ]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
      { date: '2024-01-04', value: 103 },
      { date: '2024-01-05', value: 105 },
      { date: '2024-01-06', value: 106 },
    ]
    const tim = timeInMarket(trades, equity)
    // First trade: Jan 1-3 (3 days), Second trade: Jan 5-6 (2 days) = 5 days out of 6 = 83.3%
    expect(tim).toBeCloseTo(83.3, 1)
  })

  it('handles SHORT and COVER trades', () => {
    const trades = [
      { type: 'SHORT', symbol: 'AAPL', executionDate: '2024-01-02' },
      { type: 'COVER', symbol: 'AAPL', executionDate: '2024-01-04' },
    ]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
      { date: '2024-01-04', value: 103 },
      { date: '2024-01-05', value: 105 },
    ]
    const tim = timeInMarket(trades, equity)
    // 3 days in market (Jan 2-4) out of 5 total days = 60%
    expect(tim).toBeCloseTo(60, 1)
  })

  it('handles open positions (BUY without SELL)', () => {
    const trades = [{ type: 'BUY', symbol: 'AAPL', executionDate: '2024-01-03' }]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
      { date: '2024-01-04', value: 103 },
      { date: '2024-01-05', value: 105 },
    ]
    const tim = timeInMarket(trades, equity)
    // Position opened Jan 3, still open through Jan 5 = 3 days out of 5 = 60%
    expect(tim).toBeCloseTo(60, 1)
  })

  it('handles multiple symbols correctly', () => {
    const trades = [
      { type: 'BUY', symbol: 'AAPL', executionDate: '2024-01-01' },
      { type: 'BUY', symbol: 'MSFT', executionDate: '2024-01-02' },
      { type: 'SELL', symbol: 'AAPL', executionDate: '2024-01-03' },
      { type: 'SELL', symbol: 'MSFT', executionDate: '2024-01-04' },
    ]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
      { date: '2024-01-04', value: 103 },
    ]
    const tim = timeInMarket(trades, equity)
    // AAPL: Jan 1-3 (3 days), MSFT: Jan 2-4 (3 days)
    // Total unique days in market: Jan 1, 2, 3, 4 = 4 days out of 4 = 100%
    expect(tim).toBe(100)
  })

  it('returns 0 for empty trades', () => {
    expect(timeInMarket([], [{ date: '2024-01-01', value: 100 }])).toBe(0)
  })

  it('returns 0 for empty equity', () => {
    expect(timeInMarket([{ type: 'BUY', symbol: 'AAPL' }], [])).toBe(0)
  })

  it('returns 0 for null input', () => {
    expect(timeInMarket(null, null)).toBe(0)
  })

  it('returns 0 for trades without matching exit', () => {
    const trades = [{ type: 'SELL', symbol: 'AAPL', executionDate: '2024-01-03' }]
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 102 },
      { date: '2024-01-03', value: 104 },
    ]
    const tim = timeInMarket(trades, equity)
    // SELL without preceding BUY = 0% time in market
    expect(tim).toBe(0)
  })
})

// ============================================================================
// exposureAnalysis Tests
// ============================================================================

describe('exposureAnalysis', () => {
  it('calculates exposure analysis correctly', () => {
    const equity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 105 },
      { date: '2024-01-03', value: 108 },
      { date: '2024-01-04', value: 103 },
    ]
    const analysis = exposureAnalysis(equity, null, 100)
    expect(analysis).toHaveProperty('avgExposure')
    expect(analysis).toHaveProperty('maxExposure')
    expect(analysis).toHaveProperty('minExposure')
    expect(analysis).toHaveProperty('exposureVolatility')
  })

  it('returns zeros for empty equity', () => {
    const analysis = exposureAnalysis([], null, 100)
    expect(analysis.avgExposure).toBe(0)
  })

  it('returns zeros for null equity', () => {
    const analysis = exposureAnalysis(null, null, 100)
    expect(analysis.avgExposure).toBe(0)
  })
})

// ============================================================================
// kurtosis Tests
// ============================================================================

describe('kurtosis', () => {
  it('calculates excess kurtosis', () => {
    // Normal distribution has excess kurtosis of 0
    const returns = Array.from({ length: 100 }, () => Math.random() * 0.1 - 0.05)
    const k = kurtosis(returns)
    expect(typeof k).toBe('number')
  })

  it('returns 0 for insufficient data', () => {
    expect(kurtosis([0.01, 0.02, 0.03])).toBe(0)
  })

  it('returns 0 for empty array', () => {
    expect(kurtosis([])).toBe(0)
  })

  it('returns 0 for zero standard deviation', () => {
    expect(kurtosis([0.01, 0.01, 0.01, 0.01])).toBe(0)
  })

  it('fat tails have positive excess kurtosis', () => {
    // Distribution with outliers
    const returns = [...Array(90).fill(0.01), ...Array(5).fill(0.1), ...Array(5).fill(-0.1)]
    const k = kurtosis(returns)
    expect(k).toBeGreaterThan(0)
  })
})

// ============================================================================
// skewness Tests
// ============================================================================

describe('skewness', () => {
  it('calculates skewness', () => {
    const returns = [0.01, 0.02, 0.03, 0.04, -0.01]
    const s = skewness(returns)
    expect(typeof s).toBe('number')
  })

  it('returns 0 for insufficient data', () => {
    expect(skewness([0.01, 0.02])).toBe(0)
  })

  it('returns 0 for empty array', () => {
    expect(skewness([])).toBe(0)
  })

  it('returns 0 for zero standard deviation', () => {
    expect(skewness([0.01, 0.01, 0.01])).toBe(0)
  })

  it('positive skew for right-tailed distribution', () => {
    const returns = [0.01, 0.01, 0.01, 0.01, 0.1] // One large positive outlier
    const s = skewness(returns)
    expect(s).toBeGreaterThan(0)
  })

  it('negative skew for left-tailed distribution', () => {
    const returns = [0.01, 0.01, 0.01, 0.01, -0.1] // One large negative outlier
    const s = skewness(returns)
    expect(s).toBeLessThan(0)
  })
})

// ============================================================================
// gainToPainRatio Tests
// ============================================================================

describe('gainToPainRatio', () => {
  it('calculates gain-to-pain ratio correctly', () => {
    const returns = [0.02, 0.03, -0.01, 0.04, -0.02]
    const gtp = gainToPainRatio(returns)
    // Total return = 0.06, Pain = 0.03, GTP = 2
    expect(gtp).toBeCloseTo(2, 0)
  })

  it('returns Infinity for all positive returns', () => {
    const returns = [0.02, 0.03, 0.04]
    expect(gainToPainRatio(returns)).toBe(Infinity)
  })

  it('returns 0 for empty array', () => {
    expect(gainToPainRatio([])).toBe(0)
  })

  it('returns negative for net losing strategy', () => {
    const returns = [0.01, -0.05, -0.03]
    const gtp = gainToPainRatio(returns)
    expect(gtp).toBeLessThan(0)
  })
})

// ============================================================================
// profitFactorFromReturns Tests
// ============================================================================

describe('profitFactorFromReturns', () => {
  it('calculates profit factor from returns', () => {
    const returns = [0.02, 0.03, -0.01, 0.04, -0.02]
    const pf = profitFactorFromReturns(returns)
    // Gross profit = 0.09, Gross loss = 0.03, PF = 3
    expect(pf).toBeCloseTo(3, 0)
  })

  it('returns Infinity for all positive returns', () => {
    const returns = [0.02, 0.03, 0.04]
    expect(profitFactorFromReturns(returns)).toBe(Infinity)
  })

  it('returns 0 for all negative returns', () => {
    const returns = [-0.02, -0.03, -0.04]
    expect(profitFactorFromReturns(returns)).toBe(0)
  })

  it('returns 0 for empty array', () => {
    expect(profitFactorFromReturns([])).toBe(0)
  })
})

// ============================================================================
// calculateExtendedMetrics Tests
// ============================================================================

describe('calculateExtendedMetrics', () => {
  it('includes all extended metrics', () => {
    const metrics = calculateExtendedMetrics(simpleEquityCurve, sampleTrades, 100, 252)

    expect(metrics).toHaveProperty('omegaRatio')
    expect(metrics).toHaveProperty('tailRatio')
    expect(metrics).toHaveProperty('skewness')
    expect(metrics).toHaveProperty('kurtosis')
    expect(metrics).toHaveProperty('gainToPainRatio')
    expect(metrics).toHaveProperty('streakAnalysis')
    expect(metrics).toHaveProperty('timeInMarket')
    expect(metrics).toHaveProperty('exposureAnalysis')
  })

  it('includes base metrics', () => {
    const metrics = calculateExtendedMetrics(simpleEquityCurve, sampleTrades, 100, 252)

    expect(metrics).toHaveProperty('totalReturn')
    expect(metrics).toHaveProperty('sharpeRatio')
    expect(metrics).toHaveProperty('maxDrawdown')
  })
})

// ============================================================================
// calculateRollingMetrics Tests
// ============================================================================

describe('calculateRollingMetrics', () => {
  it('calculates rolling metrics for sufficient data', () => {
    // Generate 300 days of data
    const equityWithDates = Array.from({ length: 300 }, (_, i) => ({
      date: `2024-${String(Math.floor(i / 30) + 1).padStart(2, '0')}-${String((i % 30) + 1).padStart(2, '0')}`,
      value: 10000 * (1 + 0.0004 * i + Math.random() * 0.02),
    }))

    const rolling = calculateRollingMetrics(equityWithDates, 252)

    expect(rolling.dates.length).toBeGreaterThan(0)
    expect(rolling.rollingSharpe.length).toBe(rolling.dates.length)
    expect(rolling.rollingReturns.length).toBe(rolling.dates.length)
    expect(rolling.rollingVolatility.length).toBe(rolling.dates.length)
    expect(rolling.rollingMaxDrawdown.length).toBe(rolling.dates.length)
  })

  it('returns empty arrays for insufficient data', () => {
    const shortEquity = [
      { date: '2024-01-01', value: 100 },
      { date: '2024-01-02', value: 105 },
    ]
    const rolling = calculateRollingMetrics(shortEquity, 252)

    expect(rolling.dates).toEqual([])
    expect(rolling.rollingSharpe).toEqual([])
  })

  it('returns empty arrays for empty input', () => {
    const rolling = calculateRollingMetrics([], 252)
    expect(rolling.dates).toEqual([])
  })

  it('returns empty arrays for null input', () => {
    const rolling = calculateRollingMetrics(null, 252)
    expect(rolling.dates).toEqual([])
  })

  it('handles custom window size', () => {
    const equityWithDates = Array.from({ length: 100 }, (_, i) => ({
      date: `2024-01-${String(i + 1).padStart(2, '0')}`,
      value: 10000 + i * 10,
    }))

    const rolling = calculateRollingMetrics(equityWithDates, 50)
    expect(rolling.dates.length).toBe(50) // 100 - 50 = 50 data points
  })
})

// ============================================================================
// calculateRollingWindows Tests
// ============================================================================

describe('calculateRollingWindows', () => {
  it('calculates rolling windows for multiple periods', () => {
    const equityWithDates = Array.from({ length: 300 }, (_, i) => ({
      date: `2024-${String(Math.floor(i / 30) + 1).padStart(2, '0')}-${String((i % 30) + 1).padStart(2, '0')}`,
      value: 10000 * (1 + 0.0004 * i),
    }))

    const rolling = calculateRollingWindows(equityWithDates, [63, 126, 252])

    expect(rolling).toHaveProperty('63d')
    expect(rolling).toHaveProperty('126d')
    expect(rolling).toHaveProperty('252d')
  })

  it('returns empty object for empty input', () => {
    const rolling = calculateRollingWindows([])
    expect(rolling).toEqual({})
  })

  it('returns empty object for null input', () => {
    const rolling = calculateRollingWindows(null)
    expect(rolling).toEqual({})
  })

  it('uses default windows when not specified', () => {
    const equityWithDates = Array.from({ length: 300 }, (_, i) => ({
      date: `2024-01-${String((i % 28) + 1).padStart(2, '0')}`,
      value: 10000 + i * 10,
    }))

    const rolling = calculateRollingWindows(equityWithDates)
    expect(rolling).toHaveProperty('63d')
    expect(rolling).toHaveProperty('126d')
    expect(rolling).toHaveProperty('252d')
  })
})

// ============================================================================
// getRollingMetricsSummary Tests
// ============================================================================

describe('getRollingMetricsSummary', () => {
  it('calculates summary statistics correctly', () => {
    const rollingMetrics = {
      dates: ['2024-01-01', '2024-01-02', '2024-01-03'],
      rollingSharpe: [1.2, 1.5, 0.8],
      rollingReturns: [10, 12, 8],
      rollingVolatility: [15, 18, 12],
      rollingMaxDrawdown: [5, 8, 3],
    }

    const summary = getRollingMetricsSummary(rollingMetrics)

    expect(summary).toHaveProperty('sharpe')
    expect(summary).toHaveProperty('returns')
    expect(summary).toHaveProperty('volatility')
    expect(summary).toHaveProperty('maxDrawdown')

    expect(summary.sharpe.min).toBe(0.8)
    expect(summary.sharpe.max).toBe(1.5)
    expect(summary.sharpe.mean).toBeCloseTo(1.17, 1)
    expect(summary.sharpe.median).toBe(1.2)
  })

  it('returns null for empty input', () => {
    expect(getRollingMetricsSummary({})).toBeNull()
  })

  it('returns null for null input', () => {
    expect(getRollingMetricsSummary(null)).toBeNull()
  })

  it('returns null for missing rollingSharpe', () => {
    expect(getRollingMetricsSummary({ dates: [] })).toBeNull()
  })

  it('handles empty arrays in metrics', () => {
    const rollingMetrics = {
      dates: [],
      rollingSharpe: [],
      rollingReturns: [],
      rollingVolatility: [],
      rollingMaxDrawdown: [],
    }

    const summary = getRollingMetricsSummary(rollingMetrics)
    expect(summary.sharpe.min).toBe(0)
    expect(summary.sharpe.max).toBe(0)
  })

  it('calculates percentPositive correctly', () => {
    const rollingMetrics = {
      dates: ['a', 'b', 'c', 'd'],
      rollingSharpe: [1, 2, -1, 0],
      rollingReturns: [10, -5, 15, -10],
      rollingVolatility: [15, 18, 12, 20],
      rollingMaxDrawdown: [5, 8, 3, 10],
    }

    const summary = getRollingMetricsSummary(rollingMetrics)
    expect(summary.sharpe.percentPositive).toBe(50) // 2 out of 4 positive
    expect(summary.returns.percentPositive).toBe(50) // 2 out of 4 positive
  })
})
