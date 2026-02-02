/**
 * Factor Analysis Module Tests
 */

import { describe, it, expect } from 'vitest'
import {
  FACTORS,
  FACTOR_MODELS,
  runOLSRegression,
  runCAPMRegression,
  runMultiFactorRegression,
  calculateFactorAttribution,
  calculateFactorRiskContribution,
  runFactorAnalysis
} from './factorAnalysis'

// ============================================================================
// Test Fixtures
// ============================================================================

// Generate correlated return series
function generateReturns(n, mean = 0.0004, stdDev = 0.015) {
  const returns = []
  for (let i = 0; i < n; i++) {
    // Box-Muller transform for normal distribution
    const u1 = Math.random()
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    returns.push(mean + stdDev * z)
  }
  return returns
}

// Generate market returns
const marketReturns = generateReturns(252, 0.0003, 0.012)

// Generate strategy returns with market correlation
function generateStrategyReturns(marketReturns, beta = 1.2, alpha = 0.0001, noise = 0.008) {
  return marketReturns.map(mktRet => {
    const u1 = Math.random()
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    return alpha + beta * mktRet + noise * z
  })
}

const strategyReturns = generateStrategyReturns(marketReturns, 1.2, 0.0001, 0.008)

// Generate factor returns
const smbReturns = generateReturns(252, 0.0001, 0.008)
const hmlReturns = generateReturns(252, 0.00005, 0.007)
const momReturns = generateReturns(252, 0.0002, 0.01)

const factorReturns = {
  MKT: marketReturns,
  SMB: smbReturns,
  HML: hmlReturns,
  MOM: momReturns
}

// ============================================================================
// FACTORS Tests
// ============================================================================

describe('FACTORS', () => {
  it('exports standard factors', () => {
    expect(FACTORS.MKT).toBeDefined()
    expect(FACTORS.SMB).toBeDefined()
    expect(FACTORS.HML).toBeDefined()
    expect(FACTORS.RMW).toBeDefined()
    expect(FACTORS.CMA).toBeDefined()
    expect(FACTORS.MOM).toBeDefined()
  })

  it('factors have required properties', () => {
    Object.values(FACTORS).forEach(factor => {
      expect(factor).toHaveProperty('id')
      expect(factor).toHaveProperty('name')
      expect(factor).toHaveProperty('description')
      expect(factor).toHaveProperty('category')
    })
  })
})

// ============================================================================
// FACTOR_MODELS Tests
// ============================================================================

describe('FACTOR_MODELS', () => {
  it('exports standard factor models', () => {
    expect(FACTOR_MODELS.CAPM).toBeDefined()
    expect(FACTOR_MODELS.FF3).toBeDefined()
    expect(FACTOR_MODELS.FF5).toBeDefined()
    expect(FACTOR_MODELS.CARHART4).toBeDefined()
    expect(FACTOR_MODELS.FULL).toBeDefined()
  })

  it('CAPM has only market factor', () => {
    expect(FACTOR_MODELS.CAPM.factors).toEqual(['MKT'])
  })

  it('FF3 has market, size, and value factors', () => {
    expect(FACTOR_MODELS.FF3.factors).toContain('MKT')
    expect(FACTOR_MODELS.FF3.factors).toContain('SMB')
    expect(FACTOR_MODELS.FF3.factors).toContain('HML')
    expect(FACTOR_MODELS.FF3.factors).toHaveLength(3)
  })

  it('FF5 includes profitability and investment factors', () => {
    expect(FACTOR_MODELS.FF5.factors).toContain('RMW')
    expect(FACTOR_MODELS.FF5.factors).toContain('CMA')
  })
})

// ============================================================================
// runOLSRegression Tests
// ============================================================================

describe('runOLSRegression', () => {
  it('runs basic regression', () => {
    const y = [1, 2, 3, 4, 5]
    const X = [[1], [2], [3], [4], [5]]

    const result = runOLSRegression(y, X)

    expect(result).not.toBeNull()
    expect(result).toHaveProperty('alpha')
    expect(result).toHaveProperty('betas')
    expect(result).toHaveProperty('rSquared')
    expect(result.rSquared).toBeGreaterThan(0.9) // Perfect linear relationship
  })

  it('calculates R-squared correctly for perfect fit', () => {
    const y = [2, 4, 6, 8, 10] // y = 2x
    const X = [[1], [2], [3], [4], [5]]

    const result = runOLSRegression(y, X)

    expect(result.rSquared).toBeCloseTo(1, 2)
  })

  it('returns null for empty data', () => {
    expect(runOLSRegression([], [])).toBeNull()
    expect(runOLSRegression(null, null)).toBeNull()
  })

  it('returns null for mismatched dimensions', () => {
    const y = [1, 2, 3]
    const X = [[1], [2]] // Different length

    expect(() => runOLSRegression(y, X)).toThrow('Mismatched dimensions')
  })

  it('includes t-statistics and p-values', () => {
    const y = strategyReturns
    const X = marketReturns.map(r => [r])

    const result = runOLSRegression(y, X)

    expect(result.tStats).toHaveLength(2) // alpha + 1 beta
    expect(result.pValues).toHaveLength(2)
  })
})

