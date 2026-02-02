/**
 * Risk Parity Portfolio Construction Module
 *
 * Implements risk-based portfolio allocation methods that focus on
 * equalizing risk contributions rather than capital allocation.
 *
 * Features:
 * - Inverse Volatility Weighting
 * - Equal Risk Contribution (ERC)
 * - Risk Budget allocation
 * - Maximum Diversification
 * - Minimum Variance
 */

// ============================================================================
// Configuration
// ============================================================================

const TRADING_DAYS_PER_YEAR = 252
const DEFAULT_ITERATIONS = 1000
const CONVERGENCE_THRESHOLD = 1e-8

// ============================================================================
// Volatility and Correlation Calculations
// ============================================================================

/**
 * Calculate annualized volatility from returns
 *
 * @param {number[]} returns - Array of daily returns
 * @returns {number} Annualized volatility
 */
export function calculateVolatility(returns) {
  if (!returns || returns.length < 2) return 0

  const mean = returns.reduce((a, b) => a + b, 0) / returns.length
  const squaredDiffs = returns.map(r => Math.pow(r - mean, 2))
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / returns.length
  const dailyVol = Math.sqrt(variance)

  return dailyVol * Math.sqrt(TRADING_DAYS_PER_YEAR)
}

/**
 * Calculate correlation matrix from return series
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @returns {number[][]} Correlation matrix
 */
export function calculateCorrelationMatrix(returnSeries) {
  const n = returnSeries.length
  const correlationMatrix = Array(n).fill(null).map(() => Array(n).fill(0))

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        correlationMatrix[i][j] = 1
      } else if (j > i) {
        correlationMatrix[i][j] = calculateCorrelation(returnSeries[i], returnSeries[j])
        correlationMatrix[j][i] = correlationMatrix[i][j]
      }
    }
  }

  return correlationMatrix
}

/**
 * Calculate correlation between two return series
 *
 * @param {number[]} returns1 - First return series
 * @param {number[]} returns2 - Second return series
 * @returns {number} Correlation coefficient
 */
export function calculateCorrelation(returns1, returns2) {
  if (!returns1 || !returns2 || returns1.length !== returns2.length) return 0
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

  return covariance / denominator
}

/**
 * Calculate covariance matrix from return series
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @returns {number[][]} Covariance matrix (annualized)
 */
export function calculateCovarianceMatrix(returnSeries) {
  const n = returnSeries.length
  const means = returnSeries.map(
    returns => returns.reduce((a, b) => a + b, 0) / returns.length
  )

  const covarianceMatrix = Array(n).fill(null).map(() => Array(n).fill(0))

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (j >= i) {
        let cov = 0
        const T = returnSeries[i].length

        for (let t = 0; t < T; t++) {
          cov += (returnSeries[i][t] - means[i]) * (returnSeries[j][t] - means[j])
        }

        cov = (cov / T) * TRADING_DAYS_PER_YEAR // Annualize
        covarianceMatrix[i][j] = cov
        covarianceMatrix[j][i] = cov
      }
    }
  }

  return covarianceMatrix
}

// ============================================================================
// Portfolio Risk Calculations
// ============================================================================

/**
 * Calculate portfolio volatility given weights and covariance matrix
 *
 * @param {number[]} weights - Asset weights
 * @param {number[][]} covMatrix - Covariance matrix
 * @returns {number} Portfolio volatility
 */
export function calculatePortfolioVolatility(weights, covMatrix) {
  let variance = 0

  for (let i = 0; i < weights.length; i++) {
    for (let j = 0; j < weights.length; j++) {
      variance += weights[i] * weights[j] * covMatrix[i][j]
    }
  }

  return Math.sqrt(Math.max(0, variance))
}

/**
 * Calculate marginal risk contribution for each asset
 *
 * @param {number[]} weights - Asset weights
 * @param {number[][]} covMatrix - Covariance matrix
 * @returns {number[]} Marginal risk contributions
 */
export function calculateMarginalRiskContributions(weights, covMatrix) {
  const n = weights.length
  const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

  if (portfolioVol === 0) {
    return Array(n).fill(0)
  }

  // MRC_i = (Sigma * w)_i / sigma_p
  const mrc = []

  for (let i = 0; i < n; i++) {
    let contribution = 0
    for (let j = 0; j < n; j++) {
      contribution += covMatrix[i][j] * weights[j]
    }
    mrc.push(contribution / portfolioVol)
  }

  return mrc
}

/**
 * Calculate total risk contribution for each asset
 *
 * @param {number[]} weights - Asset weights
 * @param {number[][]} covMatrix - Covariance matrix
 * @returns {number[]} Total risk contributions (sum equals portfolio volatility)
 */
