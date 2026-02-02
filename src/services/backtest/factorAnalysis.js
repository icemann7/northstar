/**
 * Factor Analysis Module
 *
 * Implements factor-based performance attribution using Fama-French style factors.
 * Decomposes portfolio returns into systematic factor exposures and idiosyncratic alpha.
 *
 * Features:
 * - Single and multi-factor regression
 * - Fama-French 5 factor model (MKT, SMB, HML, RMW, CMA)
 * - Momentum and quality factors
 * - Alpha/beta calculation
 * - R-squared and factor significance
 * - Risk attribution by factor
 */

// ============================================================================
// Factor Definitions
// ============================================================================

/**
 * Standard factor definitions
 */
export const FACTORS = {
  MKT: {
    id: 'MKT',
    name: 'Market',
    description: 'Excess market return over risk-free rate',
    category: 'market',
  },
  SMB: {
    id: 'SMB',
    name: 'Size (Small Minus Big)',
    description: 'Return of small-cap minus large-cap stocks',
    category: 'size',
  },
  HML: {
    id: 'HML',
    name: 'Value (High Minus Low)',
    description: 'Return of high book-to-market minus low book-to-market stocks',
    category: 'value',
  },
  RMW: {
    id: 'RMW',
    name: 'Profitability (Robust Minus Weak)',
    description: 'Return of high profitability minus low profitability stocks',
    category: 'quality',
  },
  CMA: {
    id: 'CMA',
    name: 'Investment (Conservative Minus Aggressive)',
    description: 'Return of low investment minus high investment stocks',
    category: 'quality',
  },
  MOM: {
    id: 'MOM',
    name: 'Momentum',
    description: 'Return of past winners minus past losers',
    category: 'momentum',
  },
  QUAL: {
    id: 'QUAL',
    name: 'Quality',
    description: 'Composite quality factor based on profitability and stability',
    category: 'quality',
  },
  VOL: {
    id: 'VOL',
    name: 'Low Volatility',
    description: 'Return of low volatility minus high volatility stocks',
    category: 'volatility',
  },
}

/**
 * Factor model presets
 */
export const FACTOR_MODELS = {
  CAPM: {
    id: 'CAPM',
    name: 'Capital Asset Pricing Model',
    factors: ['MKT'],
    description: 'Single-factor model using market excess return',
  },
  FF3: {
    id: 'FF3',
    name: 'Fama-French 3 Factor',
    factors: ['MKT', 'SMB', 'HML'],
    description: 'Market, size, and value factors',
  },
  FF5: {
    id: 'FF5',
    name: 'Fama-French 5 Factor',
    factors: ['MKT', 'SMB', 'HML', 'RMW', 'CMA'],
    description: 'Market, size, value, profitability, and investment factors',
  },
  CARHART4: {
    id: 'CARHART4',
    name: 'Carhart 4 Factor',
    factors: ['MKT', 'SMB', 'HML', 'MOM'],
    description: 'Fama-French 3 plus momentum factor',
  },
  FULL: {
    id: 'FULL',
    name: 'Full Factor Model',
    factors: ['MKT', 'SMB', 'HML', 'RMW', 'CMA', 'MOM'],
    description: 'Comprehensive 6-factor model',
  },
}

// ============================================================================
// Regression Functions
// ============================================================================

/**
 * Perform ordinary least squares (OLS) regression
 * y = alpha + beta1*x1 + beta2*x2 + ... + epsilon
 *
 * @param {number[]} y - Dependent variable (strategy excess returns)
 * @param {number[][]} X - Independent variables matrix (factor returns)
 * @returns {Object} Regression results
 */
