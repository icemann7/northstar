/**
 * Walk-Forward Validation Module Tests
 */

import { describe, it, expect, vi } from 'vitest'
import {
  createWalkForwardWindows,
  calculateWindowMetrics,
  calculateDegradationFactor,
  runWalkForwardAnalysis,
  calculateWalkForwardSummary,
  calculateRobustnessScore,
  analyzeParameterStability,
  generateWalkForwardReport
} from './walkForward'

// ============================================================================
// Test Fixtures
// ============================================================================

// Generate sample equity curve with dates
function generateEquityCurve(days, startValue = 10000, dailyReturn = 0.0004) {
  const data = []
  let value = startValue
  const startDate = new Date('2020-01-01')

  for (let i = 0; i < days; i++) {
    const date = new Date(startDate)
    date.setDate(date.getDate() + i)
    data.push({
      date: date.toISOString().split('T')[0],
      value
    })
    value *= (1 + dailyReturn + (Math.random() - 0.5) * 0.02)
  }

  return data
}

// Standard test equity curve (500 days)
const sampleEquity = generateEquityCurve(500)

// Short equity curve (100 days)
const shortEquity = generateEquityCurve(100)

// ============================================================================
// createWalkForwardWindows Tests
// ============================================================================

describe('createWalkForwardWindows', () => {
  it('creates rolling windows correctly', () => {
    const config = {
      inSampleDays: 252,
      outOfSampleDays: 63,
      mode: 'rolling',
      minWindows: 3
    }

    const windows = createWalkForwardWindows(sampleEquity, config)

    expect(windows.length).toBeGreaterThan(0)
    expect(windows[0].inSamplePeriod.startIndex).toBe(0)
    expect(windows[0].inSamplePeriod.endIndex).toBe(251)
    expect(windows[0].outOfSamplePeriod.startIndex).toBe(252)
    expect(windows[0].outOfSamplePeriod.endIndex).toBe(314)
  })

  it('creates anchored windows correctly', () => {
    const config = {
      inSampleDays: 200,
      outOfSampleDays: 50,
      mode: 'anchored',
      minWindows: 2
    }

    const windows = createWalkForwardWindows(sampleEquity, config)

    expect(windows.length).toBeGreaterThan(0)

    // All anchored windows start at index 0
    windows.forEach(window => {
      expect(window.inSamplePeriod.startIndex).toBe(0)
    })
  })

  it('returns empty array for empty data', () => {
    const windows = createWalkForwardWindows([], { inSampleDays: 252, outOfSampleDays: 63 })
    expect(windows).toEqual([])
  })

  it('returns empty array for null data', () => {
    const windows = createWalkForwardWindows(null, { inSampleDays: 252, outOfSampleDays: 63 })
    expect(windows).toEqual([])
  })

  it('returns empty array when data is insufficient', () => {
    const config = { inSampleDays: 252, outOfSampleDays: 63 }
    const windows = createWalkForwardWindows(shortEquity, config)
    expect(windows).toEqual([])
  })

  it('warns when minimum windows not met', () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const config = {
      inSampleDays: 200,
      outOfSampleDays: 100,
      mode: 'rolling',
      minWindows: 10
    }

    createWalkForwardWindows(sampleEquity, config)

    expect(consoleWarn).toHaveBeenCalled()
    consoleWarn.mockRestore()
  })

  it('uses default values when not specified', () => {
    const windows = createWalkForwardWindows(sampleEquity, {})
    expect(windows.length).toBeGreaterThan(0)
  })
})

// ============================================================================
// calculateWindowMetrics Tests
// ============================================================================

describe('calculateWindowMetrics', () => {
  it('calculates metrics for a valid period', () => {
    const period = { startIndex: 0, endIndex: 99 }
    const metrics = calculateWindowMetrics(sampleEquity, period)

    expect(metrics).toHaveProperty('totalReturn')
    expect(metrics).toHaveProperty('cagr')
    expect(metrics).toHaveProperty('sharpeRatio')
    expect(metrics).toHaveProperty('maxDrawdown')
    expect(metrics).toHaveProperty('tradingDays')
    expect(metrics.tradingDays).toBe(100)
  })

  it('returns null for invalid period', () => {
    const period = { startIndex: 100, endIndex: 50 } // Invalid: start > end
    const metrics = calculateWindowMetrics(sampleEquity, period)
    expect(metrics).toBeNull()
  })

  it('returns null for out-of-bounds period', () => {
    const period = { startIndex: 0, endIndex: 10000 }
    const metrics = calculateWindowMetrics(sampleEquity, period)
    expect(metrics).toBeNull()
  })

  it('returns null for period with single point', () => {
    const period = { startIndex: 0, endIndex: 0 }
    const metrics = calculateWindowMetrics(sampleEquity, period)
    expect(metrics).toBeNull()
  })
})

