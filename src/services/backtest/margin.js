/**
 * Margin and Leverage Service
 * Handles margin trading calculations, margin calls, and leverage limits
 */

/**
 * Margin account types
 */
export const MARGIN_ACCOUNT_TYPES = {
  CASH: 'cash',           // No margin, 1:1 only
  REG_T: 'reg_t',         // Regulation T margin (2:1 overnight)
  PORTFOLIO: 'portfolio', // Portfolio margin (up to 6.67:1)
  FUTURES: 'futures',     // Futures-style leverage (up to 20:1)
  CRYPTO: 'crypto'        // Crypto exchange leverage (up to 100:1)
}

/**
 * Margin configuration for different account types
 */
export const MARGIN_CONFIG = {
  [MARGIN_ACCOUNT_TYPES.CASH]: {
    name: 'Cash Account',
    description: 'No margin, no leverage. Only trade with available cash.',
    maxLeverage: 1,
    initialMarginRequirement: 1.0,    // 100% of position value required
    maintenanceMarginRequirement: 1.0,
    overnightRequirement: 1.0,
    interestRate: 0,                  // No borrowing
    allowShorts: false
  },
  [MARGIN_ACCOUNT_TYPES.REG_T]: {
    name: 'Regulation T Margin',
    description: 'Standard US brokerage margin. 2:1 leverage overnight, up to 4:1 intraday.',
    maxLeverage: 2,
    intradayLeverage: 4,              // For pattern day traders
    initialMarginRequirement: 0.5,    // 50% initial margin
    maintenanceMarginRequirement: 0.25, // 25% maintenance margin
    overnightRequirement: 0.5,        // 50% overnight requirement
    interestRate: 0.08,               // 8% annual margin interest
    allowShorts: true,
    shortRebate: 0.02                 // 2% rebate on short proceeds (simplified)
  },
  [MARGIN_ACCOUNT_TYPES.PORTFOLIO]: {
    name: 'Portfolio Margin',
    description: 'Risk-based margin for sophisticated traders. Up to 6.67:1 leverage.',
    maxLeverage: 6.67,
    initialMarginRequirement: 0.15,   // 15% initial margin
    maintenanceMarginRequirement: 0.12, // 12% maintenance margin
    overnightRequirement: 0.15,
    interestRate: 0.065,              // 6.5% annual (typically lower for PM accounts)
    allowShorts: true,
    shortRebate: 0.025,
    concentrationLimits: true,        // Position size limits
    stressTestRequired: true
  },
  [MARGIN_ACCOUNT_TYPES.FUTURES]: {
    name: 'Futures Margin',
    description: 'Futures-style leverage with daily settlement. Up to 20:1 leverage.',
    maxLeverage: 20,
    initialMarginRequirement: 0.05,   // 5% initial margin
    maintenanceMarginRequirement: 0.03, // 3% maintenance margin
    overnightRequirement: 0.05,
    interestRate: 0,                  // No interest (futures are contracts)
    allowShorts: true,
    markToMarket: true                // Daily settlement
  },
  [MARGIN_ACCOUNT_TYPES.CRYPTO]: {
    name: 'Crypto Exchange Margin',
    description: 'Crypto-style leverage. High risk, up to 100:1 leverage.',
    maxLeverage: 100,
    initialMarginRequirement: 0.01,   // 1% initial margin for 100x
    maintenanceMarginRequirement: 0.005, // 0.5% maintenance (liquidation threshold)
    overnightRequirement: 0.01,
    interestRate: 0.0003,             // ~0.03% daily funding rate
    fundingInterval: 8,               // Hours between funding
    allowShorts: true,
    liquidationPenalty: 0.005         // 0.5% liquidation fee
  }
}

/**
 * Create a margin account state
 * @param {string} accountType - Type of margin account
 * @param {number} equity - Starting equity/capital
 * @param {Object} customConfig - Optional custom configuration
 * @returns {Object} Margin account state
 */
