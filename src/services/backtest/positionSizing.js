/**
 * Position Sizing Module
 * Implements various position sizing methods for backtesting
 */

/**
 * Position sizing method identifiers
 */
export const POSITION_SIZING_METHODS = {
  FIXED_PERCENT: 'fixed_percent',
  KELLY_CRITERION: 'kelly',
  FIXED_FRACTIONAL: 'fixed_fractional',
  VOLATILITY_BASED: 'volatility',
  EQUAL_WEIGHT: 'equal_weight'
}

/**
 * Position sizing method configurations
 */
export const POSITION_SIZING_CONFIG = {
  [POSITION_SIZING_METHODS.FIXED_PERCENT]: {
    name: 'Fixed Percentage',
    description: 'Allocate a fixed percentage of portfolio to each position',
    defaultParams: { percentage: 95 },
    params: [
      { key: 'percentage', label: 'Portfolio %', min: 1, max: 100, step: 1, default: 95 }
    ]
  },
  [POSITION_SIZING_METHODS.KELLY_CRITERION]: {
    name: 'Kelly Criterion',
    description: 'Optimal position size based on win rate and payoff ratio',
    defaultParams: { fraction: 0.5, maxPercent: 25 },
    params: [
      { key: 'fraction', label: 'Kelly Fraction', min: 0.1, max: 1, step: 0.1, default: 0.5 },
      { key: 'maxPercent', label: 'Max Position %', min: 5, max: 50, step: 5, default: 25 }
    ]
  },
  [POSITION_SIZING_METHODS.FIXED_FRACTIONAL]: {
    name: 'Fixed Fractional',
    description: 'Risk a fixed percentage of portfolio per trade',
    defaultParams: { riskPercent: 2, stopLossPercent: 5 },
    params: [
      { key: 'riskPercent', label: 'Risk %', min: 0.5, max: 10, step: 0.5, default: 2 },
      { key: 'stopLossPercent', label: 'Stop Loss %', min: 1, max: 20, step: 1, default: 5 }
    ]
  },
  [POSITION_SIZING_METHODS.VOLATILITY_BASED]: {
    name: 'Volatility-Based',
    description: 'Size positions inversely to volatility (ATR)',
    defaultParams: { targetRisk: 2, atrMultiple: 2 },
    params: [
      { key: 'targetRisk', label: 'Target Risk %', min: 0.5, max: 5, step: 0.5, default: 2 },
      { key: 'atrMultiple', label: 'ATR Multiple', min: 1, max: 5, step: 0.5, default: 2 }
    ]
  },
  [POSITION_SIZING_METHODS.EQUAL_WEIGHT]: {
    name: 'Equal Weight',
    description: 'Divide portfolio equally among all positions',
    defaultParams: { maxPositions: 5 },
    params: [
      { key: 'maxPositions', label: 'Max Positions', min: 1, max: 20, step: 1, default: 5 }
    ]
  }
}

/**
 * Calculate Kelly Criterion optimal position size
 * Formula: f* = (bp - q) / b
 * Where: b = win/loss ratio, p = probability of win, q = probability of loss
 *
 * @param {Object} params - Parameters for Kelly calculation
 * @param {number} params.winRate - Historical win rate (0-100)
 * @param {number} params.avgWin - Average winning trade amount
 * @param {number} params.avgLoss - Average losing trade amount (positive value)
 * @param {number} params.fraction - Fraction of Kelly to use (0-1, typically 0.5)
 * @param {number} params.maxPercent - Maximum position size percentage
 * @returns {number} Optimal position size as fraction of portfolio (0-1)
 */
export function kellyPositionSize({ winRate, avgWin, avgLoss, fraction = 0.5, maxPercent = 25 }) {
  // Convert win rate to probability
  const p = winRate / 100
  const q = 1 - p

  // Edge cases
  if (p === 0 || avgLoss === 0) return 0
  if (p === 1) return maxPercent / 100

  // Win/loss ratio (b in Kelly formula)
  const b = Math.abs(avgWin / avgLoss)

  // Kelly formula: f* = (bp - q) / b
  const kellyFraction = (b * p - q) / b

  // Apply fractional Kelly (half-Kelly is common for reduced volatility)
  const adjustedKelly = kellyFraction * fraction

  // Clamp between 0 and maxPercent
  return Math.max(0, Math.min(adjustedKelly, maxPercent / 100))
}

/**
 * Calculate fixed fractional position size
 * Position size is determined by risking a fixed percentage per trade
 *
 * @param {Object} params - Parameters for calculation
 * @param {number} params.portfolioValue - Current portfolio value
 * @param {number} params.riskPercent - Percentage of portfolio to risk (e.g., 2%)
 * @param {number} params.stopLossPercent - Stop loss distance as percentage
 * @param {number} params.price - Current asset price
 * @returns {number} Number of shares to buy
 */
export function fixedFractionalSize({ portfolioValue, riskPercent, stopLossPercent, price }) {
  if (stopLossPercent === 0 || price === 0) return 0

  // Dollar risk per trade
  const riskAmount = portfolioValue * (riskPercent / 100)

  // Risk per share (stop loss distance in dollars)
  const riskPerShare = price * (stopLossPercent / 100)

  // Position size = risk amount / risk per share
  const shares = Math.floor(riskAmount / riskPerShare)

  return shares
}

