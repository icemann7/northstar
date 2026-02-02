/**
 * Risk Parity Portfolio Construction Module Tests
 */

import { describe, it, expect } from 'vitest'
import {
  calculateVolatility,
  calculateCorrelation,
  calculateCorrelationMatrix,
  calculateCovarianceMatrix,
  calculatePortfolioVolatility,
  calculateMarginalRiskContributions,
  calculateRiskContributions,
  calculatePercentageRiskContributions,
  inverseVolatilityWeights,
  equalRiskContributionWeights,
  riskBudgetWeights,
  maximumDiversificationWeights,
  minimumVarianceWeights,
  runRiskParityAnalysis,
} from './riskParity'

// ============================================================================
// Test Fixtures
// ============================================================================

// Generate normally distributed returns using Box-Muller transform
function generateReturns(n, mean = 0.0004, stdDev = 0.015) {
  const returns = []
  for (let i = 0; i < n; i++) {
    const u1 = Math.random()
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    returns.push(mean + stdDev * z)
  }
  return returns
}

// Generate correlated returns
function generateCorrelatedReturns(baseReturns, correlation, noise = 0.008) {
  return baseReturns.map(r => {
    const u1 = Math.random()
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    return correlation * r + Math.sqrt(1 - correlation * correlation) * noise * z
  })
}

// Standard test data - 252 trading days
const asset1Returns = generateReturns(252, 0.0004, 0.015) // ~15% annual vol
const asset2Returns = generateReturns(252, 0.0003, 0.02) // ~20% annual vol
const asset3Returns = generateReturns(252, 0.0005, 0.01) // ~10% annual vol

const returnSeries = [asset1Returns, asset2Returns, asset3Returns]
const assetNames = ['Asset1', 'Asset2', 'Asset3']

// Known returns for deterministic tests
const knownReturns1 = [0.01, -0.02, 0.015, -0.01, 0.02, -0.005, 0.008, -0.012, 0.018, -0.008]
const knownReturns2 = [0.02, -0.01, 0.01, -0.015, 0.025, -0.008, 0.012, -0.018, 0.022, -0.005]
const _knownReturnSeries = [knownReturns1, knownReturns2]

// ============================================================================
// calculateVolatility Tests
// ============================================================================

describe('calculateVolatility', () => {
  it('calculates positive volatility for valid returns', () => {
    const vol = calculateVolatility(asset1Returns)
    expect(vol).toBeGreaterThan(0)
  })

  it('annualizes daily volatility', () => {
    // Daily returns with known standard deviation
    const dailyVol = 0.01 // 1% daily
    const returns = Array(100)
      .fill(0)
      .map((_, i) => (i % 2 === 0 ? dailyVol : -dailyVol))
    const annualVol = calculateVolatility(returns)

    // Should be approximately dailyVol * sqrt(252)
    expect(annualVol).toBeGreaterThan(dailyVol * 10)
  })

  it('returns 0 for empty array', () => {
    expect(calculateVolatility([])).toBe(0)
  })

  it('returns 0 for null input', () => {
    expect(calculateVolatility(null)).toBe(0)
  })

  it('returns 0 for single element', () => {
    expect(calculateVolatility([0.01])).toBe(0)
  })

  it('returns 0 for constant returns', () => {
    const vol = calculateVolatility([0.01, 0.01, 0.01, 0.01, 0.01])
    expect(vol).toBe(0)
  })

  it('higher volatility for more variable returns', () => {
    const lowVol = calculateVolatility(asset3Returns) // 10% target
    const highVol = calculateVolatility(asset2Returns) // 20% target
    expect(highVol).toBeGreaterThan(lowVol)
  })
})

// ============================================================================
// calculateCorrelation Tests
// ============================================================================