export function calculateRiskContributions(weights, covMatrix) {
  const mrc = calculateMarginalRiskContributions(weights, covMatrix)
  return weights.map((w, i) => w * mrc[i])
}

/**
 * Calculate percentage risk contributions
 *
 * @param {number[]} weights - Asset weights
 * @param {number[][]} covMatrix - Covariance matrix
 * @returns {number[]} Percentage risk contributions (sum equals 100)
 */
export function calculatePercentageRiskContributions(weights, covMatrix) {
  const riskContributions = calculateRiskContributions(weights, covMatrix)
  const totalRisk = riskContributions.reduce((a, b) => a + b, 0)

  if (totalRisk === 0) {
    return weights.map(() => 100 / weights.length)
  }

  return riskContributions.map(rc => (rc / totalRisk) * 100)
}

// ============================================================================
// Risk Parity Allocation Methods
// ============================================================================

/**
 * Inverse Volatility Weighting
 * Weights inversely proportional to asset volatility
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @returns {Object} Allocation result with weights
 */
export function inverseVolatilityWeights(returnSeries) {
  if (!returnSeries || returnSeries.length === 0) {
    return { weights: [], error: 'No return data provided' }
  }

  const volatilities = returnSeries.map(calculateVolatility)

  // Check for zero volatility
  if (volatilities.some(v => v === 0)) {
    return {
      weights: Array(returnSeries.length).fill(1 / returnSeries.length),
      error: 'One or more assets have zero volatility',
      volatilities
    }
  }

  const inverseVols = volatilities.map(v => 1 / v)
  const sumInverseVols = inverseVols.reduce((a, b) => a + b, 0)
  const weights = inverseVols.map(iv => iv / sumInverseVols)

  return {
    weights,
    volatilities,
    method: 'inverse_volatility'
  }
}

/**
 * Equal Risk Contribution (ERC) Portfolio
 * Each asset contributes equally to portfolio risk
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {Object} options - { maxIterations, convergenceThreshold }
 * @returns {Object} Allocation result with weights
 */
export function equalRiskContributionWeights(returnSeries, options = {}) {
  const {
    maxIterations = DEFAULT_ITERATIONS,
    convergenceThreshold = CONVERGENCE_THRESHOLD
  } = options

  if (!returnSeries || returnSeries.length === 0) {
    return { weights: [], error: 'No return data provided' }
  }

  const n = returnSeries.length
  const covMatrix = calculateCovarianceMatrix(returnSeries)

  // Initialize with inverse volatility weights
  let { weights } = inverseVolatilityWeights(returnSeries)

  // Iterative optimization (simplified gradient descent)
  for (let iter = 0; iter < maxIterations; iter++) {
    const riskContributions = calculatePercentageRiskContributions(weights, covMatrix)
    const targetRC = 100 / n

    // Calculate adjustment
    let maxDiff = 0
    const newWeights = [...weights]

    for (let i = 0; i < n; i++) {
      const diff = riskContributions[i] - targetRC
      maxDiff = Math.max(maxDiff, Math.abs(diff))

      // Adjust weight based on difference from target
      const adjustment = 1 - (diff / 100) * 0.5
      newWeights[i] = weights[i] * adjustment
    }

    // Normalize
    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => Math.max(0, w / sum))

    // Check convergence
    if (maxDiff < convergenceThreshold * 100) {
      break
    }
  }

  const finalRiskContributions = calculatePercentageRiskContributions(weights, covMatrix)
  const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

  return {
    weights,
    riskContributions: finalRiskContributions,
    portfolioVolatility: portfolioVol,
    method: 'equal_risk_contribution'
  }
}

/**
 * Risk Budget Portfolio
 * Allocate to achieve specified risk contribution targets
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {number[]} riskBudgets - Target risk contribution percentages (should sum to 100)
 * @param {Object} options - { maxIterations, convergenceThreshold }
 * @returns {Object} Allocation result with weights
 */
