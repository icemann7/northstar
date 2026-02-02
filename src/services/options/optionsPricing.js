/**
 * Options Pricing Service
 *
 * Implements Black-Scholes model and Greeks calculations for options pricing.
 * Supports both European call and put options.
 */

/**
 * Standard normal cumulative distribution function
 * Uses Abramowitz and Stegun approximation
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
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)

  return 0.5 * (1.0 + sign * y)
}

/**
 * Standard normal probability density function
 */
function normalPDF(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)
}

/**
 * Calculate d1 and d2 for Black-Scholes formula
 */
function calculateD1D2(S, K, T, r, sigma, q = 0) {
  const sqrtT = Math.sqrt(T)
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrtT)
  const d2 = d1 - sigma * sqrtT
  return { d1, d2 }
}

/**
 * Black-Scholes option pricing
 *
 * @param {string} type - 'call' or 'put'
 * @param {number} S - Current stock price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration (years)
 * @param {number} r - Risk-free interest rate (annual)
 * @param {number} sigma - Volatility (annual)
 * @param {number} q - Dividend yield (annual, default 0)
 * @returns {number} Option price
 */
export function blackScholes(type, S, K, T, r, sigma, q = 0) {
  if (T <= 0) {
    // At or past expiration
    if (type === 'call') {
      return Math.max(0, S - K)
    } else {
      return Math.max(0, K - S)
    }
  }

  const { d1, d2 } = calculateD1D2(S, K, T, r, sigma, q)

  if (type === 'call') {
    return S * Math.exp(-q * T) * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2)
  } else {
    return K * Math.exp(-r * T) * normalCDF(-d2) - S * Math.exp(-q * T) * normalCDF(-d1)
  }
}

/**
 * Calculate all Greeks for an option
 *
 * @param {string} type - 'call' or 'put'
 * @param {number} S - Current stock price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration (years)
 * @param {number} r - Risk-free interest rate
 * @param {number} sigma - Volatility
 * @param {number} q - Dividend yield
 * @returns {Object} Greeks object with delta, gamma, theta, vega, rho
 */
export function calculateGreeks(type, S, K, T, r, sigma, q = 0) {
  if (T <= 0) {
    // At expiration, most Greeks are 0 or undefined
    const isITM = type === 'call' ? S > K : S < K
    return {
      delta: isITM ? (type === 'call' ? 1 : -1) : 0,
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0
    }
  }

  const { d1, d2 } = calculateD1D2(S, K, T, r, sigma, q)
  const sqrtT = Math.sqrt(T)
  const expQT = Math.exp(-q * T)
  const expRT = Math.exp(-r * T)
  const pdf_d1 = normalPDF(d1)

  // Delta: Rate of change of option price with respect to underlying
  let delta
  if (type === 'call') {
    delta = expQT * normalCDF(d1)
  } else {
    delta = -expQT * normalCDF(-d1)
  }

  // Gamma: Rate of change of delta with respect to underlying
  // Same for calls and puts
  const gamma = (expQT * pdf_d1) / (S * sigma * sqrtT)

  // Theta: Rate of change of option price with respect to time
  // Expressed as daily decay (divide by 365)
  let theta
  const commonTheta = -(S * sigma * expQT * pdf_d1) / (2 * sqrtT)
  if (type === 'call') {
    theta = commonTheta - r * K * expRT * normalCDF(d2) + q * S * expQT * normalCDF(d1)
  } else {
    theta = commonTheta + r * K * expRT * normalCDF(-d2) - q * S * expQT * normalCDF(-d1)
  }
  theta = theta / 365 // Convert to daily

  // Vega: Rate of change of option price with respect to volatility
  // Expressed per 1% change in volatility
  const vega = (S * expQT * pdf_d1 * sqrtT) / 100

  // Rho: Rate of change of option price with respect to interest rate
  // Expressed per 1% change in rate
  let rho
  if (type === 'call') {
    rho = (K * T * expRT * normalCDF(d2)) / 100
  } else {
    rho = (-K * T * expRT * normalCDF(-d2)) / 100
  }

  return {
    delta: Number(delta.toFixed(4)),
    gamma: Number(gamma.toFixed(6)),
    theta: Number(theta.toFixed(4)),
    vega: Number(vega.toFixed(4)),
    rho: Number(rho.toFixed(4))
  }
}

/**
 * Calculate implied volatility using Newton-Raphson method
 *
 * @param {string} type - 'call' or 'put'
 * @param {number} marketPrice - Observed market price
 * @param {number} S - Current stock price
 * @param {number} K - Strike price
 * @param {number} T - Time to expiration
 * @param {number} r - Risk-free rate
 * @param {number} q - Dividend yield
 * @param {number} initialGuess - Starting volatility guess
 * @param {number} tolerance - Convergence tolerance
 * @param {number} maxIterations - Maximum iterations
 * @returns {number|null} Implied volatility or null if not converged
 */