export function runOLSRegression(y, X) {
  if (!y || !X || y.length === 0 || X.length === 0) {
    return null
  }

  const n = y.length
  const k = X[0].length // Number of factors

  // Validate dimensions
  if (X.length !== n) {
    throw new Error('Mismatched dimensions: X rows must equal y length')
  }

  // Add intercept column (alpha)
  const XWithIntercept = X.map(row => [1, ...row])
  const kWithIntercept = k + 1

  // Calculate (X'X)^-1 X'y using normal equations
  // This is a simplified implementation for small matrices
  const XtX = matrixMultiply(transpose(XWithIntercept), XWithIntercept)
  const XtXInv = matrixInverse(XtX)

  if (!XtXInv) {
    return null // Matrix is singular
  }

  const XtY = matrixVectorMultiply(transpose(XWithIntercept), y)
  const coefficients = matrixVectorMultiply(XtXInv, XtY)

  // Extract alpha and betas
  const alpha = coefficients[0]
  const betas = coefficients.slice(1)

  // Calculate fitted values and residuals
  const fitted = XWithIntercept.map(row =>
    row.reduce((sum, val, i) => sum + val * coefficients[i], 0)
  )
  const residuals = y.map((val, i) => val - fitted[i])

  // Calculate R-squared
  const yMean = y.reduce((a, b) => a + b, 0) / n
  const totalSS = y.reduce((sum, val) => sum + Math.pow(val - yMean, 2), 0)
  const residualSS = residuals.reduce((sum, val) => sum + Math.pow(val, 2), 0)
  const rSquared = 1 - residualSS / totalSS

  // Adjusted R-squared
  const adjRSquared = 1 - ((1 - rSquared) * (n - 1)) / (n - kWithIntercept)

  // Calculate standard errors and t-statistics
  const mse = residualSS / (n - kWithIntercept)
  const standardErrors = XtXInv.map((row, i) => Math.sqrt(Math.max(0, row[i] * mse)))
  const tStats = coefficients.map((coef, i) =>
    standardErrors[i] !== 0 ? coef / standardErrors[i] : 0
  )

  // Calculate p-values (approximate using normal distribution for large n)
  const pValues = tStats.map(t => 2 * (1 - normalCDF(Math.abs(t))))

  return {
    alpha: Number(alpha.toFixed(6)),
    betas: betas.map(b => Number(b.toFixed(4))),
    rSquared: Number(rSquared.toFixed(4)),
    adjRSquared: Number(adjRSquared.toFixed(4)),
    residuals,
    fitted,
    standardErrors: standardErrors.map(se => Number(se.toFixed(6))),
    tStats: tStats.map(t => Number(t.toFixed(2))),
    pValues: pValues.map(p => Number(p.toFixed(4))),
    n,
    k,
  }
}

/**
 * Run single-factor regression (CAPM)
 *
 * @param {number[]} strategyReturns - Strategy excess returns
 * @param {number[]} marketReturns - Market excess returns
 * @returns {Object} CAPM regression results
 */
export function runCAPMRegression(strategyReturns, marketReturns) {
  if (!strategyReturns || !marketReturns) return null
  if (strategyReturns.length !== marketReturns.length) return null

  const X = marketReturns.map(r => [r])
  const result = runOLSRegression(strategyReturns, X)

  if (!result) return null

  return {
    alpha: result.alpha,
    beta: result.betas[0],
    rSquared: result.rSquared,
    adjRSquared: result.adjRSquared,
    alphaSignificant: result.pValues[0] < 0.05,
    betaSignificant: result.pValues[1] < 0.05,
    alphaTStat: result.tStats[0],
    betaTStat: result.tStats[1],
    alphaPValue: result.pValues[0],
    betaPValue: result.pValues[1],
  }
}

/**
 * Run multi-factor regression
 *
 * @param {number[]} strategyReturns - Strategy excess returns
 * @param {Object} factorReturns - Object with factor names as keys and return arrays as values
 * @param {string[]} factorOrder - Order of factors for output
 * @returns {Object} Multi-factor regression results
 */