export function createMarginAccount(accountType, equity, customConfig = {}) {
  const baseConfig = MARGIN_CONFIG[accountType] || MARGIN_CONFIG[MARGIN_ACCOUNT_TYPES.CASH]

  return {
    type: accountType,
    config: { ...baseConfig, ...customConfig },
    equity: equity,
    cash: equity,
    marginUsed: 0,
    borrowedAmount: 0,
    shortProceeds: 0,
    accruedInterest: 0,
    unrealizedPnL: 0,
    marginCallLevel: null,
    liquidationLevel: null,
    lastSettlementDate: null
  }
}

/**
 * Calculate buying power based on margin account
 * @param {Object} marginAccount - Margin account state
 * @returns {number} Available buying power
 */
export function calculateBuyingPower(marginAccount) {
  const { config, equity, marginUsed, cash, unrealizedPnL } = marginAccount

  // Current portfolio value
  const portfolioValue = equity + unrealizedPnL

  // Available margin
  const availableMargin = portfolioValue - marginUsed

  // Buying power = available margin / initial margin requirement
  const buyingPower = availableMargin / config.initialMarginRequirement

  return Math.max(0, buyingPower)
}

/**
 * Calculate margin requirement for a position
 * @param {number} positionValue - Absolute value of position
 * @param {Object} config - Margin configuration
 * @param {boolean} isInitial - Whether this is initial or maintenance margin
 * @returns {number} Required margin
 */
export function calculateMarginRequirement(positionValue, config, isInitial = true) {
  const requirement = isInitial
    ? config.initialMarginRequirement
    : config.maintenanceMarginRequirement

  return positionValue * requirement
}

/**
 * Calculate leverage ratio
 * @param {number} positionValue - Total position value (sum of abs values)
 * @param {number} equity - Account equity
 * @returns {number} Current leverage ratio
 */
export function calculateLeverage(positionValue, equity) {
  if (equity <= 0) return Infinity
  return positionValue / equity
}

/**
 * Check if a trade would violate margin requirements
 * @param {Object} marginAccount - Current margin account state
 * @param {Object} trade - Proposed trade
 * @param {number} currentPrice - Current price of the asset
 * @returns {Object} { allowed: boolean, reason: string, newMarginUsed: number }
 */
export function validateTradeMargin(marginAccount, trade, currentPrice) {
  const { config, equity, marginUsed, unrealizedPnL } = marginAccount
  const { action, quantity } = trade

  const tradeValue = quantity * currentPrice
  const tradeMarginRequired = calculateMarginRequirement(tradeValue, config, true)

  // Current portfolio value
  const portfolioValue = equity + unrealizedPnL

  // Check for opening positions
  if (action === 'buy' || action === 'short') {
    const newMarginUsed = marginUsed + tradeMarginRequired
    const newLeverage = (marginUsed + tradeValue) / portfolioValue

    // Check leverage limit
    if (newLeverage > config.maxLeverage) {
      return {
        allowed: false,
        reason: `Leverage limit exceeded. Current: ${newLeverage.toFixed(2)}x, Max: ${config.maxLeverage}x`,
        newMarginUsed
      }
    }

    // Check if enough margin available
    const availableMargin = portfolioValue - marginUsed
    if (tradeMarginRequired > availableMargin) {
      return {
        allowed: false,
        reason: `Insufficient margin. Required: $${tradeMarginRequired.toFixed(2)}, Available: $${availableMargin.toFixed(2)}`,
        newMarginUsed
      }
    }

    // Check if shorts are allowed
    if (action === 'short' && !config.allowShorts) {
      return {
        allowed: false,
        reason: 'Short selling not allowed in this account type',
        newMarginUsed: marginUsed
      }
    }

    return {
      allowed: true,
      reason: null,
      newMarginUsed,
      marginRequired: tradeMarginRequired
    }
  }

  // Closing positions - always allowed (reduces margin)
  if (action === 'sell' || action === 'cover') {
    const marginReleased = tradeMarginRequired
    const newMarginUsed = Math.max(0, marginUsed - marginReleased)

    return {
      allowed: true,
      reason: null,
      newMarginUsed,
      marginReleased
    }
  }

  return { allowed: true, reason: null, newMarginUsed: marginUsed }
}

