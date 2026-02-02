/**
 * Black-Litterman Portfolio Optimization
 *
 * The Black-Litterman model combines market equilibrium returns with investor views
 * to produce more stable and intuitive portfolio allocations.
 *
 * Key components:
 * 1. Market Equilibrium Returns (implied from market cap weights)
 * 2. Investor Views (absolute or relative)
 * 3. Uncertainty in views (confidence levels)
 * 4. Posterior Returns (combination of equilibrium + views)
 * 5. Optimal Portfolio Weights
 */

/**
 * Calculate covariance matrix from returns data
 * @param {number[][]} returns - Array of return arrays for each asset
 * @returns {number[][]} Covariance matrix
 */
export function calculateCovarianceMatrix(returns) {
  const n = returns.length // number of assets
  const m = returns[0].length // number of observations

  // Calculate means
  const means = returns.map(r => r.reduce((a, b) => a + b, 0) / m)

  // Calculate covariance matrix
  const cov = Array(n)
    .fill(null)
    .map(() => Array(n).fill(0))

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0
      for (let k = 0; k < m; k++) {
        sum += (returns[i][k] - means[i]) * (returns[j][k] - means[j])
      }
      cov[i][j] = sum / (m - 1)
    }
  }

  return cov
}

/**
 * Annualize covariance matrix
 * @param {number[][]} cov - Daily covariance matrix
 * @param {number} tradingDays - Trading days per year (default 252)
 * @returns {number[][]} Annualized covariance matrix
 */
export function annualizeCovarianceMatrix(cov, tradingDays = 252) {
  return cov.map(row => row.map(val => val * tradingDays))
}

/**
 * Matrix multiplication helper
 */
function matMul(A, B) {
  const rowsA = A.length
  const colsA = A[0].length
  const colsB = B[0]?.length || 1

  // Handle vector multiplication
  if (!Array.isArray(B[0])) {
    // A is matrix, B is vector
    const result = Array(rowsA).fill(0)
    for (let i = 0; i < rowsA; i++) {
      for (let j = 0; j < colsA; j++) {
        result[i] += A[i][j] * B[j]
      }
    }
    return result
  }

  // Matrix-matrix multiplication
  const result = Array(rowsA)
    .fill(null)
    .map(() => Array(colsB).fill(0))
  for (let i = 0; i < rowsA; i++) {
    for (let j = 0; j < colsB; j++) {
      for (let k = 0; k < colsA; k++) {
        result[i][j] += A[i][k] * B[k][j]
      }
    }
  }
  return result
}

/**
 * Matrix transpose
 */
function transpose(A) {
  if (!Array.isArray(A[0])) {
    // Vector to column matrix
    return A.map(v => [v])
  }
  return A[0].map((_, i) => A.map(row => row[i]))
}

/**
 * Matrix addition
 */
function matAdd(A, B) {
  if (!Array.isArray(A[0])) {
    return A.map((v, i) => v + B[i])
  }
  return A.map((row, i) => row.map((v, j) => v + B[i][j]))
}

/**
 * Scalar multiplication
 */
function scalarMul(s, A) {
  if (!Array.isArray(A[0])) {
    return A.map(v => v * s)
  }
  return A.map(row => row.map(v => v * s))
}

/**
 * Matrix inverse using Gaussian elimination with partial pivoting
 */
function matInverse(A) {
  const n = A.length
  const augmented = A.map((row, i) => {
    const identityRow = Array(n).fill(0)
    identityRow[i] = 1
    return [...row, ...identityRow]
  })

  // Forward elimination
  for (let col = 0; col < n; col++) {
    // Find pivot
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) {
        maxRow = row
      }
    }

    // Swap rows
    ;[augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]]

    // Check for singular matrix
    if (Math.abs(augmented[col][col]) < 1e-10) {
      // Add small regularization for numerical stability
      augmented[col][col] += 1e-8
    }

    // Eliminate column
    for (let row = 0; row < n; row++) {
      if (row !== col) {
        const factor = augmented[row][col] / augmented[col][col]
        for (let j = 0; j < 2 * n; j++) {
          augmented[row][j] -= factor * augmented[col][j]
        }
      }
    }

    // Scale pivot row
    const pivot = augmented[col][col]
    for (let j = 0; j < 2 * n; j++) {
      augmented[col][j] /= pivot
    }
  }

  // Extract inverse
  return augmented.map(row => row.slice(n))
}