export function impliedVolatility(
  type,
  marketPrice,
  S,
  K,
  T,
  r,
  q = 0,
  initialGuess = 0.3,
  tolerance = 0.0001,
  maxIterations = 100
) {
  if (T <= 0) return null

  let sigma = initialGuess

  for (let i = 0; i < maxIterations; i++) {
    const price = blackScholes(type, S, K, T, r, sigma, q)
    const diff = price - marketPrice

    if (Math.abs(diff) < tolerance) {
      return sigma
    }

    // Vega for Newton-Raphson step
    const { d1 } = calculateD1D2(S, K, T, r, sigma, q)
    const vega = S * Math.exp(-q * T) * normalPDF(d1) * Math.sqrt(T)

    if (vega < 0.0001) {
      // Vega too small, can't converge reliably
      break
    }

    sigma = sigma - diff / vega

    // Bound sigma to reasonable range
    if (sigma < 0.01) sigma = 0.01
    if (sigma > 5) sigma = 5
  }

  return null // Did not converge
}

/**
 * Calculate option P&L at expiration
 *
 * @param {string} type - 'call' or 'put'
 * @param {string} position - 'long' or 'short'
 * @param {number} K - Strike price
 * @param {number} premium - Premium paid/received
 * @param {number} priceAtExpiry - Underlying price at expiration
 * @param {number} contracts - Number of contracts (each = 100 shares)
 * @returns {number} P&L
 */
export function calculatePnL(type, position, K, premium, priceAtExpiry, contracts = 1) {
  let intrinsicValue
  if (type === 'call') {
    intrinsicValue = Math.max(0, priceAtExpiry - K)
  } else {
    intrinsicValue = Math.max(0, K - priceAtExpiry)
  }

  const multiplier = contracts * 100 // Each contract = 100 shares

  if (position === 'long') {
    return (intrinsicValue - premium) * multiplier
  } else {
    return (premium - intrinsicValue) * multiplier
  }
}

/**
 * Generate P&L diagram data points
 *
 * @param {Array} legs - Array of option legs
 * @param {number} currentPrice - Current underlying price
 * @param {number} rangePercent - Price range to display (default 30%)
 * @param {number} numPoints - Number of data points
 * @returns {Array} Array of {price, pnl} objects
 */
export function generatePnLDiagram(legs, currentPrice, rangePercent = 0.3, numPoints = 100) {
  const minPrice = currentPrice * (1 - rangePercent)
  const maxPrice = currentPrice * (1 + rangePercent)
  const step = (maxPrice - minPrice) / (numPoints - 1)

  const points = []

  for (let i = 0; i < numPoints; i++) {
    const price = minPrice + i * step
    let totalPnL = 0

    for (const leg of legs) {
      const pnl = calculatePnL(
        leg.type,
        leg.position,
        leg.strike,
        leg.premium,
        price,
        leg.contracts || 1
      )
      totalPnL += pnl
    }

    points.push({
      price: Number(price.toFixed(2)),
      pnl: Number(totalPnL.toFixed(2))
    })
  }

  return points
}

/**
 * Calculate breakeven points for an options position
 *
 * @param {Array} legs - Array of option legs
 * @param {number} currentPrice - Current underlying price
 * @returns {Array} Array of breakeven prices
 */
export function calculateBreakevens(legs, currentPrice) {
  const pnlDiagram = generatePnLDiagram(legs, currentPrice, 0.5, 500)
  const breakevens = []

  for (let i = 1; i < pnlDiagram.length; i++) {
    const prev = pnlDiagram[i - 1]
    const curr = pnlDiagram[i]

    // Check for sign change (crossing zero)
    if ((prev.pnl <= 0 && curr.pnl >= 0) || (prev.pnl >= 0 && curr.pnl <= 0)) {
      // Linear interpolation to find exact breakeven
      const ratio = Math.abs(prev.pnl) / (Math.abs(prev.pnl) + Math.abs(curr.pnl))
      const breakeven = prev.price + ratio * (curr.price - prev.price)
      breakevens.push(Number(breakeven.toFixed(2)))
    }
  }

  return breakevens
}

/**
 * Calculate max profit and max loss for a position
 *
 * @param {Array} legs - Array of option legs
 * @param {number} currentPrice - Current underlying price
 * @returns {Object} {maxProfit, maxLoss, maxProfitPrice, maxLossPrice}
 */
