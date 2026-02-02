/**
 * Portfolio Analysis Module
 * Provides portfolio-level calculations for multi-asset backtesting
 */

/**
 * Calculate correlation matrix for multiple assets
 * @param {Object} symbolReturns - Object mapping symbol -> array of returns
 * @returns {Object} Correlation matrix as nested object
 */
export function calculateCorrelationMatrix(symbolReturns) {
  const symbols = Object.keys(symbolReturns)
  const matrix = {}

  for (const sym1 of symbols) {
    matrix[sym1] = {}
    for (const sym2 of symbols) {
      if (sym1 === sym2) {
        matrix[sym1][sym2] = 1.0
      } else {
        matrix[sym1][sym2] = pearsonCorrelation(
          symbolReturns[sym1],
          symbolReturns[sym2]
        )
      }
    }
  }

  return matrix
}

/**
 * Calculate Pearson correlation coefficient
 * @param {number[]} x - First array of values
 * @param {number[]} y - Second array of values
 * @returns {number} Correlation coefficient (-1 to 1)
 */
function pearsonCorrelation(x, y) {
  if (!x || !y || x.length < 2 || y.length < 2) return 0

  const n = Math.min(x.length, y.length)
  const xSlice = x.slice(0, n)
  const ySlice = y.slice(0, n)

  const xMean = xSlice.reduce((a, b) => a + b, 0) / n
  const yMean = ySlice.reduce((a, b) => a + b, 0) / n

  let numerator = 0
  let xDenominator = 0
  let yDenominator = 0

  for (let i = 0; i < n; i++) {
    const xDiff = xSlice[i] - xMean
    const yDiff = ySlice[i] - yMean
    numerator += xDiff * yDiff
    xDenominator += xDiff * xDiff
    yDenominator += yDiff * yDiff
  }

  const denominator = Math.sqrt(xDenominator * yDenominator)
  if (denominator === 0) return 0

  return Number((numerator / denominator).toFixed(4))
}

/**
 * Calculate covariance matrix
 * @param {Object} symbolReturns - Object mapping symbol -> array of returns
 * @returns {Object} Covariance matrix as nested object
 */
export function calculateCovarianceMatrix(symbolReturns) {
  const symbols = Object.keys(symbolReturns)
  const matrix = {}

  for (const sym1 of symbols) {
    matrix[sym1] = {}
    for (const sym2 of symbols) {
      matrix[sym1][sym2] = covariance(symbolReturns[sym1], symbolReturns[sym2])
    }
  }

  return matrix
}

/**
 * Calculate covariance between two series
 * @param {number[]} x - First array
 * @param {number[]} y - Second array
 * @returns {number} Covariance
 */
function covariance(x, y) {
  if (!x || !y || x.length < 2 || y.length < 2) return 0

  const n = Math.min(x.length, y.length)
  const xSlice = x.slice(0, n)
  const ySlice = y.slice(0, n)

  const xMean = xSlice.reduce((a, b) => a + b, 0) / n
  const yMean = ySlice.reduce((a, b) => a + b, 0) / n

  let sum = 0
  for (let i = 0; i < n; i++) {
    sum += (xSlice[i] - xMean) * (ySlice[i] - yMean)
  }

  return sum / (n - 1)
}

/**
 * Calculate portfolio volatility given weights and covariance matrix
 * @param {Object} weights - Object mapping symbol -> weight (0-1)
 * @param {Object} covMatrix - Covariance matrix
 * @returns {number} Portfolio volatility (annualized)
 */
export function calculatePortfolioVolatility(weights, covMatrix) {
  const symbols = Object.keys(weights)
  let variance = 0

  for (const sym1 of symbols) {
    for (const sym2 of symbols) {
      const w1 = weights[sym1] || 0
      const w2 = weights[sym2] || 0
      const cov = covMatrix[sym1]?.[sym2] || 0
      variance += w1 * w2 * cov
    }
  }

  // Annualize (assuming daily returns)
  return Number((Math.sqrt(variance * 252)).toFixed(4))
}

/**
 * Calculate diversification ratio
 * Weighted average volatility / Portfolio volatility
 * Higher ratio = better diversification
 * @param {Object} weights - Object mapping symbol -> weight
 * @param {Object} symbolVolatilities - Object mapping symbol -> volatility
 * @param {number} portfolioVolatility - Portfolio volatility
 * @returns {number} Diversification ratio
 */
export function calculateDiversificationRatio(weights, symbolVolatilities, portfolioVolatility) {
  if (portfolioVolatility === 0) return 1

  let weightedVolSum = 0
  for (const [symbol, weight] of Object.entries(weights)) {
    weightedVolSum += weight * (symbolVolatilities[symbol] || 0)
  }

  return Number((weightedVolSum / portfolioVolatility).toFixed(2))
}

/**
 * Calculate concentration risk (Herfindahl-Hirschman Index)
 * @param {Object[]} positions - Array of { symbol, value } objects
 * @returns {Object} Concentration metrics
 */