/**
 * Calculate volatility-based position size using ATR
 * Higher volatility = smaller position, lower volatility = larger position
 *
 * @param {Object} params - Parameters for calculation
 * @param {number} params.portfolioValue - Current portfolio value
 * @param {number} params.atr - Current Average True Range value
 * @param {number} params.targetRisk - Target risk percentage (e.g., 2%)
 * @param {number} params.atrMultiple - ATR multiple for stop distance
 * @param {number} params.price - Current asset price
 * @returns {number} Number of shares to buy
 */
export function volatilityBasedSize({ portfolioValue, atr, targetRisk, atrMultiple, price }) {
  if (!atr || atr === 0 || price === 0) {
    // Fallback to fixed percentage if no ATR available
    return Math.floor((portfolioValue * 0.95) / price)
  }

  // Dollar risk per trade
  const riskAmount = portfolioValue * (targetRisk / 100)

  // Risk per share using ATR-based stop
  const riskPerShare = atr * atrMultiple

  // Position size
  const shares = Math.floor(riskAmount / riskPerShare)

  return shares
}

/**
 * Calculate equal weight position size
 * Divides portfolio equally among maximum number of positions
 *
 * @param {Object} params - Parameters for calculation
 * @param {number} params.portfolioValue - Current portfolio value
 * @param {number} params.maxPositions - Maximum number of positions to hold
 * @param {number} params.currentPositions - Number of current open positions
 * @param {number} params.price - Current asset price
 * @returns {number} Number of shares to buy
 */
export function equalWeightSize({ portfolioValue, maxPositions, currentPositions, price }) {
  if (price === 0) return 0

  // Available slots
  const availableSlots = maxPositions - currentPositions
  if (availableSlots <= 0) return 0

  // Equal allocation per position
  const allocationPerPosition = portfolioValue / maxPositions

  // Number of shares
  const shares = Math.floor(allocationPerPosition / price)

  return shares
}

/**
 * Calculate fixed percentage position size
 *
 * @param {Object} params - Parameters for calculation
 * @param {number} params.portfolioValue - Current portfolio value
 * @param {number} params.percentage - Percentage of portfolio to allocate
 * @param {number} params.price - Current asset price
 * @returns {number} Number of shares to buy
 */
export function fixedPercentSize({ portfolioValue, percentage, price }) {
  if (price === 0) return 0

  const allocation = portfolioValue * (percentage / 100)
  return Math.floor(allocation / price)
}

/**
 * Main position sizing calculator
 * Dispatches to appropriate sizing method based on configuration
 *
 * @param {string} method - Position sizing method identifier
 * @param {Object} params - Parameters for the sizing method
 * @returns {number} Number of shares to buy
 */
export function calculatePositionSize(method, params) {
  switch (method) {
    case POSITION_SIZING_METHODS.KELLY_CRITERION:
      // For Kelly, we return the fraction and calculate shares separately
      const kellyFraction = kellyPositionSize({
        winRate: params.winRate || 50,
        avgWin: params.avgWin || 100,
        avgLoss: Math.abs(params.avgLoss || 100),
        fraction: params.fraction || 0.5,
        maxPercent: params.maxPercent || 25
      })
      return Math.floor((params.portfolioValue * kellyFraction) / params.price)

    case POSITION_SIZING_METHODS.FIXED_FRACTIONAL:
      return fixedFractionalSize({
        portfolioValue: params.portfolioValue,
        riskPercent: params.riskPercent || 2,
        stopLossPercent: params.stopLossPercent || 5,
        price: params.price
      })

    case POSITION_SIZING_METHODS.VOLATILITY_BASED:
      return volatilityBasedSize({
        portfolioValue: params.portfolioValue,
        atr: params.atr,
        targetRisk: params.targetRisk || 2,
        atrMultiple: params.atrMultiple || 2,
        price: params.price
      })

    case POSITION_SIZING_METHODS.EQUAL_WEIGHT:
      return equalWeightSize({
        portfolioValue: params.portfolioValue,
        maxPositions: params.maxPositions || 5,
        currentPositions: params.currentPositions || 0,
        price: params.price
      })

    case POSITION_SIZING_METHODS.FIXED_PERCENT:
    default:
      return fixedPercentSize({
        portfolioValue: params.portfolioValue,
        percentage: params.percentage || 95,
        price: params.price
      })
  }
}

/**
 * Calculate position value as percentage of portfolio
 * Utility function for display
 *
 * @param {number} shares - Number of shares
 * @param {number} price - Price per share
 * @param {number} portfolioValue - Total portfolio value
 * @returns {number} Position percentage
 */
export function positionPercentage(shares, price, portfolioValue) {
  if (portfolioValue === 0) return 0
  return ((shares * price) / portfolioValue) * 100
}

/**
 * Validate position sizing parameters
 *
 * @param {string} method - Position sizing method
 * @param {Object} params - Parameters to validate
 * @returns {Object} { valid: boolean, errors: string[] }
 */
export function validatePositionSizingParams(method, params) {
  const errors = []
  const config = POSITION_SIZING_CONFIG[method]

  if (!config) {
    return { valid: false, errors: ['Invalid position sizing method'] }
  }

  for (const param of config.params) {
    const value = params[param.key]
    if (value === undefined || value === null) {
      errors.push(`${param.label} is required`)
    } else if (value < param.min || value > param.max) {
      errors.push(`${param.label} must be between ${param.min} and ${param.max}`)
    }
  }

  return { valid: errors.length === 0, errors }
}

/**
 * Get default parameters for a position sizing method
 *
 * @param {string} method - Position sizing method
 * @returns {Object} Default parameters
 */
export function getDefaultParams(method) {
  const config = POSITION_SIZING_CONFIG[method]
  return config ? { ...config.defaultParams } : { percentage: 95 }
}