export function calculateMaxProfitLoss(legs, currentPrice) {
  const pnlDiagram = generatePnLDiagram(legs, currentPrice, 0.8, 1000)

  let maxProfit = -Infinity
  let maxLoss = Infinity
  let maxProfitPrice = 0
  let maxLossPrice = 0

  for (const point of pnlDiagram) {
    if (point.pnl > maxProfit) {
      maxProfit = point.pnl
      maxProfitPrice = point.price
    }
    if (point.pnl < maxLoss) {
      maxLoss = point.pnl
      maxLossPrice = point.price
    }
  }

  // Check for unlimited profit/loss (extrapolate beyond range)
  const firstPoint = pnlDiagram[0]
  const lastPoint = pnlDiagram[pnlDiagram.length - 1]
  const secondToLast = pnlDiagram[pnlDiagram.length - 2]

  // If P&L is increasing at upper bound, profit may be unlimited
  if (lastPoint.pnl > secondToLast.pnl && lastPoint.pnl === maxProfit) {
    maxProfit = Infinity
  }

  // If P&L is decreasing at bounds, loss may be unlimited
  if (firstPoint.pnl === maxLoss && firstPoint.pnl < pnlDiagram[1].pnl) {
    // Check if this is really unlimited (naked short call, etc.)
    const hasNakedShortCall = legs.some(l => l.type === 'call' && l.position === 'short')
    if (hasNakedShortCall) {
      maxLoss = -Infinity
    }
  }

  return {
    maxProfit: maxProfit === Infinity ? 'Unlimited' : Number(maxProfit.toFixed(2)),
    maxLoss: maxLoss === -Infinity ? 'Unlimited' : Number(maxLoss.toFixed(2)),
    maxProfitPrice,
    maxLossPrice
  }
}

/**
 * Pre-defined option strategy templates
 */
export const OPTION_STRATEGIES = {
  // Single leg
  LONG_CALL: {
    name: 'Long Call',
    description: 'Bullish bet with limited risk',
    legs: (strike, premium) => [
      { type: 'call', position: 'long', strike, premium, contracts: 1 }
    ],
    outlook: 'bullish',
    riskProfile: 'defined'
  },
  LONG_PUT: {
    name: 'Long Put',
    description: 'Bearish bet with limited risk',
    legs: (strike, premium) => [
      { type: 'put', position: 'long', strike, premium, contracts: 1 }
    ],
    outlook: 'bearish',
    riskProfile: 'defined'
  },
  COVERED_CALL: {
    name: 'Covered Call',
    description: 'Income generation on stock holding',
    legs: (strike, premium, stockPrice) => [
      { type: 'call', position: 'short', strike, premium, contracts: 1 },
      { type: 'stock', position: 'long', price: stockPrice, shares: 100 }
    ],
    outlook: 'neutral-bullish',
    riskProfile: 'stock'
  },
  PROTECTIVE_PUT: {
    name: 'Protective Put',
    description: 'Downside protection for stock holding',
    legs: (strike, premium, stockPrice) => [
      { type: 'put', position: 'long', strike, premium, contracts: 1 },
      { type: 'stock', position: 'long', price: stockPrice, shares: 100 }
    ],
    outlook: 'bullish',
    riskProfile: 'defined'
  },

  // Spreads
  BULL_CALL_SPREAD: {
    name: 'Bull Call Spread',
    description: 'Limited risk bullish bet',
    legs: (lowStrike, highStrike, lowPremium, highPremium) => [
      { type: 'call', position: 'long', strike: lowStrike, premium: lowPremium, contracts: 1 },
      { type: 'call', position: 'short', strike: highStrike, premium: highPremium, contracts: 1 }
    ],
    outlook: 'bullish',
    riskProfile: 'defined'
  },
  BEAR_PUT_SPREAD: {
    name: 'Bear Put Spread',
    description: 'Limited risk bearish bet',
    legs: (highStrike, lowStrike, highPremium, lowPremium) => [
      { type: 'put', position: 'long', strike: highStrike, premium: highPremium, contracts: 1 },
      { type: 'put', position: 'short', strike: lowStrike, premium: lowPremium, contracts: 1 }
    ],
    outlook: 'bearish',
    riskProfile: 'defined'
  },

  // Volatility plays
  LONG_STRADDLE: {
    name: 'Long Straddle',
    description: 'Bet on high volatility in either direction',
    legs: (strike, callPremium, putPremium) => [
      { type: 'call', position: 'long', strike, premium: callPremium, contracts: 1 },
      { type: 'put', position: 'long', strike, premium: putPremium, contracts: 1 }
    ],
    outlook: 'volatile',
    riskProfile: 'defined'
  },
  LONG_STRANGLE: {
    name: 'Long Strangle',
    description: 'Cheaper volatility bet with wider strikes',
    legs: (callStrike, putStrike, callPremium, putPremium) => [
      { type: 'call', position: 'long', strike: callStrike, premium: callPremium, contracts: 1 },
      { type: 'put', position: 'long', strike: putStrike, premium: putPremium, contracts: 1 }
    ],
    outlook: 'volatile',
    riskProfile: 'defined'
  },
  IRON_CONDOR: {
    name: 'Iron Condor',
    description: 'Profit from low volatility / range-bound market',
    legs: (putLow, putHigh, callLow, callHigh, premiums) => [
      { type: 'put', position: 'long', strike: putLow, premium: premiums.putLow, contracts: 1 },
      { type: 'put', position: 'short', strike: putHigh, premium: premiums.putHigh, contracts: 1 },
      { type: 'call', position: 'short', strike: callLow, premium: premiums.callLow, contracts: 1 },
      { type: 'call', position: 'long', strike: callHigh, premium: premiums.callHigh, contracts: 1 }
    ],
    outlook: 'neutral',
    riskProfile: 'defined'
  },
  BUTTERFLY: {
    name: 'Butterfly Spread',
    description: 'Profit if price stays near middle strike',
    legs: (lowStrike, midStrike, highStrike, premiums) => [
      { type: 'call', position: 'long', strike: lowStrike, premium: premiums.low, contracts: 1 },
      { type: 'call', position: 'short', strike: midStrike, premium: premiums.mid, contracts: 2 },
      { type: 'call', position: 'long', strike: highStrike, premium: premiums.high, contracts: 1 }
    ],
    outlook: 'neutral',
    riskProfile: 'defined'
  }
}

