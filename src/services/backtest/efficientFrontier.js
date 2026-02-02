/**
 * Efficient Frontier Portfolio Optimization Module
 *
 * Calculates the efficient frontier - the set of optimal portfolios offering
 * the highest expected return for each level of risk.
 *
 * Features:
 * - Mean-variance optimization
 * - Frontier curve generation
 * - Tangency portfolio (maximum Sharpe ratio)
 * - Minimum variance portfolio
 * - Capital Market Line
 * - Asset allocation recommendations
 */

import {
  calculateCovarianceMatrix,
  calculatePortfolioVolatility,
  calculateMarginalRiskContributions,
  calculateVolatility,
} from './riskParity.js'

// ============================================================================
// Configuration
// ============================================================================

const TRADING_DAYS_PER_YEAR = 252
const DEFAULT_RISK_FREE_RATE = 0.05 // 5% annual
const FRONTIER_POINTS = 50 // Number of points on the frontier curve
const OPTIMIZATION_ITERATIONS = 500

// ============================================================================
// Expected Returns Estimation
// ============================================================================

/**
 * Calculate expected returns using historical mean
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @returns {number[]} Expected annualized returns for each asset
 */
export function calculateExpectedReturns(returnSeries) {
  if (!returnSeries || returnSeries.length === 0) return []

  return returnSeries.map(returns => {
    if (!returns || returns.length === 0) return 0
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    return mean * TRADING_DAYS_PER_YEAR // Annualize
  })
}

/**
 * Calculate expected returns using exponentially weighted moving average
 * More recent returns get higher weights
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {number} halfLife - Half-life in days for exponential weighting
 * @returns {number[]} Expected annualized returns
 */
export function calculateExpectedReturnsEWMA(returnSeries, halfLife = 63) {
  if (!returnSeries || returnSeries.length === 0) return []

  const lambda = Math.pow(0.5, 1 / halfLife)

  return returnSeries.map(returns => {
    if (!returns || returns.length === 0) return 0

    let weightedSum = 0
    let weightSum = 0
    const n = returns.length

    for (let i = 0; i < n; i++) {
      const weight = Math.pow(lambda, n - 1 - i)
      weightedSum += weight * returns[i]
      weightSum += weight
    }

    const mean = weightedSum / weightSum
    return mean * TRADING_DAYS_PER_YEAR
  })
}

// ============================================================================
// Portfolio Optimization Core
// ============================================================================

/**
 * Calculate portfolio return given weights and expected returns
 *
 * @param {number[]} weights - Asset weights (sum to 1)
 * @param {number[]} expectedReturns - Expected returns for each asset
 * @returns {number} Portfolio expected return
 */
export function calculatePortfolioReturn(weights, expectedReturns) {
  if (weights.length !== expectedReturns.length) return 0
  return weights.reduce((sum, w, i) => sum + w * expectedReturns[i], 0)
}

/**
 * Calculate Sharpe Ratio for a portfolio
 *
 * @param {number[]} weights - Asset weights
 * @param {number[]} expectedReturns - Expected returns
 * @param {number[][]} covMatrix - Covariance matrix
 * @param {number} riskFreeRate - Risk-free rate
 * @returns {number} Sharpe ratio
 */
export function calculatePortfolioSharpe(
  weights,
  expectedReturns,
  covMatrix,
  riskFreeRate = DEFAULT_RISK_FREE_RATE
) {
  const portfolioReturn = calculatePortfolioReturn(weights, expectedReturns)
  const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)

  if (portfolioVol === 0) return 0
  return (portfolioReturn - riskFreeRate) / portfolioVol
}

/**
 * Find minimum variance portfolio for a given target return
 * Uses iterative gradient descent with constraints
 *
 * @param {number} targetReturn - Target portfolio return
 * @param {number[]} expectedReturns - Expected returns for each asset
 * @param {number[][]} covMatrix - Covariance matrix
 * @param {Object} options - Optimization options
 * @returns {Object} Optimized portfolio { weights, return, volatility }
 */