/**
 * Check for margin call conditions
 * @param {Object} marginAccount - Margin account state
 * @param {Map} positions - Current positions
 * @param {Map} prices - Current prices for each position
 * @returns {Object} { marginCall: boolean, liquidation: boolean, deficit: number }
 */
export function checkMarginCall(marginAccount, positions, prices) {
  const { config, equity, borrowedAmount } = marginAccount

  // Calculate total position value and unrealized P&L
  let totalPositionValue = 0
  let unrealizedPnL = 0

  for (const [symbol, position] of positions) {
    const currentPrice = prices.get(symbol) || position.avgCost
    const positionValue = Math.abs(position.shares) * currentPrice

    if (position.shares > 0) {
      // Long position
      totalPositionValue += positionValue
      unrealizedPnL += (currentPrice - position.avgCost) * position.shares
    } else if (position.shares < 0) {
      // Short position
      totalPositionValue += positionValue
      unrealizedPnL += (position.avgCost - currentPrice) * Math.abs(position.shares)
    }
  }

  // Current equity including unrealized P&L
  const currentEquity = equity + unrealizedPnL

  // Maintenance margin required
  const maintenanceMargin = calculateMarginRequirement(totalPositionValue, config, false)

  // Margin call if equity falls below maintenance margin
  const marginCall = currentEquity < maintenanceMargin && totalPositionValue > 0

  // Liquidation if equity falls below liquidation threshold (typically lower than maintenance)
  // For crypto, this is often when position value exceeds equity significantly
  const liquidationThreshold = maintenanceMargin * 0.5 // 50% of maintenance margin
  const liquidation = currentEquity < liquidationThreshold && totalPositionValue > 0

  // Calculate deficit (how much needs to be deposited or positions reduced)
  const deficit = marginCall ? maintenanceMargin - currentEquity : 0

  return {
    marginCall,
    liquidation,
    deficit,
    currentEquity,
    maintenanceMargin,
    marginExcess: currentEquity - maintenanceMargin
  }
}

/**
 * Calculate margin interest for a period
 * @param {Object} marginAccount - Margin account state
 * @param {number} days - Number of days
 * @returns {number} Interest amount
 */
export function calculateMarginInterest(marginAccount, days) {
  const { config, borrowedAmount } = marginAccount

  if (config.interestRate <= 0 || borrowedAmount <= 0) {
    return 0
  }

  // Daily interest rate
  const dailyRate = config.interestRate / 365

  // Simple interest calculation
  const interest = borrowedAmount * dailyRate * days

  return interest
}

/**
 * Calculate funding rate for crypto positions
 * @param {Object} marginAccount - Margin account state
 * @param {number} positionValue - Total position value
 * @param {number} hours - Number of hours since last funding
 * @returns {number} Funding amount (positive = paid, negative = received)
 */
export function calculateFundingRate(marginAccount, positionValue, hours) {
  const { config } = marginAccount

  if (config.fundingInterval === undefined) {
    return 0
  }

  // Number of funding periods
  const fundingPeriods = Math.floor(hours / config.fundingInterval)

  if (fundingPeriods <= 0) {
    return 0
  }

  // Funding rate per period
  const fundingRate = config.interestRate * (config.fundingInterval / 24)

  return positionValue * fundingRate * fundingPeriods
}

/**
 * Update margin account after a trade
 * @param {Object} marginAccount - Margin account state
 * @param {Object} trade - Executed trade
 * @param {string} action - Trade action
 * @returns {Object} Updated margin account
 */