export function runMultiFactorRegression(strategyReturns, factorReturns, factorOrder) {
  if (!strategyReturns || !factorReturns) return null

  // Build factor matrix in specified order
  const factors = factorOrder || Object.keys(factorReturns)
  const n = strategyReturns.length

  // Validate all factor arrays have same length
  for (const factor of factors) {
    if (!factorReturns[factor] || factorReturns[factor].length !== n) {
      console.warn(`Factor ${factor} has invalid length`)
      return null
    }
  }

  // Create X matrix
  const X = []
  for (let i = 0; i < n; i++) {
    X.push(factors.map(f => factorReturns[f][i]))
  }

  const result = runOLSRegression(strategyReturns, X)

  if (!result) return null

  // Build factor exposures object
  const factorExposures = {}
  factors.forEach((factor, i) => {
    factorExposures[factor] = {
      beta: result.betas[i],
      tStat: result.tStats[i + 1], // +1 to skip alpha
      pValue: result.pValues[i + 1],
      significant: result.pValues[i + 1] < 0.05,
    }
  })

  return {
    alpha: result.alpha,
    alphaAnnualized: result.alpha * 252 * 100, // Annualize and convert to %
    alphaTStat: result.tStats[0],
    alphaPValue: result.pValues[0],
    alphaSignificant: result.pValues[0] < 0.05,
    rSquared: result.rSquared,
    adjRSquared: result.adjRSquared,
    factorExposures,
    factors,
    n: result.n,
  }
}

// ============================================================================
// Factor Analysis Functions
// ============================================================================

/**
 * Calculate factor attribution (decompose returns by factor)
 *
 * @param {Object} regressionResult - Multi-factor regression result
 * @param {Object} factorReturns - Factor return data
 * @returns {Object} Factor attribution breakdown
 */
export function calculateFactorAttribution(regressionResult, factorReturns) {
  if (!regressionResult || !factorReturns) return null

  const { alpha, factorExposures, factors } = regressionResult
  const attribution = {}
  let totalFactorContribution = 0

  for (const factor of factors) {
    const exposure = factorExposures[factor]
    const returns = factorReturns[factor]

    if (!returns || returns.length === 0) continue

    // Average factor return
    const avgFactorReturn = returns.reduce((a, b) => a + b, 0) / returns.length

    // Factor contribution = beta * average factor return
    const contribution = exposure.beta * avgFactorReturn
    totalFactorContribution += contribution

    attribution[factor] = {
      beta: exposure.beta,
      avgReturn: Number((avgFactorReturn * 100).toFixed(3)), // As percentage
      contribution: Number((contribution * 100).toFixed(3)), // As percentage
      contributionAnnualized: Number((contribution * 252 * 100).toFixed(2)),
    }
  }

  // Alpha contribution (unexplained return)
  const alphaContribution = alpha

  return {
    factors: attribution,
    alphaContribution: Number((alphaContribution * 100).toFixed(3)),
    alphaContributionAnnualized: Number((alphaContribution * 252 * 100).toFixed(2)),
    totalFactorContribution: Number((totalFactorContribution * 100).toFixed(3)),
    totalFactorContributionAnnualized: Number((totalFactorContribution * 252 * 100).toFixed(2)),
  }
}

/**
 * Calculate factor risk contribution
 *
 * @param {Object} regressionResult - Regression results with betas
 * @param {Object} factorReturns - Factor return data for covariance calculation
 * @returns {Object} Risk attribution by factor
 */