/**
 * Calculate market equilibrium returns using reverse optimization
 * Pi = delta * Sigma * w_mkt
 *
 * @param {number[][]} sigma - Covariance matrix
 * @param {number[]} marketWeights - Market capitalization weights
 * @param {number} delta - Risk aversion coefficient (typically 2.5)
 * @returns {number[]} Implied equilibrium returns
 */
export function calculateEquilibriumReturns(sigma, marketWeights, delta = 2.5) {
  return matMul(scalarMul(delta, sigma), marketWeights)
}

/**
 * Parse investor views into P and Q matrices
 *
 * View types:
 * - Absolute: "Asset X will return Y%"
 * - Relative: "Asset X will outperform Asset Y by Z%"
 *
 * @param {Array} views - Array of view objects
 * @param {string[]} assets - Asset symbols
 * @returns {{ P: number[][], Q: number[] }} Pick matrix P and view returns Q
 */
export function parseViews(views, assets) {
  const k = views.length // number of views
  const n = assets.length // number of assets

  const P = Array(k)
    .fill(null)
    .map(() => Array(n).fill(0))
  const Q = Array(k).fill(0)

  views.forEach((view, i) => {
    if (view.type === 'absolute') {
      // Absolute view: Asset X will return Y%
      const assetIndex = assets.indexOf(view.asset)
      if (assetIndex !== -1) {
        P[i][assetIndex] = 1
        Q[i] = view.expectedReturn / 100 // Convert percentage to decimal
      }
    } else if (view.type === 'relative') {
      // Relative view: Asset X will outperform Asset Y by Z%
      const longIndex = assets.indexOf(view.longAsset)
      const shortIndex = assets.indexOf(view.shortAsset)
      if (longIndex !== -1 && shortIndex !== -1) {
        P[i][longIndex] = 1
        P[i][shortIndex] = -1
        Q[i] = view.expectedReturn / 100
      }
    }
  })

  return { P, Q }
}

/**
 * Calculate uncertainty matrix Omega from confidence levels
 *
 * Omega = diag(P * Sigma * P' * (1/confidence - 1))
 *
 * @param {number[][]} P - Pick matrix
 * @param {number[][]} sigma - Covariance matrix
 * @param {number[]} confidences - Confidence levels (0-1)
 * @param {number} tau - Scaling factor (typically 0.025-0.05)
 * @returns {number[][]} Diagonal uncertainty matrix
 */
export function calculateOmega(P, sigma, confidences, tau = 0.05) {
  const k = P.length

  // Calculate P * Sigma * P'
  const PSigma = matMul(P, sigma)
  const PSigmaPt = matMul(PSigma, transpose(P))

  // Create diagonal Omega matrix
  const omega = Array(k)
    .fill(null)
    .map(() => Array(k).fill(0))

  for (let i = 0; i < k; i++) {
    // Scale uncertainty by inverse confidence
    // Higher confidence = lower uncertainty
    const confidenceFactor = (1 - confidences[i]) / confidences[i]
    omega[i][i] = tau * PSigmaPt[i][i] * Math.max(confidenceFactor, 0.01)
  }

  return omega
}

/**
 * Calculate Black-Litterman posterior expected returns
 *
 * E[R] = [(tau*Sigma)^-1 + P'*Omega^-1*P]^-1 * [(tau*Sigma)^-1*Pi + P'*Omega^-1*Q]
 *
 * @param {number[]} pi - Equilibrium returns
 * @param {number[][]} sigma - Covariance matrix
 * @param {number[][]} P - Pick matrix
 * @param {number[]} Q - View returns
 * @param {number[][]} omega - Uncertainty matrix
 * @param {number} tau - Scaling factor
 * @returns {number[]} Posterior expected returns
 */