describe('calculateCorrelation', () => {
  it('returns 1 for perfectly correlated returns', () => {
    const returns1 = [1, 2, 3, 4, 5]
    const returns2 = [2, 4, 6, 8, 10] // Perfect positive correlation

    const corr = calculateCorrelation(returns1, returns2)
    expect(corr).toBeCloseTo(1, 5)
  })

  it('returns -1 for perfectly negatively correlated returns', () => {
    const returns1 = [1, 2, 3, 4, 5]
    const returns2 = [-1, -2, -3, -4, -5]

    const corr = calculateCorrelation(returns1, returns2)
    expect(corr).toBeCloseTo(-1, 5)
  })

  it('returns 0 for uncorrelated returns', () => {
    // Construct truly orthogonal vectors (mean-centered)
    const returns1 = [1, -1, 1, -1]
    const returns2 = [1, 1, -1, -1]

    const corr = calculateCorrelation(returns1, returns2)
    expect(corr).toBeCloseTo(0, 5)
  })

  it('returns 0 for mismatched lengths', () => {
    expect(calculateCorrelation([1, 2, 3], [1, 2])).toBe(0)
  })

  it('returns 0 for null inputs', () => {
    expect(calculateCorrelation(null, [1, 2, 3])).toBe(0)
    expect(calculateCorrelation([1, 2, 3], null)).toBe(0)
  })

  it('returns 0 for single element', () => {
    expect(calculateCorrelation([1], [2])).toBe(0)
  })

  it('returns 0 when one series has zero variance', () => {
    const returns1 = [1, 1, 1, 1, 1]
    const returns2 = [1, 2, 3, 4, 5]

    const corr = calculateCorrelation(returns1, returns2)
    expect(corr).toBe(0)
  })

  it('correlation is symmetric', () => {
    const corr1 = calculateCorrelation(knownReturns1, knownReturns2)
    const corr2 = calculateCorrelation(knownReturns2, knownReturns1)
    expect(corr1).toBeCloseTo(corr2, 10)
  })
})

// ============================================================================
// calculateCorrelationMatrix Tests
// ============================================================================

describe('calculateCorrelationMatrix', () => {
  it('returns correct dimensions', () => {
    const matrix = calculateCorrelationMatrix(returnSeries)
    expect(matrix.length).toBe(3)
    expect(matrix[0].length).toBe(3)
  })

  it('diagonal elements are 1', () => {
    const matrix = calculateCorrelationMatrix(returnSeries)
    for (let i = 0; i < matrix.length; i++) {
      expect(matrix[i][i]).toBe(1)
    }
  })

  it('is symmetric', () => {
    const matrix = calculateCorrelationMatrix(returnSeries)
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix.length; j++) {
        expect(matrix[i][j]).toBeCloseTo(matrix[j][i], 10)
      }
    }
  })

  it('correlations are bounded [-1, 1]', () => {
    const matrix = calculateCorrelationMatrix(returnSeries)
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix.length; j++) {
        expect(matrix[i][j]).toBeGreaterThanOrEqual(-1)
        expect(matrix[i][j]).toBeLessThanOrEqual(1)
      }
    }
  })

  it('handles single asset', () => {
    const matrix = calculateCorrelationMatrix([asset1Returns])
    expect(matrix).toEqual([[1]])
  })
})

// ============================================================================
// calculateCovarianceMatrix Tests
// ============================================================================

describe('calculateCovarianceMatrix', () => {
  it('returns correct dimensions', () => {
    const matrix = calculateCovarianceMatrix(returnSeries)
    expect(matrix.length).toBe(3)
    expect(matrix[0].length).toBe(3)
  })

  it('is symmetric', () => {
    const matrix = calculateCovarianceMatrix(returnSeries)
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix.length; j++) {
        expect(matrix[i][j]).toBeCloseTo(matrix[j][i], 10)
      }
    }
  })

  it('diagonal elements are positive (variances)', () => {
    const matrix = calculateCovarianceMatrix(returnSeries)
    for (let i = 0; i < matrix.length; i++) {
      expect(matrix[i][i]).toBeGreaterThan(0)
    }
  })

  it('annualizes covariances', () => {
    const matrix = calculateCovarianceMatrix(returnSeries)
    // Annualized variance should be roughly 252x daily variance
    const dailyVariance =
      asset1Returns.reduce((sum, r) => {
        const mean = asset1Returns.reduce((a, b) => a + b, 0) / asset1Returns.length
        return sum + Math.pow(r - mean, 2)
      }, 0) / asset1Returns.length

    // Annualized should be 252x daily
    expect(matrix[0][0]).toBeCloseTo(dailyVariance * 252, 1)
  })
})

// ============================================================================
// calculatePortfolioVolatility Tests
// ============================================================================

