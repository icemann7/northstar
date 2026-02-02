/**
 * Slippage and Transaction Costs Module
 *
 * Handles various slippage models and transaction cost calculations
 * for realistic trade execution simulation.
 */

/**
 * Slippage model types
 */
export const SLIPPAGE_MODELS = {
  NONE: 'none',
  PERCENTAGE: 'percentage',
  FIXED: 'fixed',
  VOLUME_BASED: 'volume_based',
  BID_ASK_SPREAD: 'bid_ask_spread',
  MARKET_IMPACT: 'market_impact',
  COMPOSITE: 'composite'
}

/**
 * Default transaction cost configuration
 */
export const DEFAULT_TRANSACTION_COSTS = {
  commission: 0.001,             // 0.1% commission
  bidAskSpreadBps: 10,           // 10 basis points default spread
  marketImpactCoeff: 0.1,        // Square root model coefficient
  enablePartialFills: false,
  maxParticipationRate: 0.05,    // Max 5% of daily volume
  minimumOrderSize: 1            // Minimum shares per order
}

/**
 * Calculate slippage-adjusted execution price
 *
 * @param {number} basePrice - Base execution price (typically open)
 * @param {string} action - 'buy' or 'sell'
 * @param {Object} slippageConfig - Slippage configuration
 * @param {Object} bar - OHLCV bar data (for volume-based slippage)
 * @param {number} quantity - Order quantity (for volume-based slippage)
 * @returns {number} Adjusted execution price
 */
export function calculateSlippage(basePrice, action, slippageConfig, bar = null, quantity = 0) {
  const {
    model = 'none',
    percent = 0,
    fixed = 0,
    volumeImpact = 0.1,
    bidAskSpreadBps = 10,
    marketImpactCoeff = 0.1
  } = slippageConfig || {}

  if (model === 'none' || model === SLIPPAGE_MODELS.NONE) {
    return basePrice
  }

  let slippageAmount = 0

  switch (model) {
    case SLIPPAGE_MODELS.PERCENTAGE:
    case 'percentage':
      // Percentage of price
      slippageAmount = basePrice * (percent / 100)
      break

    case SLIPPAGE_MODELS.FIXED:
    case 'fixed':
      // Fixed dollar amount
      slippageAmount = fixed
      break

    case SLIPPAGE_MODELS.VOLUME_BASED:
    case 'volume_based':
      // Market impact based on order size relative to volume
      if (bar && bar.volume > 0 && quantity > 0) {
        const orderValue = quantity * basePrice
        const avgDailyValue = bar.volume * bar.close
        const orderPercent = orderValue / avgDailyValue
        // Square root impact model (common in literature)
        slippageAmount = basePrice * volumeImpact * Math.sqrt(orderPercent)
      }
      break

    case SLIPPAGE_MODELS.BID_ASK_SPREAD:
    case 'bid_ask_spread':
      // Half spread applied to each side of the trade
      // Spread in basis points: 10 bps = 0.10%
      const halfSpread = (bidAskSpreadBps / 10000) / 2
      slippageAmount = basePrice * halfSpread
      break

    case SLIPPAGE_MODELS.MARKET_IMPACT:
    case 'market_impact':
      // Square root market impact model: Impact = c * sqrt(Q/ADV)
      if (bar && bar.volume > 0 && quantity > 0) {
        const orderValue = quantity * basePrice
        const avgDailyVolume = bar.volume * bar.close
        const participationRate = orderValue / avgDailyVolume
        // Impact increases with square root of participation
        slippageAmount = basePrice * marketImpactCoeff * Math.sqrt(Math.max(participationRate, 0.001))
      }
      break

    case SLIPPAGE_MODELS.COMPOSITE:
    case 'composite':
      // Combine bid-ask spread + market impact for most realistic simulation
      const spreadCost = basePrice * (bidAskSpreadBps / 10000) / 2
      let impactCost = 0

      if (bar && bar.volume > 0 && quantity > 0) {
        const orderValue = quantity * basePrice
        const avgDailyVolume = bar.volume * bar.close
        const participationRate = orderValue / avgDailyVolume
        impactCost = basePrice * marketImpactCoeff * Math.sqrt(Math.max(participationRate, 0.001))
      }

      slippageAmount = spreadCost + impactCost
      break

    default:
      return basePrice
  }

  // For buys, we slip higher (worse price)
  // For sells, we slip lower (worse price)
  return action === 'buy'
    ? basePrice + slippageAmount
    : basePrice - slippageAmount
}