export function calculatePosteriorReturns(pi, sigma, P, Q, omega, tau = 0.05) {
  const _n = pi.length
  const _k = P.length

  // tau * Sigma
  const tauSigma = scalarMul(tau, sigma)

  // (tau * Sigma)^-1
  const tauSigmaInv = matInverse(tauSigma)

  // Omega^-1
  const omegaInv = matInverse(omega)

  // P' (transpose of P)
  const Pt = transpose(P)

  // P' * Omega^-1
  const PtOmegaInv = matMul(Pt, omegaInv)

  // P' * Omega^-1 * P
  const PtOmegaInvP = matMul(PtOmegaInv, P)

  // (tau*Sigma)^-1 + P'*Omega^-1*P
  const leftInverse = matAdd(tauSigmaInv, PtOmegaInvP)

  // [(tau*Sigma)^-1 + P'*Omega^-1*P]^-1
  const leftMatrix = matInverse(leftInverse)

  // (tau*Sigma)^-1 * Pi
  const tauSigmaInvPi = matMul(tauSigmaInv, pi)

  // P' * Omega^-1 * Q
  const PtOmegaInvQ = matMul(PtOmegaInv, Q)

  // (tau*Sigma)^-1*Pi + P'*Omega^-1*Q
  const rightVector = matAdd(tauSigmaInvPi, PtOmegaInvQ)

  // Final posterior returns
  return matMul(leftMatrix, rightVector)
}

/**
 * Calculate optimal portfolio weights using mean-variance optimization
 *
 * w* = (delta * Sigma)^-1 * mu
 *
 * @param {number[]} mu - Expected returns
 * @param {number[][]} sigma - Covariance matrix
 * @param {number} delta - Risk aversion coefficient
 * @returns {number[]} Optimal weights (may need normalization)
 */
export function calculateOptimalWeights(mu, sigma, delta = 2.5) {
  const deltaSigmaInv = matInverse(scalarMul(delta, sigma))
  const weights = matMul(deltaSigmaInv, mu)

  // Normalize weights to sum to 1
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.map(w => w / sum)
}

/**
 * Calculate optimal weights with constraints (long-only, max weight)
 *
 * Uses iterative projection to enforce constraints
 *
 * @param {number[]} mu - Expected returns
 * @param {number[][]} sigma - Covariance matrix
 * @param {number} delta - Risk aversion coefficient
 * @param {Object} constraints - { longOnly: boolean, maxWeight: number }
 * @returns {number[]} Constrained optimal weights
 */
export function calculateConstrainedWeights(mu, sigma, delta = 2.5, constraints = {}) {
  const { longOnly = true, maxWeight = 0.4 } = constraints

  let weights = calculateOptimalWeights(mu, sigma, delta)

  // Iterative projection for constraints
  for (let iter = 0; iter < 100; iter++) {
    let changed = false

    // Long-only constraint
    if (longOnly) {
      weights = weights.map(w => {
        if (w < 0) {
          changed = true
          return 0
        }
        return w
      })
    }

    // Max weight constraint
    weights = weights.map(w => {
      if (w > maxWeight) {
        changed = true
        return maxWeight
      }
      return w
    })

    // Normalize
    const sum = weights.reduce((a, b) => a + b, 0)
    if (sum > 0) {
      weights = weights.map(w => w / sum)
    }

    if (!changed) break
  }

  return weights
}

/**
 * Main Black-Litterman optimization function
 *
 * @param {Object} params
 * @param {number[][]} params.returns - Historical returns for each asset [asset][time]
 * @param {string[]} params.assets - Asset symbols
 * @param {number[]} params.marketWeights - Market cap weights (or equal weights)
 * @param {Array} params.views - Investor views
 * @param {number[]} params.confidences - Confidence levels for each view (0-1)
 * @param {number} params.delta - Risk aversion coefficient (default 2.5)
 * @param {number} params.tau - Scaling factor (default 0.05)
 * @param {Object} params.constraints - Portfolio constraints
 * @returns {Object} Black-Litterman results
 */