export function riskBudgetWeights(returnSeries, riskBudgets, options = {}) {
  const {
    maxIterations = DEFAULT_ITERATIONS,
    convergenceThreshold = CONVERGENCE_THRESHOLD
  } = options

  if (!returnSeries || returnSeries.length === 0) {
    return { weights: [], error: 'No return data provided' }
  }

  if (!riskBudgets || riskBudgets.length !== returnSeries.length) {
    return { weights: [], error: 'Risk budgets must match number of assets' }
  }

  // Normalize risk budgets to sum to 100
  const budgetSum = riskBudgets.reduce((a, b) => a + b, 0)
  const normalizedBudgets = riskBudgets.map(b => (b / budgetSum) * 100)

  const n = returnSeries.length
  const covMatrix = calculateCovarianceMatrix(returnSeries)

  // Initialize weights proportional to risk budgets
  let weights = normalizedBudgets.map(b => b / 100)

  // Iterative optimization
  for (let iter = 0; iter < maxIterations; iter++) {
    const riskContributions = calculatePercentageRiskContributions(weights, covMatrix)

    let maxDiff = 0
    const newWeights = [...weights]

    for (let i = 0; i < n; i++) {
      const diff = riskContributions[i] - normalizedBudgets[i]
      maxDiff = Math.max(maxDiff, Math.abs(diff))

      // Adjust weight based on difference from target budget
      const targetRatio = normalizedBudgets[i] / Math.max(riskContributions[i], 0.01)
      const adjustment = Math.pow(targetRatio, 0.5)
      newWeights[i] = weights[i] * adjustment
    }

    // Normalize
    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => Math.max(0, w / sum))

    if (maxDiff < convergenceThreshold * 100) {
      break
    }
  }

  const finalRiskContributions = calculatePercentageRiskContributions(weights, covMatrix)
  const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

  return {
    weights,
    targetRiskBudgets: normalizedBudgets,
    actualRiskContributions: finalRiskContributions,
    portfolioVolatility: portfolioVol,
    method: 'risk_budget'
  }
}

/**
 * Maximum Diversification Portfolio
 * Maximizes the diversification ratio: weighted avg vol / portfolio vol
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {Object} options - { maxIterations }
 * @returns {Object} Allocation result with weights
 */
export function maximumDiversificationWeights(returnSeries, options = {}) {
  const { maxIterations = DEFAULT_ITERATIONS } = options

  if (!returnSeries || returnSeries.length === 0) {
    return { weights: [], error: 'No return data provided' }
  }

  const n = returnSeries.length
  const volatilities = returnSeries.map(calculateVolatility)
  const covMatrix = calculateCovarianceMatrix(returnSeries)

  // Start with inverse volatility
  let { weights } = inverseVolatilityWeights(returnSeries)

  let bestDR = 0
  let bestWeights = [...weights]

  // Gradient ascent to maximize diversification ratio
  for (let iter = 0; iter < maxIterations; iter++) {
    const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)
    const weightedAvgVol = weights.reduce((sum, w, i) => sum + w * volatilities[i], 0)
    const diversificationRatio = portfolioVol > 0 ? weightedAvgVol / portfolioVol : 0

    if (diversificationRatio > bestDR) {
      bestDR = diversificationRatio
      bestWeights = [...weights]
    }

    // Calculate gradient of diversification ratio
    const newWeights = [...weights]
    for (let i = 0; i < n; i++) {
      // Increase weight towards high volatility, low correlation assets
      const volContribution = volatilities[i]
      const riskContribution = calculateMarginalRiskContributions(weights, covMatrix)[i]

      // Ratio of vol contribution to risk contribution
      const ratio = riskContribution > 0 ? volContribution / riskContribution : 1
      newWeights[i] = weights[i] * Math.pow(ratio, 0.1)
    }

    // Normalize
    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => Math.max(0.001, w / sum))
  }

  const finalPortfolioVol = calculatePortfolioVolatility(bestWeights, covMatrix)
  const weightedAvgVol = bestWeights.reduce((sum, w, i) => sum + w * volatilities[i], 0)
  const diversificationRatio = finalPortfolioVol > 0 ? weightedAvgVol / finalPortfolioVol : 1

  return {
    weights: bestWeights,
    diversificationRatio: Number(diversificationRatio.toFixed(3)),
    portfolioVolatility: finalPortfolioVol,
    assetVolatilities: volatilities,
    method: 'maximum_diversification'
  }
}

/**
 * Minimum Variance Portfolio
 * Minimizes portfolio variance without constraints (except sum to 1)
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {Object} options - { allowShort }
 * @returns {Object} Allocation result with weights
 */