export function updateMarginAccountAfterTrade(marginAccount, trade, action) {
  const account = { ...marginAccount }
  const { config } = account

  if (action === 'buy') {
    // Long position opened
    const tradeValue = trade.shares * trade.executionPrice
    const marginRequired = calculateMarginRequirement(tradeValue, config, true)
    const borrowedForTrade = tradeValue - marginRequired

    account.marginUsed += marginRequired
    account.borrowedAmount += borrowedForTrade
    account.cash -= marginRequired + (trade.commission || 0)

  } else if (action === 'sell') {
    // Long position closed
    const tradeValue = trade.shares * trade.executionPrice
    const marginReleased = calculateMarginRequirement(tradeValue, config, true)
    const borrowedReleased = tradeValue - marginReleased

    account.marginUsed = Math.max(0, account.marginUsed - marginReleased)
    account.borrowedAmount = Math.max(0, account.borrowedAmount - borrowedReleased)
    account.cash += tradeValue - (trade.commission || 0)
    account.equity += (trade.pnl || 0)

  } else if (action === 'short') {
    // Short position opened
    const tradeValue = trade.shares * trade.executionPrice
    const marginRequired = calculateMarginRequirement(tradeValue, config, true)

    account.marginUsed += marginRequired
    account.shortProceeds += tradeValue
    account.cash -= marginRequired + (trade.commission || 0)

  } else if (action === 'cover') {
    // Short position closed
    const tradeValue = trade.shares * trade.executionPrice
    const marginReleased = calculateMarginRequirement(tradeValue, config, true)
    const originalProceeds = trade.shares * (trade.costBasis || trade.executionPrice)

    account.marginUsed = Math.max(0, account.marginUsed - marginReleased)
    account.shortProceeds = Math.max(0, account.shortProceeds - originalProceeds)
    account.cash += marginReleased - (trade.commission || 0)
    account.equity += (trade.pnl || 0)
  }

  return account
}

/**
 * Perform end-of-day settlement for futures-style accounts
 * @param {Object} marginAccount - Margin account state
 * @param {Map} positions - Current positions
 * @param {Map} settlementPrices - Settlement prices for each position
 * @param {string} date - Settlement date
 * @returns {Object} Updated margin account with settlement details
 */
export function performDailySettlement(marginAccount, positions, settlementPrices, date) {
  const account = { ...marginAccount }
  const { config } = account

  if (!config.markToMarket) {
    return account
  }

  let totalSettlementPnL = 0

  for (const [symbol, position] of positions) {
    if (position.shares === 0) continue

    const settlementPrice = settlementPrices.get(symbol)
    if (!settlementPrice) continue

    const previousSettlementPrice = position.lastSettlementPrice || position.avgCost

    if (position.shares > 0) {
      // Long position
      totalSettlementPnL += (settlementPrice - previousSettlementPrice) * position.shares
    } else {
      // Short position
      totalSettlementPnL += (previousSettlementPrice - settlementPrice) * Math.abs(position.shares)
    }

    // Update position's settlement price
    position.lastSettlementPrice = settlementPrice
  }

  // Apply settlement to cash (daily mark-to-market)
  account.cash += totalSettlementPnL
  account.equity += totalSettlementPnL
  account.lastSettlementDate = date

  return {
    account,
    settlementPnL: totalSettlementPnL
  }
}

/**
 * Generate position liquidation orders to restore margin
 * @param {Object} marginAccount - Margin account state
 * @param {Map} positions - Current positions
 * @param {Map} prices - Current prices
 * @param {number} deficit - Margin deficit to cover
 * @returns {Array} Array of liquidation orders
 */