export function optimizeForTargetReturn(targetReturn, expectedReturns, covMatrix, options = {}) {
  const {
    maxIterations = OPTIMIZATION_ITERATIONS,
    minWeight = 0, // Minimum weight (0 for long-only)
    maxWeight = 1, // Maximum weight per asset
  } = options

  const n = expectedReturns.length

  // Initialize with equal weights
  let weights = Array(n).fill(1 / n)

  // Iteratively adjust weights
  for (let iter = 0; iter < maxIterations; iter++) {
    // Calculate current portfolio metrics
    const currentReturn = calculatePortfolioReturn(weights, expectedReturns)
    const returnError = targetReturn - currentReturn

    // Calculate marginal risk contributions
    const mrc = calculateMarginalRiskContributions(weights, covMatrix)

    // Adjust weights based on return gap and risk contribution
    const newWeights = [...weights]

    for (let i = 0; i < n; i++) {
      // Increase weight if asset helps reach target return
      const returnContribution = expectedReturns[i] - currentReturn
      const returnAdjustment = returnError * (returnContribution > 0 ? 0.01 : -0.01)

      // Decrease weight if asset has high marginal risk
      const riskAdjustment = -mrc[i] * 0.001

      newWeights[i] = Math.max(
        minWeight,
        Math.min(maxWeight, weights[i] + returnAdjustment + riskAdjustment)
      )
    }

    // Normalize weights
    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => w / sum)
  }

  return {
    weights,
    return: calculatePortfolioReturn(weights, expectedReturns),
    volatility: calculatePortfolioVolatility(weights, covMatrix),
  }
}

/**
 * Find minimum variance portfolio (no return constraint)
 *
 * @param {number[][]} covMatrix - Covariance matrix
 * @param {Object} options - Optimization options
 * @returns {Object} Minimum variance portfolio
 */
export function findMinimumVariancePortfolio(covMatrix, options = {}) {
  const { maxIterations = OPTIMIZATION_ITERATIONS, minWeight = 0, maxWeight = 1 } = options

  const n = covMatrix.length
  let weights = Array(n).fill(1 / n)

  for (let iter = 0; iter < maxIterations; iter++) {
    const mrc = calculateMarginalRiskContributions(weights, covMatrix)
    const newWeights = [...weights]

    for (let i = 0; i < n; i++) {
      // Reduce weight for high marginal risk assets
      const adjustment = 1 / (1 + mrc[i] * 0.05)
      newWeights[i] = Math.max(minWeight, Math.min(maxWeight, weights[i] * adjustment))
    }

    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => w / sum)
  }

  return {
    weights,
    volatility: calculatePortfolioVolatility(weights, covMatrix),
  }
}

/**
 * Find tangency portfolio (maximum Sharpe ratio)
 *
 * @param {number[]} expectedReturns - Expected returns for each asset
 * @param {number[][]} covMatrix - Covariance matrix
 * @param {number} riskFreeRate - Risk-free rate
 * @param {Object} options - Optimization options
 * @returns {Object} Tangency portfolio
 */
export function findTangencyPortfolio(
  expectedReturns,
  covMatrix,
  riskFreeRate = DEFAULT_RISK_FREE_RATE,
  options = {}
) {
  const { maxIterations = OPTIMIZATION_ITERATIONS, minWeight = 0, maxWeight = 1 } = options

  const n = expectedReturns.length
  let weights = Array(n).fill(1 / n)
  let bestSharpe = -Infinity
  let bestWeights = [...weights]

  for (let iter = 0; iter < maxIterations; iter++) {
    const portfolioReturn = calculatePortfolioReturn(weights, expectedReturns)
    const portfolioVol = calculatePortfolioVolatility(weights, covMatrix)
    const sharpe = portfolioVol > 0 ? (portfolioReturn - riskFreeRate) / portfolioVol : 0

    if (sharpe > bestSharpe) {
      bestSharpe = sharpe
      bestWeights = [...weights]
    }

    // Calculate gradient of Sharpe ratio
    const mrc = calculateMarginalRiskContributions(weights, covMatrix)
    const newWeights = [...weights]

    for (let i = 0; i < n; i++) {
      // Sharpe gradient approximation
      const excessReturn = expectedReturns[i] - riskFreeRate
      const riskContribution = mrc[i]

      // Increase weight if asset has high excess return relative to risk
      const gradient =
        excessReturn / Math.max(portfolioVol, 0.01) -
        (sharpe * riskContribution) / Math.max(portfolioVol, 0.01)

      newWeights[i] = Math.max(minWeight, Math.min(maxWeight, weights[i] * (1 + gradient * 0.01)))
    }

    const sum = newWeights.reduce((a, b) => a + b, 0)
    weights = newWeights.map(w => w / sum)
  }

  const finalReturn = calculatePortfolioReturn(bestWeights, expectedReturns)
  const finalVol = calculatePortfolioVolatility(bestWeights, covMatrix)

  return {
    weights: bestWeights,
    return: finalReturn,
    volatility: finalVol,
    sharpeRatio: bestSharpe,
  }
}