export function calculateFactorRiskContribution(regressionResult, factorReturns) {
  if (!regressionResult || !factorReturns) return null

  const { factorExposures, factors } = regressionResult
  const riskContributions = {}

  // Calculate factor variances
  const factorVariances = {}
  for (const factor of factors) {
    const returns = factorReturns[factor]
    if (!returns || returns.length < 2) continue

    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length
    factorVariances[factor] = variance
  }

  // Calculate total systematic variance (simplified - ignores covariances)
  let totalSystematicVariance = 0
  for (const factor of factors) {
    const beta = factorExposures[factor]?.beta || 0
    const variance = factorVariances[factor] || 0
    const contribution = Math.pow(beta, 2) * variance
    totalSystematicVariance += contribution

    riskContributions[factor] = {
      beta: beta,
      factorVariance: Number((variance * 10000).toFixed(4)), // Annualized basis points
      varianceContribution: Number((contribution * 10000).toFixed(4)),
      volatilityContribution: Number((Math.sqrt(contribution) * 100 * Math.sqrt(252)).toFixed(2)), // Annualized %
    }
  }

  // Calculate percentage contributions
  for (const factor of factors) {
    if (totalSystematicVariance > 0) {
      const beta = factorExposures[factor]?.beta || 0
      const variance = factorVariances[factor] || 0
      const pctContribution = ((Math.pow(beta, 2) * variance) / totalSystematicVariance) * 100
      riskContributions[factor].percentageOfSystematicRisk = Number(pctContribution.toFixed(1))
    } else {
      riskContributions[factor].percentageOfSystematicRisk = 0
    }
  }

  return {
    factorRisk: riskContributions,
    totalSystematicVariance: Number((totalSystematicVariance * 10000).toFixed(4)),
    totalSystematicVolatility: Number(
      (Math.sqrt(totalSystematicVariance) * 100 * Math.sqrt(252)).toFixed(2)
    ),
    rSquared: regressionResult.rSquared,
    idiosyncraticRiskPercent: Number(((1 - regressionResult.rSquared) * 100).toFixed(1)),
  }
}

/**
 * Run complete factor analysis
 *
 * @param {number[]} strategyReturns - Strategy returns (excess over risk-free)
 * @param {Object} factorReturns - Factor return data
 * @param {string} modelId - Factor model to use (CAPM, FF3, FF5, etc.)
 * @returns {Object} Complete factor analysis results
 */
export function runFactorAnalysis(strategyReturns, factorReturns, modelId = 'FF3') {
  const model = FACTOR_MODELS[modelId]
  if (!model) {
    throw new Error(`Unknown factor model: ${modelId}`)
  }

  // Filter available factors
  const availableFactors = model.factors.filter(f => factorReturns[f])

  if (availableFactors.length === 0) {
    return {
      error: 'No factor data available',
      model: modelId,
    }
  }

  // Run regression
  const regression = runMultiFactorRegression(strategyReturns, factorReturns, availableFactors)

  if (!regression) {
    return {
      error: 'Regression failed',
      model: modelId,
    }
  }

  // Calculate attribution and risk
  const attribution = calculateFactorAttribution(regression, factorReturns)
  const riskContribution = calculateFactorRiskContribution(regression, factorReturns)

  return {
    model: modelId,
    modelName: model.name,
    factors: availableFactors,

    // Alpha analysis
    alpha: regression.alpha,
    alphaAnnualized: regression.alphaAnnualized,
    alphaTStat: regression.alphaTStat,
    alphaPValue: regression.alphaPValue,
    alphaSignificant: regression.alphaSignificant,

    // Model fit
    rSquared: regression.rSquared,
    adjRSquared: regression.adjRSquared,

    // Factor exposures
    factorExposures: regression.factorExposures,

    // Attribution
    attribution,

    // Risk decomposition
    riskContribution,

    // Observations
    n: regression.n,

    // Interpretation
    interpretation: generateFactorInterpretation(regression, attribution),
  }
}

/**
 * Generate human-readable interpretation of factor analysis
 *
 * @param {Object} regression - Regression results
 * @param {Object} attribution - Attribution results
 * @returns {Object} Interpretation
 */