// ============================================================================
// calculateDegradationFactor Tests
// ============================================================================

describe('calculateDegradationFactor', () => {
  it('returns ratio of OOS to IS Sharpe', () => {
    const isMetrics = { sharpeRatio: 2.0 }
    const oosMetrics = { sharpeRatio: 1.5 }

    const df = calculateDegradationFactor(isMetrics, oosMetrics)
    expect(df).toBe(0.75)
  })

  it('returns 1 when IS Sharpe is 0 and OOS is positive', () => {
    const isMetrics = { sharpeRatio: 0 }
    const oosMetrics = { sharpeRatio: 1.0 }

    const df = calculateDegradationFactor(isMetrics, oosMetrics)
    expect(df).toBe(1)
  })

  it('returns 0 when IS Sharpe is 0 and OOS is negative', () => {
    const isMetrics = { sharpeRatio: 0 }
    const oosMetrics = { sharpeRatio: -1.0 }

    const df = calculateDegradationFactor(isMetrics, oosMetrics)
    expect(df).toBe(0)
  })

  it('returns 1.5 when IS is negative but OOS is positive', () => {
    const isMetrics = { sharpeRatio: -0.5 }
    const oosMetrics = { sharpeRatio: 1.0 }

    const df = calculateDegradationFactor(isMetrics, oosMetrics)
    expect(df).toBe(1.5)
  })

  it('returns 0 for null metrics', () => {
    expect(calculateDegradationFactor(null, null)).toBe(0)
    expect(calculateDegradationFactor({ sharpeRatio: 1 }, null)).toBe(0)
    expect(calculateDegradationFactor(null, { sharpeRatio: 1 })).toBe(0)
  })
})

// ============================================================================
// runWalkForwardAnalysis Tests
// ============================================================================

describe('runWalkForwardAnalysis', () => {
  it('runs complete walk-forward analysis', () => {
    const config = {
      inSampleDays: 150,
      outOfSampleDays: 50,
      mode: 'rolling',
      minWindows: 2
    }

    const result = runWalkForwardAnalysis(sampleEquity, config)

    expect(result.isValid).toBe(true)
    expect(result.windows.length).toBeGreaterThan(0)
    expect(result.summary).not.toBeNull()
    expect(result.robustnessScore).toBeGreaterThanOrEqual(0)
    expect(result.robustnessScore).toBeLessThanOrEqual(100)
  })

  it('returns invalid result for empty data', () => {
    const result = runWalkForwardAnalysis([], { inSampleDays: 252, outOfSampleDays: 63 })

    expect(result.isValid).toBe(false)
    expect(result.error).toBe('No equity data provided')
    expect(result.robustnessScore).toBe(0)
  })

  it('returns invalid result for insufficient data', () => {
    const config = {
      inSampleDays: 252,
      outOfSampleDays: 63,
      minWindows: 3
    }

    const result = runWalkForwardAnalysis(shortEquity, config)

    expect(result.isValid).toBe(false)
    expect(result.error).toBe('Insufficient data for walk-forward analysis')
  })

  it('includes window metrics in results', () => {
    const config = {
      inSampleDays: 150,
      outOfSampleDays: 50,
      mode: 'rolling'
    }

    const result = runWalkForwardAnalysis(sampleEquity, config)

    result.windows.forEach(window => {
      expect(window).toHaveProperty('inSampleMetrics')
      expect(window).toHaveProperty('outOfSampleMetrics')
      expect(window).toHaveProperty('degradationFactor')
    })
  })

  it('passes params to window results', () => {
    const config = { inSampleDays: 150, outOfSampleDays: 50 }
    const options = { params: { lookback: 20, threshold: 0.5 } }

    const result = runWalkForwardAnalysis(sampleEquity, config, options)

    expect(result.windows[0].optimizedParams).toEqual(options.params)
  })
})

// ============================================================================
// calculateWalkForwardSummary Tests
// ============================================================================