// ============================================================================
// Efficient Frontier Generation
// ============================================================================

/**
 * Generate the efficient frontier curve
 * Returns portfolios from minimum variance to maximum return
 *
 * @param {number[][]} returnSeries - Array of return arrays for each asset
 * @param {Object} options - Options { numPoints, riskFreeRate, minWeight, maxWeight }
 * @returns {Object} Efficient frontier data
 */
export function generateEfficientFrontier(returnSeries, options = {}) {
  const {
    numPoints = FRONTIER_POINTS,
    riskFreeRate = DEFAULT_RISK_FREE_RATE,
    minWeight = 0,
    maxWeight = 1,
    useEWMA = false,
    ewmaHalfLife = 63,
  } = options

  if (!returnSeries || returnSeries.length < 2) {
    return {
      error: 'Need at least 2 assets for frontier calculation',
      frontier: [],
      assets: [],
      tangencyPortfolio: null,
      minimumVariancePortfolio: null,
    }
  }

  // Calculate inputs
  const expectedReturns = useEWMA
    ? calculateExpectedReturnsEWMA(returnSeries, ewmaHalfLife)
    : calculateExpectedReturns(returnSeries)

  const covMatrix = calculateCovarianceMatrix(returnSeries)
  const volatilities = returnSeries.map(calculateVolatility)

  // Find minimum variance portfolio
  const minVarPort = findMinimumVariancePortfolio(covMatrix, { minWeight, maxWeight })
  const minVarReturn = calculatePortfolioReturn(minVarPort.weights, expectedReturns)

  // Find maximum return (100% in highest expected return asset)
  const maxReturnIndex = expectedReturns.indexOf(Math.max(...expectedReturns))
  const maxReturnWeight = Array(expectedReturns.length).fill(0)
  maxReturnWeight[maxReturnIndex] = 1
  const maxReturn = expectedReturns[maxReturnIndex]
  const maxReturnVol = volatilities[maxReturnIndex]

  // Generate frontier points from min variance to max return
  const frontier = []
  const returnStep = (maxReturn - minVarReturn) / (numPoints - 1)

  for (let i = 0; i < numPoints; i++) {
    const targetReturn = minVarReturn + i * returnStep
    const portfolio = optimizeForTargetReturn(targetReturn, expectedReturns, covMatrix, {
      minWeight,
      maxWeight,
    })

    frontier.push({
      return: Number((portfolio.return * 100).toFixed(2)), // Convert to percentage
      volatility: Number((portfolio.volatility * 100).toFixed(2)),
      sharpe:
        portfolio.volatility > 0
          ? Number(((portfolio.return - riskFreeRate) / portfolio.volatility).toFixed(2))
          : 0,
      weights: portfolio.weights.map(w => Number((w * 100).toFixed(2))),
    })
  }

  // Find tangency portfolio
  const tangency = findTangencyPortfolio(expectedReturns, covMatrix, riskFreeRate, {
    minWeight,
    maxWeight,
  })

  // Calculate asset-level data points
  const assets = expectedReturns.map((ret, i) => ({
    index: i,
    return: Number((ret * 100).toFixed(2)),
    volatility: Number((volatilities[i] * 100).toFixed(2)),
    sharpe: volatilities[i] > 0 ? Number(((ret - riskFreeRate) / volatilities[i]).toFixed(2)) : 0,
  }))

  // Calculate Capital Market Line
  const cmlSlope =
    tangency.volatility > 0 ? (tangency.return - riskFreeRate) / tangency.volatility : 0

  const capitalMarketLine = {
    riskFreeRate: Number((riskFreeRate * 100).toFixed(2)),
    tangencyReturn: Number((tangency.return * 100).toFixed(2)),
    tangencyVolatility: Number((tangency.volatility * 100).toFixed(2)),
    slope: Number(cmlSlope.toFixed(3)),
    // Generate CML points from 0 to tangency vol * 1.5
    points: Array.from({ length: 20 }, (_, i) => {
      const vol = ((tangency.volatility * 1.5) / 19) * i
      return {
        volatility: Number((vol * 100).toFixed(2)),
        return: Number(((riskFreeRate + cmlSlope * vol) * 100).toFixed(2)),
      }
    }),
  }

  return {
    frontier,
    assets,
    tangencyPortfolio: {
      weights: tangency.weights.map(w => Number((w * 100).toFixed(2))),
      return: Number((tangency.return * 100).toFixed(2)),
      volatility: Number((tangency.volatility * 100).toFixed(2)),
      sharpeRatio: Number(tangency.sharpeRatio.toFixed(2)),
    },
    minimumVariancePortfolio: {
      weights: minVarPort.weights.map(w => Number((w * 100).toFixed(2))),
      return: Number((minVarReturn * 100).toFixed(2)),
      volatility: Number((minVarPort.volatility * 100).toFixed(2)),
    },
    maximumReturnPortfolio: {
      assetIndex: maxReturnIndex,
      return: Number((maxReturn * 100).toFixed(2)),
      volatility: Number((maxReturnVol * 100).toFixed(2)),
    },
    capitalMarketLine,
    expectedReturns: expectedReturns.map(r => Number((r * 100).toFixed(2))),
    volatilities: volatilities.map(v => Number((v * 100).toFixed(2))),
    correlationSummary: {
      minCorrelation: findMinCorrelation(returnSeries),
      maxCorrelation: findMaxCorrelation(returnSeries),
      avgCorrelation: calculateAvgCorrelation(returnSeries),
    },
  }
}