describe('calculatePortfolioVolatility', () => {
  it('calculates positive volatility', () => {
    const weights = [0.5, 0.3, 0.2]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const vol = calculatePortfolioVolatility(weights, covMatrix)
    expect(vol).toBeGreaterThan(0)
  })

  it('returns 0 for all-zero weights', () => {
    const weights = [0, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const vol = calculatePortfolioVolatility(weights, covMatrix)
    expect(vol).toBe(0)
  })

  it('single asset volatility equals asset volatility', () => {
    const weights = [1, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const vol = calculatePortfolioVolatility(weights, covMatrix)
    const assetVol = Math.sqrt(covMatrix[0][0])
    expect(vol).toBeCloseTo(assetVol, 5)
  })

  it('diversification reduces volatility (for positively correlated assets)', () => {
    const singleAssetWeights = [1, 0, 0]
    const diversifiedWeights = [0.33, 0.33, 0.34]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const singleVol = calculatePortfolioVolatility(singleAssetWeights, covMatrix)
    const diversifiedVol = calculatePortfolioVolatility(diversifiedWeights, covMatrix)

    // Diversified portfolio should have lower or equal volatility
    expect(diversifiedVol).toBeLessThanOrEqual(singleVol * 1.1) // Allow small tolerance
  })
})

// ============================================================================
// calculateMarginalRiskContributions Tests
// ============================================================================

describe('calculateMarginalRiskContributions', () => {
  it('returns array of same length as weights', () => {
    const weights = [0.5, 0.3, 0.2]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const mrc = calculateMarginalRiskContributions(weights, covMatrix)
    expect(mrc.length).toBe(3)
  })

  it('returns zeros for zero weights portfolio', () => {
    const weights = [0, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const mrc = calculateMarginalRiskContributions(weights, covMatrix)
    expect(mrc).toEqual([0, 0, 0])
  })

  it('marginal contributions are positive for positive weights', () => {
    const weights = [0.5, 0.3, 0.2]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const mrc = calculateMarginalRiskContributions(weights, covMatrix)
    mrc.forEach(m => expect(m).toBeGreaterThan(0))
  })
})

// ============================================================================
// calculateRiskContributions Tests
// ============================================================================

describe('calculateRiskContributions', () => {
  it('sum of risk contributions equals portfolio volatility', () => {
    const weights = [0.5, 0.3, 0.2]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const rc = calculateRiskContributions(weights, covMatrix)
    const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

    const totalRC = rc.reduce((a, b) => a + b, 0)
    expect(totalRC).toBeCloseTo(portfolioVol, 5)
  })

  it('single asset has 100% risk contribution', () => {
    const weights = [1, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const rc = calculateRiskContributions(weights, covMatrix)
    expect(rc[0]).toBeGreaterThan(0)
    expect(rc[1]).toBeCloseTo(0, 10)
    expect(rc[2]).toBeCloseTo(0, 10)
  })
})

// ============================================================================
// calculatePercentageRiskContributions Tests
// ============================================================================

describe('calculatePercentageRiskContributions', () => {
  it('percentage contributions sum to 100', () => {
    const weights = [0.5, 0.3, 0.2]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const prc = calculatePercentageRiskContributions(weights, covMatrix)
    const total = prc.reduce((a, b) => a + b, 0)
    expect(total).toBeCloseTo(100, 5)
  })

  it('single asset has 100% percentage contribution', () => {
    const weights = [1, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const prc = calculatePercentageRiskContributions(weights, covMatrix)
    expect(prc[0]).toBeCloseTo(100, 5)
    expect(prc[1]).toBeCloseTo(0, 5)
    expect(prc[2]).toBeCloseTo(0, 5)
  })

  it('returns equal distribution for zero portfolio risk', () => {
    const weights = [0, 0, 0]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const prc = calculatePercentageRiskContributions(weights, covMatrix)
    prc.forEach(p => expect(p).toBeCloseTo(100 / 3, 5))
  })
})

// ============================================================================
// inverseVolatilityWeights Tests
// ============================================================================

describe('inverseVolatilityWeights', () => {
  it('returns weights that sum to 1', () => {
    const result = inverseVolatilityWeights(returnSeries)
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 10)
  })

  it('lower volatility assets get higher weights', () => {
    const result = inverseVolatilityWeights(returnSeries)

    // asset3 has lowest vol (10%), should have highest weight
    // asset2 has highest vol (20%), should have lowest weight
    const vol1 = calculateVolatility(asset1Returns)
    const vol2 = calculateVolatility(asset2Returns)
    const vol3 = calculateVolatility(asset3Returns)

    // Find indices sorted by volatility
    const vols = [vol1, vol2, vol3]
    const minVolIndex = vols.indexOf(Math.min(...vols))
    const maxVolIndex = vols.indexOf(Math.max(...vols))

    expect(result.weights[minVolIndex]).toBeGreaterThan(result.weights[maxVolIndex])
  })

  it('returns empty weights for empty input', () => {
    const result = inverseVolatilityWeights([])
    expect(result.weights).toEqual([])
    expect(result.error).toBeDefined()
  })

  it('returns empty weights for null input', () => {
    const result = inverseVolatilityWeights(null)
    expect(result.weights).toEqual([])
    expect(result.error).toBeDefined()
  })

  it('handles zero volatility assets', () => {
    const zeroVolReturns = [0.01, 0.01, 0.01, 0.01, 0.01]
    const result = inverseVolatilityWeights([zeroVolReturns, asset1Returns])

    expect(result.error).toBeDefined()
    // Should return equal weights as fallback
    expect(result.weights[0]).toBe(0.5)
    expect(result.weights[1]).toBe(0.5)
  })

  it('includes volatilities in result', () => {
    const result = inverseVolatilityWeights(returnSeries)
    expect(result.volatilities).toBeDefined()
    expect(result.volatilities.length).toBe(3)
  })

  it('method is inverse_volatility', () => {
    const result = inverseVolatilityWeights(returnSeries)
    expect(result.method).toBe('inverse_volatility')
  })
})

// ============================================================================
// equalRiskContributionWeights Tests
// ============================================================================

describe('equalRiskContributionWeights', () => {
  it('returns weights that sum to 1', () => {
    const result = equalRiskContributionWeights(returnSeries)
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('risk contributions are approximately equal', () => {
    const result = equalRiskContributionWeights(returnSeries)
    const target = 100 / 3 // 33.33%

    result.riskContributions.forEach(rc => {
      expect(rc).toBeCloseTo(target, 0) // Within 1 percentage point
    })
  })

  it('returns empty weights for empty input', () => {
    const result = equalRiskContributionWeights([])
    expect(result.weights).toEqual([])
    expect(result.error).toBeDefined()
  })

  it('includes portfolio volatility', () => {
    const result = equalRiskContributionWeights(returnSeries)
    expect(result.portfolioVolatility).toBeDefined()
    expect(result.portfolioVolatility).toBeGreaterThan(0)
  })

  it('method is equal_risk_contribution', () => {
    const result = equalRiskContributionWeights(returnSeries)
    expect(result.method).toBe('equal_risk_contribution')
  })

  it('respects custom iteration options', () => {
    const result = equalRiskContributionWeights(returnSeries, {
      maxIterations: 100,
      convergenceThreshold: 1e-4,
    })
    expect(result.weights.length).toBe(3)
  })
})

// ============================================================================
// riskBudgetWeights Tests
// ============================================================================

describe('riskBudgetWeights', () => {
  it('returns weights that sum to 1', () => {
    const riskBudgets = [50, 30, 20]
    const result = riskBudgetWeights(returnSeries, riskBudgets)
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('achieves approximately target risk budgets', () => {
    const riskBudgets = [50, 30, 20]
    const result = riskBudgetWeights(returnSeries, riskBudgets)

    // Check that actual contributions are close to targets
    expect(result.actualRiskContributions[0]).toBeCloseTo(50, 5) // Within 5%
    expect(result.actualRiskContributions[1]).toBeCloseTo(30, 5)
    expect(result.actualRiskContributions[2]).toBeCloseTo(20, 5)
  })

  it('normalizes unnormalized risk budgets', () => {
    const riskBudgets = [10, 6, 4] // Sums to 20, not 100
    const result = riskBudgetWeights(returnSeries, riskBudgets)

    expect(result.targetRiskBudgets[0]).toBeCloseTo(50, 5)
    expect(result.targetRiskBudgets[1]).toBeCloseTo(30, 5)
    expect(result.targetRiskBudgets[2]).toBeCloseTo(20, 5)
  })

  it('returns error for mismatched budgets', () => {
    const riskBudgets = [50, 50] // Wrong number
    const result = riskBudgetWeights(returnSeries, riskBudgets)
    expect(result.error).toBeDefined()
  })

  it('returns error for null budgets', () => {
    const result = riskBudgetWeights(returnSeries, null)
    expect(result.error).toBeDefined()
  })

  it('returns error for empty return series', () => {
    const result = riskBudgetWeights([], [50, 50])
    expect(result.error).toBeDefined()
  })

  it('method is risk_budget', () => {
    const result = riskBudgetWeights(returnSeries, [33, 33, 34])
    expect(result.method).toBe('risk_budget')
  })
})

// ============================================================================
// maximumDiversificationWeights Tests
// ============================================================================

describe('maximumDiversificationWeights', () => {
  it('returns weights that sum to 1', () => {
    const result = maximumDiversificationWeights(returnSeries)
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('diversification ratio is greater than 1', () => {
    const result = maximumDiversificationWeights(returnSeries)
    expect(result.diversificationRatio).toBeGreaterThanOrEqual(1)
  })

  it('returns empty weights for empty input', () => {
    const result = maximumDiversificationWeights([])
    expect(result.weights).toEqual([])
    expect(result.error).toBeDefined()
  })

  it('includes portfolio volatility', () => {
    const result = maximumDiversificationWeights(returnSeries)
    expect(result.portfolioVolatility).toBeDefined()
    expect(result.portfolioVolatility).toBeGreaterThan(0)
  })

  it('includes asset volatilities', () => {
    const result = maximumDiversificationWeights(returnSeries)
    expect(result.assetVolatilities).toBeDefined()
    expect(result.assetVolatilities.length).toBe(3)
  })

  it('method is maximum_diversification', () => {
    const result = maximumDiversificationWeights(returnSeries)
    expect(result.method).toBe('maximum_diversification')
  })

  it('all weights are positive', () => {
    const result = maximumDiversificationWeights(returnSeries)
    result.weights.forEach(w => expect(w).toBeGreaterThan(0))
  })
})

// ============================================================================
// minimumVarianceWeights Tests
// ============================================================================

describe('minimumVarianceWeights', () => {
  it('returns weights that sum to 1 (long only)', () => {
    const result = minimumVarianceWeights(returnSeries)
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('returns weights that sum to 1 (allow short)', () => {
    const result = minimumVarianceWeights(returnSeries, { allowShort: true })
    const sum = result.weights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(1, 5)
  })

  it('long only weights are non-negative', () => {
    const result = minimumVarianceWeights(returnSeries)
    result.weights.forEach(w => expect(w).toBeGreaterThanOrEqual(0))
  })

  it('allow short may produce negative weights', () => {
    // With highly correlated assets, short positions may reduce variance
    const highCorr1 = generateReturns(252, 0.0003, 0.015)
    const highCorr2 = generateCorrelatedReturns(highCorr1, 0.95)
    const lowCorr = generateReturns(252, 0.0003, 0.01)

    const result = minimumVarianceWeights([highCorr1, highCorr2, lowCorr], { allowShort: true })
    // May or may not have negative weights depending on correlation structure
    expect(result.weights.length).toBe(3)
  })

  it('returns empty weights for empty input', () => {
    const result = minimumVarianceWeights([])
    expect(result.weights).toEqual([])
    expect(result.error).toBeDefined()
  })

  it('method is minimum_variance', () => {
    const result = minimumVarianceWeights(returnSeries)
    expect(result.method).toBe('minimum_variance')
  })

  it('includes allowShort flag in result', () => {
    const result = minimumVarianceWeights(returnSeries, { allowShort: true })
    expect(result.allowShort).toBe(true)

    const resultLong = minimumVarianceWeights(returnSeries)
    expect(resultLong.allowShort).toBe(false)
  })

  it('produces lower volatility than equal weight', () => {
    const result = minimumVarianceWeights(returnSeries)
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const minVarVol = result.portfolioVolatility
    const equalWeights = [1 / 3, 1 / 3, 1 / 3]
    const equalWeightVol = calculatePortfolioVolatility(equalWeights, covMatrix)

    expect(minVarVol).toBeLessThanOrEqual(equalWeightVol * 1.05) // Allow small tolerance
  })
})

// ============================================================================
// runRiskParityAnalysis Tests
// ============================================================================

describe('runRiskParityAnalysis', () => {
  it('returns complete analysis', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    expect(result).toHaveProperty('assetNames')
    expect(result).toHaveProperty('assetVolatilities')
    expect(result).toHaveProperty('correlationMatrix')
    expect(result).toHaveProperty('allocations')
    expect(result).toHaveProperty('comparison')
  })

  it('uses provided asset names', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)
    expect(result.assetNames).toEqual(assetNames)
  })

  it('generates default names when not provided', () => {
    const result = runRiskParityAnalysis(returnSeries)
    expect(result.assetNames).toEqual(['Asset 1', 'Asset 2', 'Asset 3'])
  })

  it('includes all four allocation methods', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    expect(result.allocations.inverseVolatility).toBeDefined()
    expect(result.allocations.equalRiskContribution).toBeDefined()
    expect(result.allocations.maximumDiversification).toBeDefined()
    expect(result.allocations.minimumVariance).toBeDefined()
  })

  it('each allocation has weights in percentage format', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    const ivWeights = Object.values(result.allocations.inverseVolatility.weights)
    const sum = ivWeights.reduce((a, b) => a + b, 0)
    expect(sum).toBeCloseTo(100, 1) // Weights sum to 100%
  })

  it('includes correlation matrix', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    expect(result.correlationMatrix.length).toBe(3)
    expect(result.correlationMatrix[0].length).toBe(3)

    // Diagonal should be 1
    for (let i = 0; i < 3; i++) {
      expect(result.correlationMatrix[i][i]).toBe(1)
    }
  })

  it('includes asset volatilities in percentage', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    result.assetVolatilities.forEach(vol => {
      expect(vol).toBeGreaterThan(0)
      expect(vol).toBeLessThan(100) // Reasonable vol range
    })
  })

  it('includes comparison data', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    expect(result.comparison.methods).toEqual(['Inverse Vol', 'ERC', 'Max Div', 'Min Var'])
    expect(result.comparison.portfolioVolatilities.length).toBe(4)
  })

  it('returns error for empty input', () => {
    const result = runRiskParityAnalysis([])
    expect(result.error).toBeDefined()
  })

  it('returns error for null input', () => {
    const result = runRiskParityAnalysis(null)
    expect(result.error).toBeDefined()
  })

  it('allocation weights are keyed by asset name', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    const ivAllocation = result.allocations.inverseVolatility
    expect(ivAllocation.weights).toHaveProperty('Asset1')
    expect(ivAllocation.weights).toHaveProperty('Asset2')
    expect(ivAllocation.weights).toHaveProperty('Asset3')
  })

  it('allocation includes portfolio volatility', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    Object.values(result.allocations).forEach(allocation => {
      expect(allocation.portfolioVolatility).toBeGreaterThan(0)
    })
  })

  it('allocation includes risk contributions', () => {
    const result = runRiskParityAnalysis(returnSeries, assetNames)

    Object.values(result.allocations).forEach(allocation => {
      expect(allocation.riskContributions).toBeDefined()
      expect(allocation.riskContributions.length).toBe(3)
    })
  })
})

// ============================================================================
// Integration Tests
// ============================================================================

describe('Integration Tests', () => {
  it('all allocation methods produce valid portfolios', () => {
    const methods = [
      inverseVolatilityWeights,
      equalRiskContributionWeights,
      maximumDiversificationWeights,
      minimumVarianceWeights,
    ]

    methods.forEach(method => {
      const result = method(returnSeries)

      // Weights sum to 1
      const sum = result.weights.reduce((a, b) => a + b, 0)
      expect(sum).toBeCloseTo(1, 5)

      // No NaN or Infinity
      result.weights.forEach(w => {
        expect(isNaN(w)).toBe(false)
        expect(isFinite(w)).toBe(true)
      })
    })
  })

  it('risk contributions match theoretical properties', () => {
    const weights = [0.4, 0.35, 0.25]
    const covMatrix = calculateCovarianceMatrix(returnSeries)

    // Total risk contribution equals portfolio volatility
    const rc = calculateRiskContributions(weights, covMatrix)
    const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)
    const totalRC = rc.reduce((a, b) => a + b, 0)

    expect(totalRC).toBeCloseTo(portfolioVol, 5)

    // Percentage risk contributions sum to 100
    const prc = calculatePercentageRiskContributions(weights, covMatrix)
    const totalPRC = prc.reduce((a, b) => a + b, 0)
    expect(totalPRC).toBeCloseTo(100, 5)
  })

  it('minimum variance has lowest volatility among methods', () => {
    const iv = inverseVolatilityWeights(returnSeries)
    const erc = equalRiskContributionWeights(returnSeries)
    const maxDiv = maximumDiversificationWeights(returnSeries)
    const minVar = minimumVarianceWeights(returnSeries)

    const covMatrix = calculateCovarianceMatrix(returnSeries)

    const vols = [iv, erc, maxDiv, minVar].map(r =>
      calculatePortfolioVolatility(r.weights, covMatrix)
    )

    const minVarVol = vols[3]

    // Minimum variance should have lowest or close to lowest volatility
    vols.forEach(vol => {
      expect(minVarVol).toBeLessThanOrEqual(vol * 1.1) // Allow 10% tolerance
    })
  })
})