describe('calculateWalkForwardSummary', () => {
  it('calculates summary statistics', () => {
    const windowResults = [
      {
        inSampleMetrics: { sharpeRatio: 1.5, totalReturn: 15 },
        outOfSampleMetrics: { sharpeRatio: 1.2, totalReturn: 8, maxDrawdown: 10 },
        degradationFactor: 0.8
      },
      {
        inSampleMetrics: { sharpeRatio: 1.8, totalReturn: 20 },
        outOfSampleMetrics: { sharpeRatio: 1.0, totalReturn: 5, maxDrawdown: 12 },
        degradationFactor: 0.56
      }
    ]

    const summary = calculateWalkForwardSummary(windowResults)

    expect(summary.totalWindows).toBe(2)
    expect(summary.avgInSampleSharpe).toBe(1.65)
    expect(summary.avgOutOfSampleSharpe).toBe(1.1)
    expect(summary.avgDegradationFactor).toBe(0.68)
    expect(summary.oosWinRate).toBe(100) // Both OOS Sharpes > 0
  })

  it('returns null for empty results', () => {
    expect(calculateWalkForwardSummary([])).toBeNull()
    expect(calculateWalkForwardSummary(null)).toBeNull()
  })

  it('returns null when no valid windows', () => {
    const windowResults = [
      { inSampleMetrics: null, outOfSampleMetrics: null }
    ]
    expect(calculateWalkForwardSummary(windowResults)).toBeNull()
  })

  it('calculates OOS win rate correctly', () => {
    const windowResults = [
      {
        inSampleMetrics: { sharpeRatio: 1.5, totalReturn: 15 },
        outOfSampleMetrics: { sharpeRatio: 1.0, totalReturn: 5, maxDrawdown: 10 },
        degradationFactor: 0.67
      },
      {
        inSampleMetrics: { sharpeRatio: 1.8, totalReturn: 20 },
        outOfSampleMetrics: { sharpeRatio: -0.5, totalReturn: -5, maxDrawdown: 15 },
        degradationFactor: -0.28
      }
    ]

    const summary = calculateWalkForwardSummary(windowResults)
    expect(summary.oosWinRate).toBe(50) // 1 out of 2 positive
  })
})

// ============================================================================
// calculateRobustnessScore Tests
// ============================================================================

describe('calculateRobustnessScore', () => {
  it('returns high score for robust strategy', () => {
    const summary = {
      oosWinRate: 80,
      avgDegradationFactor: 0.9,
      sharpeStability: 85,
      oosPositiveReturnRate: 90
    }
    const windowResults = Array(6).fill({}) // 6 windows

    const score = calculateRobustnessScore(windowResults, summary)
    expect(score).toBeGreaterThan(70)
  })

  it('returns low score for poor strategy', () => {
    const summary = {
      oosWinRate: 20,
      avgDegradationFactor: 0.3,
      sharpeStability: 30,
      oosPositiveReturnRate: 25
    }
    const windowResults = Array(3).fill({})

    const score = calculateRobustnessScore(windowResults, summary)
    expect(score).toBeLessThan(40)
  })

  it('applies penalty for insufficient windows', () => {
    const summary = {
      oosWinRate: 80,
      avgDegradationFactor: 0.9,
      sharpeStability: 85,
      oosPositiveReturnRate: 90
    }

    const score6Windows = calculateRobustnessScore(Array(6).fill({}), summary)
    const score4Windows = calculateRobustnessScore(Array(4).fill({}), summary)
    const score3Windows = calculateRobustnessScore(Array(3).fill({}), summary)

    // 6 windows: no penalty
    // 4 or 3 windows: 20% penalty (< 5)
    expect(score4Windows).toBeLessThan(score6Windows)
    expect(score3Windows).toBe(score4Windows) // Same penalty tier
  })

  it('returns 0 for null summary', () => {
    expect(calculateRobustnessScore([], null)).toBe(0)
  })

  it('returns 0 for empty windows', () => {
    expect(calculateRobustnessScore([], { oosWinRate: 80 })).toBe(0)
  })

  it('caps score at 100', () => {
    const summary = {
      oosWinRate: 100,
      avgDegradationFactor: 1.5,
      sharpeStability: 100,
      oosPositiveReturnRate: 100
    }
    const score = calculateRobustnessScore(Array(10).fill({}), summary)
    expect(score).toBeLessThanOrEqual(100)
  })
})

// ============================================================================
// analyzeParameterStability Tests
// ============================================================================