/**
 * Get optimal portfolio for a given risk tolerance
 *
 * @param {Object} frontierData - Output from generateEfficientFrontier
 * @param {number} targetVolatility - Target portfolio volatility (%)
 * @returns {Object} Portfolio on the frontier closest to target volatility
 */
export function getPortfolioForRiskLevel(frontierData, targetVolatility) {
  if (!frontierData || !frontierData.frontier || frontierData.frontier.length === 0) {
    return null
  }

  // Find closest portfolio by volatility
  let closest = frontierData.frontier[0]
  let minDiff = Math.abs(frontierData.frontier[0].volatility - targetVolatility)

  for (const portfolio of frontierData.frontier) {
    const diff = Math.abs(portfolio.volatility - targetVolatility)
    if (diff < minDiff) {
      minDiff = diff
      closest = portfolio
    }
  }

  return {
    ...closest,
    targetVolatility,
    actualVolatility: closest.volatility,
    volatilityDifference: Number((closest.volatility - targetVolatility).toFixed(2)),
  }
}

/**
 * Get optimal portfolio for a given target return
 *
 * @param {Object} frontierData - Output from generateEfficientFrontier
 * @param {number} targetReturn - Target portfolio return (%)
 * @returns {Object} Portfolio on the frontier closest to target return
 */