export function runBlackLitterman({
  returns,
  assets,
  marketWeights = null,
  views = [],
  confidences = [],
  delta = 2.5,
  tau = 0.05,
  constraints = { longOnly: true, maxWeight: 0.4 },
}) {
  const n = assets.length

  // Default to equal weights if no market weights provided
  if (!marketWeights) {
    marketWeights = Array(n).fill(1 / n)
  }

  // Normalize market weights
  const weightSum = marketWeights.reduce((a, b) => a + b, 0)
  marketWeights = marketWeights.map(w => w / weightSum)

  // Calculate covariance matrix
  const dailyCov = calculateCovarianceMatrix(returns)
  const sigma = annualizeCovarianceMatrix(dailyCov)

  // Calculate equilibrium returns
  const equilibriumReturns = calculateEquilibriumReturns(sigma, marketWeights, delta)

  // If no views, return equilibrium-based allocation
  if (views.length === 0) {
    const optimalWeights = calculateConstrainedWeights(
      equilibriumReturns,
      sigma,
      delta,
      constraints
    )

    return {
      assets,
      equilibriumReturns: equilibriumReturns.map(r => r * 100), // Convert to percentage
      posteriorReturns: equilibriumReturns.map(r => r * 100),
      marketWeights: marketWeights.map(w => w * 100),
      optimalWeights: optimalWeights.map(w => w * 100),
      views: [],
      covarianceMatrix: sigma,
      riskContributions: calculateRiskContributions(optimalWeights, sigma),
      expectedReturn:
        optimalWeights.reduce((sum, w, i) => sum + w * equilibriumReturns[i], 0) * 100,
      expectedVolatility: calculatePortfolioVolatility(optimalWeights, sigma) * 100,
      sharpeRatio: calculateSharpeRatio(optimalWeights, equilibriumReturns, sigma),
    }
  }

  // Parse views into P and Q matrices
  const { P, Q } = parseViews(views, assets)

  // Default confidences to 50% if not provided
  if (confidences.length === 0) {
    confidences = Array(views.length).fill(0.5)
  }

  // Calculate uncertainty matrix
  const omega = calculateOmega(P, sigma, confidences, tau)

  // Calculate posterior returns
  const posteriorReturns = calculatePosteriorReturns(equilibriumReturns, sigma, P, Q, omega, tau)

  // Calculate optimal weights based on posterior returns
  const optimalWeights = calculateConstrainedWeights(posteriorReturns, sigma, delta, constraints)

  return {
    assets,
    equilibriumReturns: equilibriumReturns.map(r => r * 100),
    posteriorReturns: posteriorReturns.map(r => r * 100),
    marketWeights: marketWeights.map(w => w * 100),
    optimalWeights: optimalWeights.map(w => w * 100),
    views: views.map((v, i) => ({ ...v, confidence: confidences[i] * 100 })),
    covarianceMatrix: sigma,
    riskContributions: calculateRiskContributions(optimalWeights, sigma),
    expectedReturn: optimalWeights.reduce((sum, w, i) => sum + w * posteriorReturns[i], 0) * 100,
    expectedVolatility: calculatePortfolioVolatility(optimalWeights, sigma) * 100,
    sharpeRatio: calculateSharpeRatio(optimalWeights, posteriorReturns, sigma),
  }
}

/**
 * Calculate portfolio volatility
 */
function calculatePortfolioVolatility(weights, sigma) {
  let variance = 0
  for (let i = 0; i < weights.length; i++) {
    for (let j = 0; j < weights.length; j++) {
      variance += weights[i] * weights[j] * sigma[i][j]
    }
  }
  return Math.sqrt(variance)
}

/**
 * Calculate Sharpe ratio (assuming 0 risk-free rate)
 */
function calculateSharpeRatio(weights, returns, sigma, riskFreeRate = 0) {
  const expectedReturn = weights.reduce((sum, w, i) => sum + w * returns[i], 0)
  const volatility = calculatePortfolioVolatility(weights, sigma)
  return (expectedReturn - riskFreeRate) / volatility
}

/**
 * Calculate risk contributions for each asset
 */
function calculateRiskContributions(weights, sigma) {
  const portfolioVol = calculatePortfolioVolatility(weights, sigma)
  const n = weights.length

  // Marginal risk contributions
  const marginalContributions = []
  for (let i = 0; i < n; i++) {
    let mc = 0
    for (let j = 0; j < n; j++) {
      mc += weights[j] * sigma[i][j]
    }
    marginalContributions.push(mc / portfolioVol)
  }

  // Risk contributions (weight * marginal contribution)
  const riskContributions = weights.map((w, i) => w * marginalContributions[i])

  // Normalize to sum to 1
  const totalRisk = riskContributions.reduce((a, b) => a + b, 0)
  return riskContributions.map(rc => (rc / totalRisk) * 100)
}

export default runBlackLitterman