export function calculateConcentrationRisk(positions) {
  if (!positions || positions.length === 0) {
    return {
      hhi: 0,
      concentrationLevel: 'none',
      topHolding: null,
      topHoldingWeight: 0,
      effectivePositions: 0
    }
  }

  const totalValue = positions.reduce((sum, p) => sum + Math.abs(p.value || 0), 0)
  if (totalValue === 0) {
    return {
      hhi: 0,
      concentrationLevel: 'none',
      topHolding: null,
      topHoldingWeight: 0,
      effectivePositions: 0
    }
  }

  // Calculate weights
  const weights = positions.map(p => ({
    symbol: p.symbol,
    weight: Math.abs(p.value || 0) / totalValue
  }))

  // Sort by weight descending
  weights.sort((a, b) => b.weight - a.weight)

  // Calculate HHI (sum of squared weights)
  const hhi = weights.reduce((sum, w) => sum + Math.pow(w.weight, 2), 0)

  // Effective number of positions (inverse of HHI)
  const effectivePositions = hhi > 0 ? 1 / hhi : 0

  // Determine concentration level
  let concentrationLevel
  if (hhi < 0.15) {
    concentrationLevel = 'low'
  } else if (hhi < 0.25) {
    concentrationLevel = 'moderate'
  } else {
    concentrationLevel = 'high'
  }

  return {
    hhi: Number(hhi.toFixed(4)),
    concentrationLevel,
    topHolding: weights[0]?.symbol || null,
    topHoldingWeight: Number(((weights[0]?.weight || 0) * 100).toFixed(1)),
    effectivePositions: Number(effectivePositions.toFixed(1))
  }
}

/**
 * Calculate marginal contribution to risk for each position
 * @param {Object} weights - Object mapping symbol -> weight
 * @param {Object} covMatrix - Covariance matrix
 * @param {number} portfolioVolatility - Portfolio volatility
 * @returns {Object} Object mapping symbol -> marginal risk contribution
 */
export function calculateMarginalRisk(weights, covMatrix, portfolioVolatility) {
  if (portfolioVolatility === 0) return {}

  const symbols = Object.keys(weights)
  const marginalRisk = {}

  for (const sym of symbols) {
    let mrc = 0
    for (const sym2 of symbols) {
      mrc += weights[sym2] * (covMatrix[sym]?.[sym2] || 0)
    }
    // Marginal contribution = weight * marginal risk / portfolio variance
    marginalRisk[sym] = Number((weights[sym] * mrc / (portfolioVolatility * portfolioVolatility) * 100).toFixed(2))
  }

  return marginalRisk
}

/**
 * Calculate portfolio Sharpe ratio
 * @param {number[]} portfolioEquity - Portfolio equity curve
 * @param {number} riskFreeRate - Annual risk-free rate
 * @returns {number} Annualized Sharpe ratio
 */
export function calculatePortfolioSharpe(portfolioEquity, riskFreeRate = 0.05) {
  if (!portfolioEquity || portfolioEquity.length < 2) return 0

  const returns = []
  for (let i = 1; i < portfolioEquity.length; i++) {
    returns.push((portfolioEquity[i] - portfolioEquity[i - 1]) / portfolioEquity[i - 1])
  }

  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
  const stdDev = standardDeviation(returns)

  if (stdDev === 0) return 0

  const dailyRiskFree = riskFreeRate / 252
  const dailySharpe = (avgReturn - dailyRiskFree) / stdDev
  const annualizedSharpe = dailySharpe * Math.sqrt(252)

  return Number(annualizedSharpe.toFixed(2))
}

/**
 * Calculate standard deviation
 * @param {number[]} values - Array of values
 * @returns {number} Standard deviation
 */
function standardDeviation(values) {
  if (!values || values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2))
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(avgSquaredDiff)
}

/**
 * Calculate beta of each asset to the portfolio
 * @param {Object} symbolReturns - Object mapping symbol -> array of returns
 * @param {number[]} portfolioReturns - Portfolio return array
 * @returns {Object} Object mapping symbol -> beta
 */
export function calculateAssetBetas(symbolReturns, portfolioReturns) {
  const betas = {}

  for (const [symbol, returns] of Object.entries(symbolReturns)) {
    const cov = covariance(returns, portfolioReturns)
    const portfolioVar = covariance(portfolioReturns, portfolioReturns)

    if (portfolioVar === 0) {
      betas[symbol] = 0
    } else {
      betas[symbol] = Number((cov / portfolioVar).toFixed(2))
    }
  }

  return betas
}

/**
 * Calculate tracking error relative to benchmark
 * @param {number[]} portfolioReturns - Portfolio returns
 * @param {number[]} benchmarkReturns - Benchmark returns
 * @returns {number} Annualized tracking error
 */
export function calculateTrackingError(portfolioReturns, benchmarkReturns) {
  if (!portfolioReturns || !benchmarkReturns) return 0

  const n = Math.min(portfolioReturns.length, benchmarkReturns.length)
  const activeReturns = []

  for (let i = 0; i < n; i++) {
    activeReturns.push(portfolioReturns[i] - benchmarkReturns[i])
  }

  const trackingError = standardDeviation(activeReturns) * Math.sqrt(252)
  return Number(trackingError.toFixed(4))
}