function generateFactorInterpretation(regression, _attribution) {
  const insights = []

  // Alpha interpretation
  if (regression.alphaSignificant) {
    if (regression.alphaAnnualized > 0) {
      insights.push(
        `Strategy generates ${regression.alphaAnnualized.toFixed(1)}% annualized alpha ` +
          `(statistically significant), indicating skill beyond factor exposures.`
      )
    } else {
      insights.push(
        `Strategy has negative alpha of ${regression.alphaAnnualized.toFixed(1)}% annually. ` +
          `Factor exposure alone would have performed better.`
      )
    }
  } else {
    insights.push(
      `Alpha is not statistically significant. Returns can be largely explained by factor exposures.`
    )
  }

  // R-squared interpretation
  if (regression.rSquared > 0.8) {
    insights.push(
      `High R² (${(regression.rSquared * 100).toFixed(0)}%) - returns are well-explained by factors.`
    )
  } else if (regression.rSquared > 0.5) {
    insights.push(
      `Moderate R² (${(regression.rSquared * 100).toFixed(0)}%) - factors explain about half of return variance.`
    )
  } else {
    insights.push(
      `Low R² (${(regression.rSquared * 100).toFixed(0)}%) - significant idiosyncratic risk/alpha potential.`
    )
  }

  // Significant factor exposures
  const significantFactors = Object.entries(regression.factorExposures)
    .filter(([, data]) => data.significant)
    .map(([factor, data]) => {
      const direction = data.beta > 0 ? 'positive' : 'negative'
      return `${FACTORS[factor]?.name || factor} (${direction}: ${data.beta.toFixed(2)})`
    })

  if (significantFactors.length > 0) {
    insights.push(`Significant factor exposures: ${significantFactors.join(', ')}.`)
  }

  return {
    insights,
    summary: insights.join(' '),
  }
}

// ============================================================================
// Matrix Utilities
// ============================================================================

/**
 * Transpose a matrix
 */
function transpose(matrix) {
  if (!matrix || matrix.length === 0) return []
  return matrix[0].map((_, i) => matrix.map(row => row[i]))
}

/**
 * Multiply two matrices
 */
function matrixMultiply(A, B) {
  const result = []
  for (let i = 0; i < A.length; i++) {
    result[i] = []
    for (let j = 0; j < B[0].length; j++) {
      let sum = 0
      for (let k = 0; k < B.length; k++) {
        sum += A[i][k] * B[k][j]
      }
      result[i][j] = sum
    }
  }
  return result
}

/**
 * Multiply matrix by vector
 */
function matrixVectorMultiply(A, v) {
  return A.map(row => row.reduce((sum, val, i) => sum + val * v[i], 0))
}

/**
 * Invert a matrix using Gauss-Jordan elimination
 * Returns null if matrix is singular
 */
function matrixInverse(matrix) {
  const n = matrix.length
  const augmented = matrix.map((row, i) => [
    ...row,
    ...Array(n)
      .fill(0)
      .map((_, j) => (i === j ? 1 : 0)),
  ])

  // Forward elimination
  for (let i = 0; i < n; i++) {
    // Find pivot
    let maxRow = i
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(augmented[k][i]) > Math.abs(augmented[maxRow][i])) {
        maxRow = k
      }
    }

    // Swap rows
    ;[augmented[i], augmented[maxRow]] = [augmented[maxRow], augmented[i]]

    // Check for singular matrix
    if (Math.abs(augmented[i][i]) < 1e-10) {
      return null
    }

    // Scale pivot row
    const scale = augmented[i][i]
    for (let j = 0; j < 2 * n; j++) {
      augmented[i][j] /= scale
    }

    // Eliminate column
    for (let k = 0; k < n; k++) {
      if (k !== i) {
        const factor = augmented[k][i]
        for (let j = 0; j < 2 * n; j++) {
          augmented[k][j] -= factor * augmented[i][j]
        }
      }
    }
  }

  // Extract inverse
  return augmented.map(row => row.slice(n))
}

/**
 * Standard normal CDF approximation
 */
function normalCDF(x) {
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const p = 0.3275911

  const sign = x < 0 ? -1 : 1
  x = Math.abs(x) / Math.sqrt(2)

  const t = 1.0 / (1.0 + p * x)
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)

  return 0.5 * (1.0 + sign * y)
}