// ============================================================================
// runCAPMRegression Tests
// ============================================================================

describe('runCAPMRegression', () => {
  it('calculates alpha and beta', () => {
    const result = runCAPMRegression(strategyReturns, marketReturns)

    expect(result).not.toBeNull()
    expect(result).toHaveProperty('alpha')
    expect(result).toHaveProperty('beta')
    expect(result).toHaveProperty('rSquared')
  })

  it('returns positive beta for market-correlated strategy', () => {
    const result = runCAPMRegression(strategyReturns, marketReturns)
    expect(result.beta).toBeGreaterThan(0)
  })

  it('returns beta close to 1 for index-like strategy', () => {
    // Strategy that closely tracks market
    const indexLike = marketReturns.map(r => r * 0.98 + 0.0001)
    const result = runCAPMRegression(indexLike, marketReturns)

    expect(result.beta).toBeCloseTo(0.98, 1)
  })

  it('includes significance tests', () => {
    const result = runCAPMRegression(strategyReturns, marketReturns)

    expect(result).toHaveProperty('alphaSignificant')
    expect(result).toHaveProperty('betaSignificant')
    expect(result).toHaveProperty('alphaTStat')
    expect(result).toHaveProperty('betaTStat')
  })

  it('returns null for mismatched lengths', () => {
    expect(runCAPMRegression([1, 2, 3], [1, 2])).toBeNull()
  })

  it('returns null for null inputs', () => {
    expect(runCAPMRegression(null, marketReturns)).toBeNull()
    expect(runCAPMRegression(strategyReturns, null)).toBeNull()
  })
})

// ============================================================================
// runMultiFactorRegression Tests
// ============================================================================

describe('runMultiFactorRegression', () => {
  it('runs multi-factor regression', () => {
    const result = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT', 'SMB', 'HML']
    )

    expect(result).not.toBeNull()
    expect(result).toHaveProperty('alpha')
    expect(result).toHaveProperty('alphaAnnualized')
    expect(result).toHaveProperty('factorExposures')
    expect(result.factorExposures).toHaveProperty('MKT')
    expect(result.factorExposures).toHaveProperty('SMB')
    expect(result.factorExposures).toHaveProperty('HML')
  })

  it('calculates annualized alpha', () => {
    const result = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT']
    )

    // Annualized alpha = daily alpha * 252 * 100 (%)
    expect(result.alphaAnnualized).toBe(result.alpha * 252 * 100)
  })

  it('factor exposures include significance info', () => {
    const result = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT', 'SMB']
    )

    expect(result.factorExposures.MKT).toHaveProperty('beta')
    expect(result.factorExposures.MKT).toHaveProperty('tStat')
    expect(result.factorExposures.MKT).toHaveProperty('pValue')
    expect(result.factorExposures.MKT).toHaveProperty('significant')
  })

  it('returns null for null inputs', () => {
    expect(runMultiFactorRegression(null, factorReturns, ['MKT'])).toBeNull()
    expect(runMultiFactorRegression(strategyReturns, null, ['MKT'])).toBeNull()
  })

  it('returns null for invalid factor length', () => {
    const badFactors = {
      MKT: [1, 2, 3] // Wrong length
    }
    expect(runMultiFactorRegression(strategyReturns, badFactors, ['MKT'])).toBeNull()
  })

  it('uses provided factor order', () => {
    const result = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['HML', 'MKT', 'SMB']
    )

    expect(result.factors).toEqual(['HML', 'MKT', 'SMB'])
  })
})

// ============================================================================
// calculateFactorAttribution Tests
// ============================================================================

describe('calculateFactorAttribution', () => {
  it('decomposes returns by factor', () => {
    const regression = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT', 'SMB', 'HML']
    )

    const attribution = calculateFactorAttribution(regression, factorReturns)

    expect(attribution).not.toBeNull()
    expect(attribution.factors).toHaveProperty('MKT')
    expect(attribution.factors.MKT).toHaveProperty('beta')
    expect(attribution.factors.MKT).toHaveProperty('avgReturn')
    expect(attribution.factors.MKT).toHaveProperty('contribution')
    expect(attribution.factors.MKT).toHaveProperty('contributionAnnualized')
  })

  it('includes alpha contribution', () => {
    const regression = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT']
    )

    const attribution = calculateFactorAttribution(regression, factorReturns)

    expect(attribution).toHaveProperty('alphaContribution')
    expect(attribution).toHaveProperty('alphaContributionAnnualized')
  })

  it('returns null for null inputs', () => {
    expect(calculateFactorAttribution(null, factorReturns)).toBeNull()
    expect(calculateFactorAttribution({}, null)).toBeNull()
  })
})