/**
 * Complete portfolio analysis
 * @param {Object[]} positions - Array of position objects
 * @param {Object} symbolReturns - Object mapping symbol -> returns array
 * @param {number[]} portfolioEquity - Portfolio equity curve
 * @param {Object} options - Additional options
 * @returns {Object} Complete portfolio analysis
 */
export function analyzePortfolio(positions, symbolReturns, portfolioEquity, options = {}) {
  const symbols = Object.keys(symbolReturns)

  // Calculate total portfolio value
  const totalValue = positions.reduce((sum, p) => sum + Math.abs(p.value || 0), 0)

  // Calculate weights
  const weights = {}
  for (const pos of positions) {
    weights[pos.symbol] = Math.abs(pos.value || 0) / totalValue
  }

  // Calculate individual asset volatilities
  const symbolVolatilities = {}
  for (const [symbol, returns] of Object.entries(symbolReturns)) {
    symbolVolatilities[symbol] = standardDeviation(returns) * Math.sqrt(252)
  }

  // Calculate matrices
  const correlationMatrix = calculateCorrelationMatrix(symbolReturns)
  const covarianceMatrix = calculateCovarianceMatrix(symbolReturns)

  // Calculate portfolio metrics
  const portfolioVolatility = calculatePortfolioVolatility(weights, covarianceMatrix)

  // Calculate portfolio returns
  const portfolioReturns = []
  for (let i = 1; i < portfolioEquity.length; i++) {
    portfolioReturns.push((portfolioEquity[i] - portfolioEquity[i - 1]) / portfolioEquity[i - 1])
  }

  return {
    // Position summary
    positionCount: positions.length,
    totalValue: Number(totalValue.toFixed(2)),
    weights,

    // Risk metrics
    portfolioVolatility: Number((portfolioVolatility * 100).toFixed(2)),
    diversificationRatio: calculateDiversificationRatio(weights, symbolVolatilities, portfolioVolatility),
    concentrationRisk: calculateConcentrationRisk(positions),

    // Correlation analysis
    correlationMatrix,
    avgCorrelation: calculateAverageCorrelation(correlationMatrix),

    // Risk attribution
    marginalRisk: calculateMarginalRisk(weights, covarianceMatrix, portfolioVolatility),
    assetBetas: calculateAssetBetas(symbolReturns, portfolioReturns),

    // Individual asset stats
    symbolVolatilities: Object.fromEntries(
      Object.entries(symbolVolatilities).map(([k, v]) => [k, Number((v * 100).toFixed(2))])
    ),

    // Portfolio performance
    portfolioSharpe: calculatePortfolioSharpe(portfolioEquity, options.riskFreeRate),

    // Benchmark comparison (if provided)
    trackingError: options.benchmarkReturns
      ? calculateTrackingError(portfolioReturns, options.benchmarkReturns)
      : null
  }
}

/**
 * Calculate average correlation across all pairs
 * @param {Object} correlationMatrix - Correlation matrix
 * @returns {number} Average correlation
 */
function calculateAverageCorrelation(correlationMatrix) {
  const symbols = Object.keys(correlationMatrix)
  if (symbols.length < 2) return 0

  let sum = 0
  let count = 0

  for (let i = 0; i < symbols.length; i++) {
    for (let j = i + 1; j < symbols.length; j++) {
      sum += correlationMatrix[symbols[i]][symbols[j]]
      count++
    }
  }

  return count > 0 ? Number((sum / count).toFixed(2)) : 0
}

/**
 * Generate portfolio context for strategy execution
 * Used during backtesting to provide portfolio-level info to strategies
 * @param {number} portfolioValue - Current portfolio value
 * @param {Map} positions - Map of symbol -> position object
 * @param {Object} symbolPrices - Current prices for each symbol
 * @returns {Object} Portfolio context
 */
export function generatePortfolioContext(portfolioValue, positions, symbolPrices) {
  const positionsList = []

  for (const [symbol, pos] of positions.entries()) {
    const price = symbolPrices[symbol] || 0
    const value = pos.shares * price

    positionsList.push({
      symbol,
      shares: pos.shares,
      avgCost: pos.avgCost,
      currentPrice: price,
      value,
      weight: portfolioValue > 0 ? value / portfolioValue : 0,
      unrealizedPnl: value - (pos.shares * pos.avgCost),
      unrealizedPnlPercent: pos.avgCost > 0 ? ((price - pos.avgCost) / pos.avgCost) * 100 : 0
    })
  }

  return {
    totalValue: portfolioValue,
    cash: portfolioValue - positionsList.reduce((sum, p) => sum + p.value, 0),
    positions: positionsList,
    positionCount: positionsList.length,
    largestPosition: positionsList.sort((a, b) => b.value - a.value)[0] || null,
    totalUnrealizedPnl: positionsList.reduce((sum, p) => sum + p.unrealizedPnl, 0)
  }
}