export function minimumVarianceWeights(returnSeries, options = {}) {
  const { allowShort = false } = options

  if (!returnSeries || returnSeries.length === 0) {
    return { weights: [], error: 'No return data provided' }
  }

  const n = returnSeries.length
  const covMatrix = calculateCovarianceMatrix(returnSeries)

  // For unconstrained (allow short): w* = Σ^(-1) * 1 / (1' Σ^(-1) 1)
  // For long-only: use iterative optimization

  if (allowShort) {
    // Analytical solution with matrix inversion
    const covInverse = invertMatrix(covMatrix)

    if (!covInverse) {
      return { weights: [], error: 'Covariance matrix is singular' }
    }

    // Sum of each row of inverse
    const rowSums = covInverse.map(row => row.reduce((a, b) => a + b, 0))
    const totalSum = rowSums.reduce((a, b) => a + b, 0)

    if (totalSum === 0) {
      return { weights: Array(n).fill(1 / n), error: 'Degenerate covariance matrix' }
    }

    const weights = rowSums.map(s => s / totalSum)
    const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

    return {
      weights,
      portfolioVolatility: portfolioVol,
      method: 'minimum_variance',
      allowShort: true
    }
  }

  // Long-only: iterative optimization
  let weights = Array(n).fill(1 / n)

  for (let iter = 0; iter < DEFAULT_ITERATIONS; iter++) {
    const mrc = calculateMarginalRiskContributions(weights, covMatrix)

    // Move weights away from high marginal risk contribution
    const newWeights = weights.map((w, i) => {
      const adjustment = 1 / (1 + mrc[i] * 0.1)
      return w * adjustment
    })

    // Normalize and enforce long-only
    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => Math.max(0, w / sum))
  }

  const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

  return {
    weights,
    portfolioVolatility: portfolioVol,
    method: 'minimum_variance',
    allowShort: false
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Run complete risk parity analysis with multiple methods
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {string[]} assetNames - Names of assets
 * @returns {Object} Complete analysis with all allocation methods
 */
export function runRiskParityAnalysis(returnSeries, assetNames = []) {
  if (!returnSeries || returnSeries.length === 0) {
    return { error: 'No return data provided' }
  }

  const names = assetNames.length === returnSeries.length
    ? assetNames
    : returnSeries.map((_, i) => `Asset ${i + 1}`)

  const volatilities = returnSeries.map(calculateVolatility)
  const correlationMatrix = calculateCorrelationMatrix(returnSeries)

  // Run all allocation methods
  const inverseVol = inverseVolatilityWeights(returnSeries)
  const erc = equalRiskContributionWeights(returnSeries)
  const maxDiv = maximumDiversificationWeights(returnSeries)
  const minVar = minimumVarianceWeights(returnSeries)

  // Format results
  const formatAllocation = (result, name) => ({
    name,
    weights: names.reduce((obj, asset, i) => {
      obj[asset] = Number((result.weights[i] * 100).toFixed(2))
      return obj
    }, {}),
    portfolioVolatility: result.portfolioVolatility
      ? Number((result.portfolioVolatility * 100).toFixed(2))
      : calculatePortfolioVolatility(result.weights, calculateCovarianceMatrix(returnSeries)) * 100,
    riskContributions: result.riskContributions || calculatePercentageRiskContributions(
      result.weights,
      calculateCovarianceMatrix(returnSeries)
    ).map(rc => Number(rc.toFixed(2)))
  })

  return {
    assetNames: names,
    assetVolatilities: volatilities.map(v => Number((v * 100).toFixed(2))),
    correlationMatrix: correlationMatrix.map(row =>
      row.map(val => Number(val.toFixed(3)))
    ),
    allocations: {
      inverseVolatility: formatAllocation(inverseVol, 'Inverse Volatility'),
      equalRiskContribution: formatAllocation(erc, 'Equal Risk Contribution'),
      maximumDiversification: formatAllocation(maxDiv, 'Maximum Diversification'),
      minimumVariance: formatAllocation(minVar, 'Minimum Variance')
    },
    comparison: {
      methods: ['Inverse Vol', 'ERC', 'Max Div', 'Min Var'],
      portfolioVolatilities: [
        inverseVol, erc, maxDiv, minVar
      ].map(r => {
        const vol = r.portfolioVolatility ||
          calculatePortfolioVolatility(r.weights, calculateCovarianceMatrix(returnSeries))
        return Number((vol * 100).toFixed(2))
      })
    }
  }
}

/**
 * Simple matrix inversion for small matrices using Gauss-Jordan
 */
function invertMatrix(matrix) {
  const n = matrix.length
  const augmented = matrix.map((row, i) => [
    ...row.map(v => v),
    ...Array(n).fill(0).map((_, j) => (i === j ? 1 : 0))
  ])

  for (let i = 0; i < n; i++) {
    let maxRow = i
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(augmented[k][i]) > Math.abs(augmented[maxRow][i])) {
        maxRow = k
      }
    }

    [augmented[i], augmented[maxRow]] = [augmented[maxRow], augmented[i]]

    if (Math.abs(augmented[i][i]) < 1e-10) {
      return null
    }

    const scale = augmented[i][i]
    for (let j = 0; j < 2 * n; j++) {
      augmented[i][j] /= scale
    }

    for (let k = 0; k < n; k++) {
      if (k !== i) {
        const factor = augmented[k][i]
        for (let j = 0; j < 2 * n; j++) {
          augmented[k][j] -= factor * augmented[i][j]
        }
      }
    }
  }

  return augmented.map(row => row.slice(n))
}