export function getPortfolioForReturnTarget(frontierData, targetReturn) {
  if (!frontierData || !frontierData.frontier || frontierData.frontier.length === 0) {
    return null
  }

  let closest = frontierData.frontier[0]
  let minDiff = Math.abs(frontierData.frontier[0].return - targetReturn)

  for (const portfolio of frontierData.frontier) {
    const diff = Math.abs(portfolio.return - targetReturn)
    if (diff < minDiff) {
      minDiff = diff
      closest = portfolio
    }
  }

  return {
    ...closest,
    targetReturn,
    actualReturn: closest.return,
    returnDifference: Number((closest.return - targetReturn).toFixed(2)),
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Calculate correlation between two return series
 */
function calculateCorrelation(returns1, returns2) {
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

function findMinCorrelation(returnSeries) {
  let minCorr = 1
  for (let i = 0; i < returnSeries.length; i++) {
    for (let j = i + 1; j < returnSeries.length; j++) {
      const corr = calculateCorrelation(returnSeries[i], returnSeries[j])
      if (corr < minCorr) minCorr = corr
    }
  }
  return Number(minCorr.toFixed(2))
}

function findMaxCorrelation(returnSeries) {
  let maxCorr = -1
  for (let i = 0; i < returnSeries.length; i++) {
    for (let j = i + 1; j < returnSeries.length; j++) {
      const corr = calculateCorrelation(returnSeries[i], returnSeries[j])
      if (corr > maxCorr) maxCorr = corr
    }
  }
  return Number(maxCorr.toFixed(2))
}

function calculateAvgCorrelation(returnSeries) {
  let sum = 0
  let count = 0
  for (let i = 0; i < returnSeries.length; i++) {
    for (let j = i + 1; j < returnSeries.length; j++) {
      sum += calculateCorrelation(returnSeries[i], returnSeries[j])
      count++
    }
  }
  return count > 0 ? Number((sum / count).toFixed(2)) : 0
}

/**
 * Compare current portfolio to efficient frontier
 *
 * @param {number[]} currentWeights - Current portfolio weights (%)
 * @param {Object} frontierData - Output from generateEfficientFrontier
 * @returns {Object} Comparison metrics
 */
export function compareToFrontier(currentWeights, frontierData) {
  if (!currentWeights || !frontierData || !frontierData.frontier) {
    return null
  }

  // Calculate current portfolio metrics using frontier data
  const normalizedWeights = currentWeights.map(w => w / 100)
  const currentReturn =
    frontierData.expectedReturns.reduce(
      (sum, r, i) => sum + ((normalizedWeights[i] || 0) * r) / 100,
      0
    ) * 100

  // Approximate current volatility (would need covariance matrix for exact)
  const frontierPoint = frontierData.frontier.reduce((closest, point) => {
    return Math.abs(point.return - currentReturn) < Math.abs(closest.return - currentReturn)
      ? point
      : closest
  })

  const efficientPoint = getPortfolioForReturnTarget(frontierData, currentReturn)

  return {
    currentReturn,
    currentVolatility: frontierPoint.volatility, // Approximation
    efficientVolatility: efficientPoint ? efficientPoint.volatility : null,
    volatilityImprovement: efficientPoint
      ? Number((frontierPoint.volatility - efficientPoint.volatility).toFixed(2))
      : null,
    distanceToFrontier: efficientPoint
      ? Math.abs(frontierPoint.volatility - efficientPoint.volatility)
      : null,
    tangencyComparison: {
      tangencySharpe: frontierData.tangencyPortfolio.sharpeRatio,
      currentSharpe: frontierPoint.sharpe,
      sharpeDifference: Number(
        (frontierData.tangencyPortfolio.sharpeRatio - frontierPoint.sharpe).toFixed(2)
      ),
    },
  }
}

/**
 * Generate portfolio recommendations based on risk profile
 *
 * @param {Object} frontierData - Output from generateEfficientFrontier
 * @param {string} riskProfile - 'conservative' | 'moderate' | 'aggressive'
 * @returns {Object} Recommended portfolio
 */
export function getRecommendedPortfolio(frontierData, riskProfile = 'moderate') {
  if (!frontierData || !frontierData.frontier) return null

  const { frontier, tangencyPortfolio, minimumVariancePortfolio } = frontierData

  switch (riskProfile) {
    case 'conservative':
      // Use minimum variance portfolio or close to it
      return {
        profile: 'conservative',
        portfolio: minimumVariancePortfolio,
        description: 'Minimum risk portfolio for capital preservation',
      }

    case 'moderate':
      // Use tangency portfolio (max Sharpe)
      return {
        profile: 'moderate',
        portfolio: tangencyPortfolio,
        description: 'Optimal risk-adjusted returns (maximum Sharpe ratio)',
      }

    case 'aggressive': {
      // Use high-return portfolio
      const highReturnIndex = Math.floor(frontier.length * 0.85)
      return {
        profile: 'aggressive',
        portfolio: frontier[highReturnIndex],
        description: 'Higher returns with increased volatility',
      }
    }

    default:
      return {
        profile: 'moderate',
        portfolio: tangencyPortfolio,
        description: 'Optimal risk-adjusted returns (maximum Sharpe ratio)',
      }
  }
}