/**
 * Calculate partial fill quantity based on available liquidity
 * @param {number} requestedQuantity - Desired order quantity
 * @param {Object} bar - OHLCV bar with volume
 * @param {Object} config - Transaction cost config
 * @returns {Object} { fillQuantity, isFull, fillRatio }
 */
export function calculatePartialFill(requestedQuantity, bar, config = {}) {
  const {
    enablePartialFills = false,
    maxParticipationRate = 0.05,
    minimumOrderSize = 1
  } = config

  if (!enablePartialFills || !bar || !bar.volume) {
    return {
      fillQuantity: requestedQuantity,
      isFull: true,
      fillRatio: 1.0
    }
  }

  // Maximum shares we can buy without excessive market impact
  const maxShares = Math.floor(bar.volume * maxParticipationRate)

  // Can we fill the entire order?
  if (requestedQuantity <= maxShares) {
    return {
      fillQuantity: requestedQuantity,
      isFull: true,
      fillRatio: 1.0
    }
  }

  // Partial fill
  const fillQuantity = Math.max(maxShares, minimumOrderSize)

  return {
    fillQuantity,
    isFull: false,
    fillRatio: fillQuantity / requestedQuantity
  }
}

/**
 * Calculate total transaction costs for a trade
 * @param {number} price - Execution price
 * @param {number} quantity - Number of shares
 * @param {string} action - 'buy' or 'sell'
 * @param {Object} config - Transaction cost config
 * @param {Object} bar - OHLCV bar
 * @returns {Object} { commission, slippage, marketImpact, spreadCost, total }
 */
export function calculateTotalTransactionCosts(price, quantity, action, config = {}, bar = null) {
  const {
    commission = 0.001,
    bidAskSpreadBps = 10,
    marketImpactCoeff = 0.1,
    model = 'percentage',
    percent = 0
  } = config

  const orderValue = price * quantity

  // Commission
  const commissionCost = orderValue * commission

  // Bid-ask spread cost (half spread per side)
  const spreadCost = orderValue * (bidAskSpreadBps / 10000) / 2

  // Market impact (square root model)
  let marketImpact = 0
  if (bar && bar.volume > 0 && quantity > 0) {
    const avgDailyVolume = bar.volume * bar.close
    const participationRate = orderValue / avgDailyVolume
    marketImpact = orderValue * marketImpactCoeff * Math.sqrt(Math.max(participationRate, 0.001))
  }

  // Basic slippage (percentage-based)
  const basicSlippage = model === 'percentage' ? orderValue * (percent / 100) : 0

  return {
    commission: Number(commissionCost.toFixed(2)),
    slippage: Number(basicSlippage.toFixed(2)),
    marketImpact: Number(marketImpact.toFixed(2)),
    spreadCost: Number(spreadCost.toFixed(2)),
    total: Number((commissionCost + basicSlippage + marketImpact + spreadCost).toFixed(2))
  }
}

/**
 * Validate slippage configuration
 * @param {Object} config - Slippage configuration
 * @returns {Object} Validated configuration with defaults
 */
export function validateSlippageConfig(config = {}) {
  return {
    model: config.model || config.slippageModel || SLIPPAGE_MODELS.NONE,
    percent: parseFloat(config.percent || config.slippagePercent) || 0,
    fixed: parseFloat(config.fixed) || 0,
    volumeImpact: parseFloat(config.volumeImpact) || 0.1,
    bidAskSpreadBps: parseFloat(config.bidAskSpreadBps) || 10,
    marketImpactCoeff: parseFloat(config.marketImpactCoeff) || 0.1,
    ...config
  }
}