// ============================================================================
// calculateFactorRiskContribution Tests
// ============================================================================

describe('calculateFactorRiskContribution', () => {
  it('calculates risk contribution by factor', () => {
    const regression = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT', 'SMB']
    )

    const riskContrib = calculateFactorRiskContribution(regression, factorReturns)

    expect(riskContrib).not.toBeNull()
    expect(riskContrib.factorRisk).toHaveProperty('MKT')
    expect(riskContrib.factorRisk.MKT).toHaveProperty('beta')
    expect(riskContrib.factorRisk.MKT).toHaveProperty('factorVariance')
    expect(riskContrib.factorRisk.MKT).toHaveProperty('percentageOfSystematicRisk')
  })

  it('includes total systematic risk', () => {
    const regression = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT']
    )

    const riskContrib = calculateFactorRiskContribution(regression, factorReturns)

    expect(riskContrib).toHaveProperty('totalSystematicVariance')
    expect(riskContrib).toHaveProperty('totalSystematicVolatility')
    expect(riskContrib).toHaveProperty('idiosyncraticRiskPercent')
  })

  it('percentage contributions sum close to 100', () => {
    const regression = runMultiFactorRegression(
      strategyReturns,
      factorReturns,
      ['MKT', 'SMB', 'HML']
    )

    const riskContrib = calculateFactorRiskContribution(regression, factorReturns)

    const totalPct = Object.values(riskContrib.factorRisk)
      .reduce((sum, f) => sum + f.percentageOfSystematicRisk, 0)

    expect(totalPct).toBeCloseTo(100, 0)
  })

  it('returns null for null inputs', () => {
    expect(calculateFactorRiskContribution(null, factorReturns)).toBeNull()
    expect(calculateFactorRiskContribution({}, null)).toBeNull()
  })
})

// ============================================================================
// runFactorAnalysis Tests
// ============================================================================

describe('runFactorAnalysis', () => {
  it('runs complete factor analysis with FF3 model', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).not.toHaveProperty('error')
    expect(result.model).toBe('FF3')
    expect(result.modelName).toBe('Fama-French 3 Factor')
    expect(result.factors).toContain('MKT')
    expect(result.factors).toContain('SMB')
    expect(result.factors).toContain('HML')
  })

  it('includes alpha analysis', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'CAPM')

    expect(result).toHaveProperty('alpha')
    expect(result).toHaveProperty('alphaAnnualized')
    expect(result).toHaveProperty('alphaTStat')
    expect(result).toHaveProperty('alphaPValue')
    expect(result).toHaveProperty('alphaSignificant')
  })

  it('includes model fit statistics', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).toHaveProperty('rSquared')
    expect(result).toHaveProperty('adjRSquared')
    expect(result.rSquared).toBeGreaterThanOrEqual(0)
    expect(result.rSquared).toBeLessThanOrEqual(1)
  })

  it('includes factor exposures', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).toHaveProperty('factorExposures')
    Object.values(result.factorExposures).forEach(exposure => {
      expect(exposure).toHaveProperty('beta')
      expect(exposure).toHaveProperty('significant')
    })
  })

  it('includes attribution', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).toHaveProperty('attribution')
    expect(result.attribution).toHaveProperty('alphaContribution')
    expect(result.attribution).toHaveProperty('totalFactorContribution')
  })

  it('includes risk contribution', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).toHaveProperty('riskContribution')
    expect(result.riskContribution).toHaveProperty('factorRisk')
    expect(result.riskContribution).toHaveProperty('idiosyncraticRiskPercent')
  })

  it('includes interpretation', () => {
    const result = runFactorAnalysis(strategyReturns, factorReturns, 'FF3')

    expect(result).toHaveProperty('interpretation')
    expect(result.interpretation).toHaveProperty('insights')
    expect(result.interpretation).toHaveProperty('summary')
    expect(result.interpretation.insights.length).toBeGreaterThan(0)
  })

  it('throws error for unknown model', () => {
    expect(() => runFactorAnalysis(strategyReturns, factorReturns, 'UNKNOWN'))
      .toThrow('Unknown factor model')
  })

  it('returns error when no factor data available', () => {
    const result = runFactorAnalysis(strategyReturns, {}, 'FF3')

    expect(result).toHaveProperty('error')
    expect(result.error).toBe('No factor data available')
  })

  it('uses available factors when some are missing', () => {
    const partialFactors = { MKT: marketReturns } // Only market factor
    const result = runFactorAnalysis(strategyReturns, partialFactors, 'FF3')

    expect(result.factors).toEqual(['MKT'])
  })
})