describe('analyzeParameterStability', () => {
  it('analyzes numeric parameter stability', () => {
    const windowResults = [
      { optimizedParams: { lookback: 20, threshold: 0.5 } },
      { optimizedParams: { lookback: 22, threshold: 0.48 } },
      { optimizedParams: { lookback: 19, threshold: 0.52 } }
    ]

    const analysis = analyzeParameterStability(windowResults)

    expect(analysis).not.toBeNull()
    expect(analysis.parameters.lookback).toHaveProperty('mean')
    expect(analysis.parameters.lookback).toHaveProperty('stdDev')
    expect(analysis.parameters.lookback).toHaveProperty('stability')
    expect(analysis.overallStability).toBeGreaterThan(0)
  })

  it('handles non-numeric parameters', () => {
    const windowResults = [
      { optimizedParams: { mode: 'fast' } },
      { optimizedParams: { mode: 'fast' } },
      { optimizedParams: { mode: 'slow' } }
    ]

    const analysis = analyzeParameterStability(windowResults)

    expect(analysis.parameters.mode.values).toContain('fast')
    expect(analysis.parameters.mode.values).toContain('slow')
    expect(analysis.parameters.mode.stability).toBe(50)
  })

  it('returns null for empty results', () => {
    expect(analyzeParameterStability([])).toBeNull()
    expect(analyzeParameterStability(null)).toBeNull()
  })

  it('returns null when no params', () => {
    const windowResults = [
      { optimizedParams: null },
      { optimizedParams: null }
    ]
    expect(analyzeParameterStability(windowResults)).toBeNull()
  })
})

// ============================================================================
// generateWalkForwardReport Tests
// ============================================================================

describe('generateWalkForwardReport', () => {
  it('generates report for valid results', () => {
    const results = {
      isValid: true,
      windows: Array(5).fill({}),
      summary: {
        totalWindows: 5,
        avgDegradationFactor: 0.85,
        oosWinRate: 80,
        avgOutOfSampleSharpe: 1.2,
        avgOutOfSampleReturn: 10,
        avgOutOfSampleMaxDrawdown: 8,
        sharpeStability: 75
      },
      robustnessScore: 72
    }

    const report = generateWalkForwardReport(results)

    expect(report.status).toBe('robust')
    expect(report.robustnessScore).toBe(72)
    expect(report.interpretation).toContain('Good') // Score 70-79 says "Good" in interpretation
    expect(Array.isArray(report.recommendations)).toBe(true)
  })

  it('returns invalid status for failed analysis', () => {
    const results = {
      isValid: false,
      error: 'Insufficient data'
    }

    const report = generateWalkForwardReport(results)

    expect(report.status).toBe('invalid')
    expect(report.message).toBe('Insufficient data')
  })

  it('returns correct status based on score', () => {
    const createResults = (score) => ({
      isValid: true,
      windows: Array(5).fill({}),
      summary: {
        totalWindows: 5,
        avgDegradationFactor: 0.5,
        oosWinRate: 50,
        avgOutOfSampleSharpe: 0.5,
        avgOutOfSampleReturn: 5,
        avgOutOfSampleMaxDrawdown: 15,
        sharpeStability: 50
      },
      robustnessScore: score
    })

    expect(generateWalkForwardReport(createResults(85)).status).toBe('robust')
    expect(generateWalkForwardReport(createResults(65)).status).toBe('moderate')
    expect(generateWalkForwardReport(createResults(35)).status).toBe('weak')
    expect(generateWalkForwardReport(createResults(20)).status).toBe('poor')
  })

  it('generates appropriate recommendations', () => {
    const results = {
      isValid: true,
      windows: Array(3).fill({}),
      summary: {
        totalWindows: 3,
        avgDegradationFactor: 0.3, // Low - should trigger recommendation
        oosWinRate: 40, // Low - should trigger recommendation
        avgOutOfSampleSharpe: 0.5,
        avgOutOfSampleReturn: 5,
        avgOutOfSampleMaxDrawdown: 25, // High - should trigger recommendation
        sharpeStability: 30 // Low - should trigger recommendation
      },
      robustnessScore: 30
    }

    const report = generateWalkForwardReport(results)

    expect(report.recommendations.length).toBeGreaterThan(0)
    expect(report.recommendations.some(r => r.includes('degradation'))).toBe(true)
    expect(report.recommendations.some(r => r.includes('win rate'))).toBe(true)
  })

  it('generates positive recommendation for strong strategy', () => {
    const results = {
      isValid: true,
      windows: Array(6).fill({}),
      summary: {
        totalWindows: 6,
        avgDegradationFactor: 0.9,
        oosWinRate: 85,
        avgOutOfSampleSharpe: 1.5,
        avgOutOfSampleReturn: 15,
        avgOutOfSampleMaxDrawdown: 8,
        sharpeStability: 80
      },
      robustnessScore: 80
    }

    const report = generateWalkForwardReport(results)
    expect(report.recommendations.some(r => r.includes('forward testing'))).toBe(true)
  })
})