export function generateLiquidationOrders(marginAccount, positions, prices, deficit) {
  const { config } = marginAccount
  const orders = []

  if (deficit <= 0) return orders

  let remainingDeficit = deficit

  // Sort positions by unrealized loss (liquidate worst performers first)
  const sortedPositions = [...positions.entries()]
    .map(([symbol, position]) => {
      const currentPrice = prices.get(symbol) || position.avgCost
      const unrealizedPnL = position.shares > 0
        ? (currentPrice - position.avgCost) * position.shares
        : (position.avgCost - currentPrice) * Math.abs(position.shares)
      return { symbol, position, currentPrice, unrealizedPnL }
    })
    .sort((a, b) => a.unrealizedPnL - b.unrealizedPnL) // Worst first

  for (const { symbol, position, currentPrice } of sortedPositions) {
    if (remainingDeficit <= 0) break
    if (position.shares === 0) continue

    const positionValue = Math.abs(position.shares) * currentPrice
    const marginReleased = calculateMarginRequirement(positionValue, config, true)

    // Determine how many shares to liquidate
    const sharesNeeded = Math.ceil(remainingDeficit / currentPrice * config.initialMarginRequirement)
    const sharesToLiquidate = Math.min(sharesNeeded, Math.abs(position.shares))

    const liquidationValue = sharesToLiquidate * currentPrice
    const marginFromLiquidation = calculateMarginRequirement(liquidationValue, config, true)

    orders.push({
      symbol,
      action: position.shares > 0 ? 'sell' : 'cover',
      quantity: sharesToLiquidate,
      reason: 'margin_liquidation',
      signalPrice: currentPrice
    })

    remainingDeficit -= marginFromLiquidation

    // Apply liquidation penalty for crypto accounts
    if (config.liquidationPenalty) {
      remainingDeficit += liquidationValue * config.liquidationPenalty
    }
  }

  return orders
}

/**
 * Get margin summary for display
 * @param {Object} marginAccount - Margin account state
 * @param {Map} positions - Current positions
 * @param {Map} prices - Current prices
 * @returns {Object} Margin summary
 */
export function getMarginSummary(marginAccount, positions, prices) {
  const { config, equity, cash, marginUsed, borrowedAmount, shortProceeds, accruedInterest } = marginAccount

  // Calculate total position values
  let longValue = 0
  let shortValue = 0
  let unrealizedPnL = 0

  for (const [symbol, position] of positions) {
    const currentPrice = prices.get(symbol) || position.avgCost

    if (position.shares > 0) {
      const posValue = position.shares * currentPrice
      longValue += posValue
      unrealizedPnL += (currentPrice - position.avgCost) * position.shares
    } else if (position.shares < 0) {
      const posValue = Math.abs(position.shares) * currentPrice
      shortValue += posValue
      unrealizedPnL += (position.avgCost - currentPrice) * Math.abs(position.shares)
    }
  }

  const totalPositionValue = longValue + shortValue
  const currentEquity = equity + unrealizedPnL
  const currentLeverage = calculateLeverage(totalPositionValue, currentEquity)
  const buyingPower = calculateBuyingPower({ ...marginAccount, unrealizedPnL })
  const maintenanceMargin = calculateMarginRequirement(totalPositionValue, config, false)
  const marginExcess = currentEquity - maintenanceMargin

  return {
    accountType: marginAccount.type,
    accountName: config.name,
    equity: equity,
    currentEquity: currentEquity,
    cash: cash,
    longValue: longValue,
    shortValue: shortValue,
    totalPositionValue: totalPositionValue,
    unrealizedPnL: unrealizedPnL,
    marginUsed: marginUsed,
    marginAvailable: currentEquity - marginUsed,
    borrowedAmount: borrowedAmount,
    shortProceeds: shortProceeds,
    accruedInterest: accruedInterest,
    currentLeverage: currentLeverage,
    maxLeverage: config.maxLeverage,
    buyingPower: buyingPower,
    maintenanceMargin: maintenanceMargin,
    marginExcess: marginExcess,
    marginCallRisk: marginExcess < maintenanceMargin * 0.5 ? 'high' : marginExcess < maintenanceMargin ? 'medium' : 'low'
  }
}

export default {
  MARGIN_ACCOUNT_TYPES,
  MARGIN_CONFIG,
  createMarginAccount,
  calculateBuyingPower,
  calculateMarginRequirement,
  calculateLeverage,
  validateTradeMargin,
  checkMarginCall,
  calculateMarginInterest,
  calculateFundingRate,
  updateMarginAccountAfterTrade,
  performDailySettlement,
  generateLiquidationOrders,
  getMarginSummary
}