/**
 * Days until expiration from date string
 */
export function daysToExpiration(expirationDate) {
  const expiry = new Date(expirationDate)
  const today = new Date()
  const diffMs = expiry - today
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
}

/**
 * Convert days to years for Black-Scholes
 */
export function daysToYears(days) {
  return days / 365
}

/**
 * Analyze an options position
 *
 * @param {Array} legs - Option legs
 * @param {number} currentPrice - Current underlying price
 * @param {number} daysToExp - Days to expiration
 * @param {number} volatility - Implied volatility
 * @param {number} riskFreeRate - Risk-free rate
 * @returns {Object} Position analysis
 */
export function analyzePosition(legs, currentPrice, daysToExp, volatility, riskFreeRate = 0.05) {
  const T = daysToYears(daysToExp)
  const breakevens = calculateBreakevens(legs, currentPrice)
  const { maxProfit, maxLoss, maxProfitPrice, maxLossPrice } = calculateMaxProfitLoss(legs, currentPrice)

  // Calculate total Greeks
  let totalDelta = 0
  let totalGamma = 0
  let totalTheta = 0
  let totalVega = 0

  for (const leg of legs) {
    if (leg.type === 'stock') continue

    const greeks = calculateGreeks(leg.type, currentPrice, leg.strike, T, riskFreeRate, volatility)
    const multiplier = (leg.position === 'long' ? 1 : -1) * (leg.contracts || 1)

    totalDelta += greeks.delta * multiplier * 100 // Per share
    totalGamma += greeks.gamma * multiplier * 100
    totalTheta += greeks.theta * multiplier * 100
    totalVega += greeks.vega * multiplier * 100
  }

  // Calculate current position value
  let positionValue = 0
  for (const leg of legs) {
    if (leg.type === 'stock') continue

    const price = blackScholes(leg.type, currentPrice, leg.strike, T, riskFreeRate, volatility)
    const multiplier = (leg.position === 'long' ? 1 : -1) * (leg.contracts || 1) * 100
    positionValue += price * multiplier
  }

  // Calculate net premium paid/received
  let netPremium = 0
  for (const leg of legs) {
    if (leg.type === 'stock') continue
    const multiplier = (leg.position === 'long' ? -1 : 1) * (leg.contracts || 1) * 100
    netPremium += leg.premium * multiplier
  }

  return {
    breakevens,
    maxProfit,
    maxLoss,
    maxProfitPrice,
    maxLossPrice,
    netPremium: Number(netPremium.toFixed(2)),
    positionValue: Number(positionValue.toFixed(2)),
    unrealizedPnL: Number((positionValue + netPremium).toFixed(2)),
    greeks: {
      delta: Number(totalDelta.toFixed(2)),
      gamma: Number(totalGamma.toFixed(4)),
      theta: Number(totalTheta.toFixed(2)),
      vega: Number(totalVega.toFixed(2))
    },
    daysToExpiration: daysToExp,
    timeValue: T
  }
}

export default {
  blackScholes,
  calculateGreeks,
  impliedVolatility,
  calculatePnL,
  generatePnLDiagram,
  calculateBreakevens,
  calculateMaxProfitLoss,
  analyzePosition,
  daysToExpiration,
  daysToYears,
  OPTION_STRATEGIES
}
