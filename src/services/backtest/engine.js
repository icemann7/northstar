/**
 * Backtest Engine
 * Orchestrates strategy execution against historical data
 *
 * Features:
 * - Realistic trade execution (next-day open prices)
 * - Commission handling
 * - Slippage modeling
 * - Position sizing options
 * - Position tracking
 * - Equity curve generation
 */

import { fetchMultipleHistoricalData } from '../historicalData'
import { calculateAllIndicators } from './indicators'
import { calculateAllMetrics } from './metrics'
import { calculatePositionSize, POSITION_SIZING_METHODS, getDefaultParams } from './positionSizing'
import {
  MARGIN_ACCOUNT_TYPES,
  MARGIN_CONFIG,
  createMarginAccount,
  validateTradeMargin,
  checkMarginCall,
  calculateMarginInterest,
  performDailySettlement,
  generateLiquidationOrders,
} from './margin'
import {
  SLIPPAGE_MODELS,
  DEFAULT_TRANSACTION_COSTS,
  calculateSlippage,
  calculatePartialFill,
  calculateTotalTransactionCosts,
} from './slippage'

// Re-export margin types for use in other modules
export { MARGIN_ACCOUNT_TYPES, MARGIN_CONFIG }

// Re-export slippage types for backwards compatibility
export { SLIPPAGE_MODELS, DEFAULT_TRANSACTION_COSTS }

/**
 * Order types for advanced order simulation
 */
export const ORDER_TYPES = {
  MARKET: 'market',
  LIMIT: 'limit',
  STOP: 'stop',
  STOP_LIMIT: 'stop_limit',
}

// Re-export transaction cost functions for backwards compatibility
export { calculatePartialFill, calculateTotalTransactionCosts }

/**
 * Generate unique trade ID
 */
function generateTradeId() {
  return `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Execute a backtest with given strategy
 *
 * @param {Object} config - Backtest configuration
 * @param {string[]} config.symbols - Array of symbols to test
 * @param {string} config.assetType - 'stock' or 'crypto'
 * @param {string} config.strategyId - Strategy identifier
 * @param {Object} config.customStrategy - Custom compiled strategy (alternative to strategyId)
 * @param {string} config.startDate - Start date (YYYY-MM-DD)
 * @param {string} config.endDate - End date (YYYY-MM-DD)
 * @param {number} config.initialCapital - Starting capital
 * @param {number} config.commission - Commission rate (e.g., 0.001 for 0.1%)
 * @param {Object} config.slippage - Slippage configuration
 * @param {string} config.slippage.model - Slippage model ('none', 'percentage', 'fixed', 'volume_based')
 * @param {number} config.slippage.percent - Slippage percentage (for percentage model)
 * @param {number} config.slippage.fixed - Fixed slippage amount (for fixed model)
 * @param {number} config.slippage.volumeImpact - Volume impact factor (for volume_based model)
 * @param {string} config.positionSizing - Position sizing method
 * @param {Object} config.positionSizingParams - Position sizing parameters
 * @param {string} config.marginAccountType - Margin account type ('cash', 'reg_t', 'portfolio', 'futures', 'crypto')
 * @param {number} config.leverage - Custom leverage multiplier (overrides account type default)
 * @param {Function} config.onProgress - Progress callback
 * @returns {Promise<Object>} Backtest results
 */
export async function runBacktest(config) {
  const {
    symbols,
    assetType = 'stock',
    strategyId,
    customStrategy = null,
    startDate,
    endDate,
    initialCapital = 10000,
    commission = 0,
    slippage = { model: 'none' },
    positionSizing = POSITION_SIZING_METHODS.FIXED_PERCENT,
    positionSizingParams = getDefaultParams(POSITION_SIZING_METHODS.FIXED_PERCENT),
    marginAccountType = MARGIN_ACCOUNT_TYPES.CASH,
    leverage = null,
    onProgress,
  } = config

  // Validate inputs
  if (!symbols || symbols.length === 0) {
    throw new Error('At least one symbol is required')
  }
  if (!strategyId && !customStrategy) {
    throw new Error('Strategy ID or custom strategy is required')
  }
  if (new Date(startDate) >= new Date(endDate)) {
    throw new Error('Start date must be before end date')
  }

  // Create margin account configuration
  const marginConfig = leverage !== null ? { maxLeverage: leverage } : {}

  const results = {
    symbols,
    strategyId,
    startDate,
    endDate,
    initialCapital,
    commission,
    marginAccountType,
    leverage: leverage || MARGIN_CONFIG[marginAccountType]?.maxLeverage || 1,
    status: 'running',
    progress: 0,
  }

  try {
    // Step 1: Fetch historical data
    onProgress?.({ step: 'fetching', message: 'Fetching historical data...', progress: 10 })

    const symbolConfigs = symbols.map(symbol => ({
      symbol: assetType === 'crypto' ? symbol.toLowerCase() : symbol.toUpperCase(),
      assetType,
    }))

    const { results: dataMap, errors } = await fetchMultipleHistoricalData(
      symbolConfigs,
      startDate,
      endDate
    )

    if (dataMap.size === 0) {
      // Clean up error messages to avoid redundancy like "Failed to fetch: Failed to fetch"
      const errorMessages = [...errors.values()].map(err => {
        if (err === 'Failed to fetch') {
          return 'Network connection failed'
        }
        return err
      })
      throw new Error(`Unable to load historical data: ${errorMessages.join(', ')}`)
    }

    // Report any symbols that failed
    if (errors.size > 0) {
      results.warnings = [...errors.entries()].map(([sym, err]) => `${sym}: ${err}`)
    }

    onProgress?.({ step: 'indicators', message: 'Calculating indicators...', progress: 30 })

    // Step 2: Calculate indicators for each symbol
    const symbolIndicators = new Map()
    for (const [symbol, data] of dataMap) {
      const indicators = calculateAllIndicators(data.data)
      symbolIndicators.set(symbol, { data: data.data, indicators })
    }

    onProgress?.({ step: 'strategy', message: 'Running strategy...', progress: 50 })

    // Step 3: Get the strategy function
    const strategy = customStrategy || getStrategy(strategyId)
    if (!strategy) {
      throw new Error(`Unknown strategy: ${strategyId}`)
    }

    // Step 4: Run strategy simulation
    const {
      trades,
      equityCurve,
      equityWithDates,
      positions,
      marginHistory,
      marginCalls,
      liquidations,
    } = runStrategySimulation({
      symbolIndicators,
      strategy,
      initialCapital,
      commission,
      slippage,
      positionSizing,
      positionSizingParams,
      riskManagement: config.riskManagement || {},
      enableShortSelling: config.enableShortSelling || false,
      orderType: config.orderType || ORDER_TYPES.MARKET,
      orderTypeParams: config.orderTypeParams || {},
      maxOpenPositions: config.maxOpenPositions || null,
      rebalancing: config.rebalancing || null,
      marginAccountType,
      marginConfig,
      abortSignal: config.signal || null,
    })

    onProgress?.({ step: 'metrics', message: 'Calculating performance metrics...', progress: 80 })

    // Step 5: Calculate performance metrics
    const tradingDays = equityCurve.length
    const metrics = calculateAllMetrics(equityCurve, trades, initialCapital, tradingDays)

    // Step 6: Build final results
    results.status = 'complete'
    results.progress = 100
    results.metrics = metrics
    results.trades = trades.slice(0, 100) // Limit trades for UI
    results.equityCurve = downsampleEquityCurve(equityCurve, 50) // For charting
    results.equityWithDates = equityWithDates
    results.monthlyReturns = calculateMonthlyReturns(equityWithDates)
    results.finalPositions = positions

    // Add raw price data for portfolio analysis (correlation, etc.)
    results.symbolPriceData = {}
    for (const [symbol, { data }] of symbolIndicators) {
      results.symbolPriceData[symbol] = data.map(d => ({
        date: d.date || d.timestamp,
        close: d.close || d.price,
      }))
    }

    // Add full OHLCV data for candlestick chart visualization
    results.ohlcvData = {}
    for (const [symbol, { data }] of symbolIndicators) {
      results.ohlcvData[symbol] = data.map(d => ({
        date: d.date,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: d.volume || 0,
      }))
    }

    // Add margin/leverage data
    results.marginHistory = marginHistory || []
    results.marginCalls = marginCalls || []
    results.liquidations = liquidations || []

    // Calculate margin-specific metrics
    if (marginHistory && marginHistory.length > 0) {
      const maxLeverageUsed = Math.max(...marginHistory.map(m => m.leverage || 0))
      const avgLeverageUsed =
        marginHistory.reduce((sum, m) => sum + (m.leverage || 0), 0) / marginHistory.length
      const marginInterestPaid = marginHistory.reduce((sum, m) => sum + (m.interestPaid || 0), 0)

      results.marginMetrics = {
        accountType: marginAccountType,
        maxLeverageAllowed: MARGIN_CONFIG[marginAccountType]?.maxLeverage || 1,
        maxLeverageUsed: maxLeverageUsed,
        avgLeverageUsed: avgLeverageUsed,
        marginCallCount: marginCalls?.length || 0,
        liquidationCount: liquidations?.length || 0,
        totalInterestPaid: marginInterestPaid,
      }
    }

    onProgress?.({ step: 'complete', message: 'Backtest complete', progress: 100 })

    return results
  } catch (error) {
    results.status = 'error'
    results.error = error.message
    throw error
  }
}

/**
 * Check if rebalancing should occur based on frequency
 * @param {string} currentDate - Current date (YYYY-MM-DD)
 * @param {string|null} lastRebalanceDate - Last rebalance date
 * @param {string} frequency - 'weekly', 'monthly', 'quarterly'
 * @returns {boolean} Whether to rebalance
 */
function shouldRebalance(currentDate, lastRebalanceDate, frequency) {
  if (!lastRebalanceDate) return true // First day, initialize

  const current = new Date(currentDate)
  const last = new Date(lastRebalanceDate)

  const daysDiff = Math.floor((current - last) / (1000 * 60 * 60 * 24))

  switch (frequency) {
    case 'weekly':
      return daysDiff >= 7
    case 'monthly':
      // First trading day of new month
      return current.getMonth() !== last.getMonth() || current.getFullYear() !== last.getFullYear()
    case 'quarterly': {
      // First trading day of new quarter
      const currentQuarter = Math.floor(current.getMonth() / 3)
      const lastQuarter = Math.floor(last.getMonth() / 3)
      return currentQuarter !== lastQuarter || current.getFullYear() !== last.getFullYear()
    }
    default:
      return daysDiff >= 30
  }
}

/**
 * Generate rebalancing orders to bring portfolio back to equal weight
 * @param {number} cash - Available cash
 * @param {Map} positions - Current positions
 * @param {Map} symbolData - Today's symbol data
 * @param {number} portfolioValue - Total portfolio value
 * @param {number} threshold - Deviation threshold (e.g., 0.05 for 5%)
 * @returns {Array} Array of orders needed to rebalance
 */
function generateRebalanceOrders(cash, positions, symbolData, portfolioValue, threshold) {
  const orders = []

  // Get all symbols with positions
  const activeSymbols = []
  for (const [symbol, position] of positions) {
    if (position.shares !== 0 && symbolData.has(symbol)) {
      activeSymbols.push(symbol)
    }
  }

  if (activeSymbols.length === 0) return orders

  // Target allocation: equal weight for all positions
  const targetWeight = 1 / activeSymbols.length
  const targetValue = portfolioValue * targetWeight

  for (const symbol of activeSymbols) {
    const position = positions.get(symbol)
    const symbolBar = symbolData.get(symbol)?.bar
    if (!symbolBar || !position) continue

    const currentValue = Math.abs(position.shares) * symbolBar.close
    const currentWeight = currentValue / portfolioValue
    const deviation = Math.abs(currentWeight - targetWeight)

    // Only rebalance if deviation exceeds threshold
    if (deviation > threshold) {
      const valueDiff = targetValue - currentValue
      const sharesDiff = Math.floor(Math.abs(valueDiff) / symbolBar.close)

      if (sharesDiff > 0) {
        if (position.shares > 0) {
          // Long position
          if (valueDiff > 0) {
            // Need to buy more
            orders.push({
              symbol,
              action: 'buy',
              quantity: sharesDiff,
              signalPrice: symbolBar.close,
            })
          } else {
            // Need to sell some
            const sellQty = Math.min(sharesDiff, position.shares)
            orders.push({
              symbol,
              action: 'sell',
              quantity: sellQty,
              signalPrice: symbolBar.close,
            })
          }
        } else if (position.shares < 0) {
          // Short position
          if (valueDiff > 0) {
            // Need to cover some
            const coverQty = Math.min(sharesDiff, Math.abs(position.shares))
            orders.push({
              symbol,
              action: 'cover',
              quantity: coverQty,
              signalPrice: symbolBar.close,
            })
          } else {
            // Need to short more
            orders.push({
              symbol,
              action: 'short',
              quantity: sharesDiff,
              signalPrice: symbolBar.close,
            })
          }
        }
      }
    }
  }

  return orders
}

/**
 * Run the strategy simulation
 */
function runStrategySimulation({
  symbolIndicators,
  strategy,
  initialCapital,
  commission,
  slippage = { model: 'none' },
  positionSizing = POSITION_SIZING_METHODS.FIXED_PERCENT,
  positionSizingParams = {},
  riskManagement = {},
  enableShortSelling = false,
  orderType = ORDER_TYPES.MARKET,
  orderTypeParams = {},
  maxOpenPositions = null,
  rebalancing = null,
  marginAccountType = MARGIN_ACCOUNT_TYPES.CASH,
  marginConfig = {},
  abortSignal = null,
}) {
  // Combine all symbol data into timeline
  const timeline = buildTimeline(symbolIndicators)

  // Initialize margin account
  let marginAccount = createMarginAccount(marginAccountType, initialCapital, marginConfig)

  // If account allows short selling, enable it
  if (marginAccount.config.allowShorts && !enableShortSelling) {
    // Margin accounts with shorts enabled should allow short selling
    enableShortSelling = marginAccount.config.allowShorts
  }

  let cash = initialCapital
  const positions = new Map() // symbol -> { shares, avgCost }
  const trades = []
  const equityCurve = []
  const equityWithDates = []
  const marginHistory = [] // Track margin usage over time
  const marginCalls = [] // Track margin call events
  const liquidations = [] // Track forced liquidations

  // Track historical statistics for position sizing
  const tradeStats = {
    winCount: 0,
    lossCount: 0,
    totalWin: 0,
    totalLoss: 0,
  }

  // Track last rebalance date for frequency check
  let lastRebalanceDate = null
  let lastInterestDate = null

  // Pending orders from previous day (execute at today's open)
  // Enhanced to support limit/stop orders
  let pendingOrders = [] // { symbol, action, quantity, signalPrice, signalDate, orderType, limitPrice, stopPrice }

  for (let i = 0; i < timeline.length; i++) {
    // Check for abort signal to allow cancellation of long-running backtests
    if (abortSignal?.aborted) {
      throw new DOMException('Backtest cancelled', 'AbortError')
    }

    const today = timeline[i]
    // Previous day data available for reference if needed
    // const prevDay = i > 0 ? timeline[i - 1] : null

    // Execute pending orders - handle limit/stop order fill logic
    const remainingOrders = []
    for (const order of pendingOrders) {
      const symbolData = today.symbols.get(order.symbol)
      if (!symbolData) {
        remainingOrders.push(order) // Keep order for next day if no data
        continue
      }

      const bar = symbolData.bar
      const { open, high, low } = bar

      // Determine if order can be filled based on order type
      let canFill = false
      let fillPrice = open // Default to open for market orders

      const orderOrderType = order.orderType || ORDER_TYPES.MARKET
      const isBuyAction = order.action === 'buy' || order.action === 'cover'

      switch (orderOrderType) {
        case ORDER_TYPES.MARKET:
          // Market orders always fill at open
          canFill = true
          fillPrice = open
          break

        case ORDER_TYPES.LIMIT:
          // Limit buy: fill if low <= limit price
          // Limit sell: fill if high >= limit price
          if (isBuyAction) {
            if (low <= order.limitPrice) {
              canFill = true
              fillPrice = Math.min(order.limitPrice, open) // Get better price if open is lower
            }
          } else {
            if (high >= order.limitPrice) {
              canFill = true
              fillPrice = Math.max(order.limitPrice, open) // Get better price if open is higher
            }
          }
          break

        case ORDER_TYPES.STOP:
          // Stop buy: triggers when high >= stop price, fills at stop or open (whichever worse)
          // Stop sell: triggers when low <= stop price, fills at stop or open (whichever worse)
          if (isBuyAction) {
            if (high >= order.stopPrice) {
              canFill = true
              fillPrice = Math.max(order.stopPrice, open) // Worse price for buyer
            }
          } else {
            if (low <= order.stopPrice) {
              canFill = true
              fillPrice = Math.min(order.stopPrice, open) // Worse price for seller
            }
          }
          break

        case ORDER_TYPES.STOP_LIMIT:
          // Stop-limit: stop triggers first, then limit order activates
          if (isBuyAction) {
            // Stop triggered?
            if (high >= order.stopPrice) {
              // Now check if limit can fill
              if (low <= order.limitPrice) {
                canFill = true
                fillPrice = Math.min(order.limitPrice, Math.max(order.stopPrice, open))
              } else {
                // Stop triggered but limit not reached - keep as limit order for next day
                order.orderType = ORDER_TYPES.LIMIT
                remainingOrders.push(order)
                continue
              }
            }
          } else {
            if (low <= order.stopPrice) {
              if (high >= order.limitPrice) {
                canFill = true
                fillPrice = Math.max(order.limitPrice, Math.min(order.stopPrice, open))
              } else {
                order.orderType = ORDER_TYPES.LIMIT
                remainingOrders.push(order)
                continue
              }
            }
          }
          break

        default:
          canFill = true
          fillPrice = open
      }

      if (!canFill) {
        // Order didn't fill - carry forward to next day (GTC behavior)
        // Expire after 5 days to prevent stale orders
        order.daysOutstanding = (order.daysOutstanding || 0) + 1
        if (order.daysOutstanding <= 5) {
          remainingOrders.push(order)
        }
        continue
      }

      // Apply slippage to fill price
      const executionPrice = calculateSlippage(
        fillPrice,
        order.action,
        slippage,
        symbolData.bar,
        order.quantity
      )

      const { newCash, trade } = executeOrder(
        order,
        executionPrice,
        cash,
        positions,
        commission,
        today.date,
        fillPrice // Pass fill price to track slippage
      )

      if (trade) {
        // Add order type info to trade
        trade.orderType = orderOrderType
        trade.limitPrice = order.limitPrice
        trade.stopPrice = order.stopPrice

        cash = newCash
        trades.push(trade)

        // Update trade stats for position sizing
        if ((trade.type === 'SELL' || trade.type === 'COVER') && trade.pnl !== undefined) {
          if (trade.pnl > 0) {
            tradeStats.winCount++
            tradeStats.totalWin += trade.pnl
          } else if (trade.pnl < 0) {
            tradeStats.lossCount++
            tradeStats.totalLoss += Math.abs(trade.pnl)
          }
        }
      }
    }
    pendingOrders = remainingOrders

    // Calculate current portfolio value
    const portfolioValue = calculatePortfolioValue(cash, positions, today.symbols)

    // Portfolio Rebalancing check
    if (rebalancing && shouldRebalance(today.date, lastRebalanceDate, rebalancing.frequency)) {
      const rebalanceOrders = generateRebalanceOrders(
        cash,
        positions,
        today.symbols,
        portfolioValue,
        rebalancing.threshold
      )

      if (rebalanceOrders.length > 0) {
        lastRebalanceDate = today.date
        for (const order of rebalanceOrders) {
          pendingOrders.push({
            ...order,
            orderType: ORDER_TYPES.MARKET,
            signalDate: today.date,
            exitReason: 'rebalance',
          })
        }
      }
    }

    // Calculate position sizing parameters based on historical stats
    const currentPositionCount = [...positions.values()].filter(p => p.shares > 0).length
    const winRate =
      tradeStats.winCount + tradeStats.lossCount > 0
        ? (tradeStats.winCount / (tradeStats.winCount + tradeStats.lossCount)) * 100
        : 50 // Default to 50% if no history
    const avgWin = tradeStats.winCount > 0 ? tradeStats.totalWin / tradeStats.winCount : 100
    const avgLoss = tradeStats.lossCount > 0 ? tradeStats.totalLoss / tradeStats.lossCount : 100

    // Check risk management exits BEFORE strategy signals
    for (const [symbol, { bar, indicators }] of today.symbols) {
      const position = positions.get(symbol)
      if (position && position.shares !== 0) {
        const entryPrice = position.avgCost
        const currentPrice = bar.close
        const isLong = position.shares > 0

        // P&L calculation differs for long vs short
        // Long: (currentPrice - entryPrice) / entryPrice
        // Short: (entryPrice - currentPrice) / entryPrice (profit when price goes down)
        const pnlPercent = isLong
          ? (currentPrice - entryPrice) / entryPrice
          : (entryPrice - currentPrice) / entryPrice

        // Stop Loss check
        if (riskManagement.stopLoss) {
          let slThreshold
          if (riskManagement.stopLoss.type === 'atr' && indicators.atr14) {
            slThreshold = (indicators.atr14 * riskManagement.stopLoss.value) / entryPrice
          } else {
            slThreshold = riskManagement.stopLoss.value
          }

          if (pnlPercent <= -slThreshold) {
            pendingOrders.push({
              symbol,
              action: isLong ? 'sell' : 'cover',
              quantity: Math.abs(position.shares),
              signalPrice: bar.close,
              signalDate: today.date,
              exitReason: 'stop_loss',
            })
            continue
          }
        }

        // Take Profit check
        if (riskManagement.takeProfit && pnlPercent >= riskManagement.takeProfit) {
          pendingOrders.push({
            symbol,
            action: isLong ? 'sell' : 'cover',
            quantity: Math.abs(position.shares),
            signalPrice: bar.close,
            signalDate: today.date,
            exitReason: 'take_profit',
          })
          continue
        }

        // Trailing Stop check
        if (riskManagement.trailingStop) {
          if (isLong) {
            // For longs: track highest price since entry
            position.highWaterMark = Math.max(position.highWaterMark || entryPrice, currentPrice)
            const drawdownFromHigh =
              (position.highWaterMark - currentPrice) / position.highWaterMark

            if (drawdownFromHigh >= riskManagement.trailingStop) {
              pendingOrders.push({
                symbol,
                action: 'sell',
                quantity: position.shares,
                signalPrice: bar.close,
                signalDate: today.date,
                exitReason: 'trailing_stop',
              })
              continue
            }
          } else {
            // For shorts: track lowest price since entry (profit rises as price falls)
            position.lowWaterMark = Math.min(position.lowWaterMark || entryPrice, currentPrice)
            const drawupFromLow = (currentPrice - position.lowWaterMark) / position.lowWaterMark

            if (drawupFromLow >= riskManagement.trailingStop) {
              pendingOrders.push({
                symbol,
                action: 'cover',
                quantity: Math.abs(position.shares),
                signalPrice: bar.close,
                signalDate: today.date,
                exitReason: 'trailing_stop',
              })
              continue
            }
          }
        }
      }
    }

    // Generate signals for each symbol
    for (const [symbol, { bar, indicators, index }] of today.symbols) {
      // Skip if we already have a pending order for this symbol from risk management
      if (pendingOrders.some(o => o.symbol === symbol)) {
        continue
      }

      const signal = strategy.generateSignal({
        symbol,
        bar,
        indicators,
        index,
        position: positions.get(symbol) || null,
        cash,
        portfolioValue,
        enableShortSelling,
      })

      if (signal && signal.action !== 'hold') {
        // Check max open positions limit for new entries
        if (signal.action === 'buy' || signal.action === 'short') {
          if (maxOpenPositions !== null) {
            const openPositionCount = [...positions.values()].filter(p => p.shares !== 0).length
            if (openPositionCount >= maxOpenPositions) {
              continue // Skip new entries if at max capacity
            }
          }
        }

        // Calculate position size based on selected method
        let quantity = signal.quantity

        // Apply position sizing for buy or short orders without explicit quantity
        if (
          (signal.action === 'buy' || signal.action === 'short') &&
          (!signal.quantity || signal.usePositionSizing)
        ) {
          quantity = calculatePositionSize(positionSizing, {
            portfolioValue,
            price: bar.close,
            winRate,
            avgWin,
            avgLoss,
            atr: indicators.atr14 || null,
            currentPositions: currentPositionCount,
            ...positionSizingParams,
          })
        }

        if (quantity > 0) {
          // Check margin requirements for entry orders
          if (signal.action === 'buy' || signal.action === 'short') {
            // Calculate trade value for margin validation
            // const tradeValue = quantity * bar.close
            const marginValidation = validateTradeMargin(
              marginAccount,
              { action: signal.action, quantity },
              bar.close
            )

            if (!marginValidation.allowed) {
              // Try to reduce position size to fit margin
              const availableMargin =
                marginAccount.equity + marginAccount.unrealizedPnL - marginAccount.marginUsed
              const maxTradeValue = availableMargin / marginAccount.config.initialMarginRequirement
              const adjustedQuantity = Math.floor(maxTradeValue / bar.close)

              if (adjustedQuantity <= 0) {
                continue // Skip trade if no margin available
              }

              quantity = adjustedQuantity
            }
          }

          // Calculate limit and stop prices based on order type
          const limitOffset = orderTypeParams.limitOffsetPercent || 0.005
          const stopOffset = orderTypeParams.stopTriggerPercent || 0.01
          const signalPrice = bar.close
          const isBuyAction = signal.action === 'buy' || signal.action === 'cover'

          let limitPrice = null
          let stopPrice = null

          if (orderType === ORDER_TYPES.LIMIT || orderType === ORDER_TYPES.STOP_LIMIT) {
            // Limit buy: below current price / Limit sell: above current price
            limitPrice = isBuyAction
              ? signalPrice * (1 - limitOffset)
              : signalPrice * (1 + limitOffset)
          }

          if (orderType === ORDER_TYPES.STOP || orderType === ORDER_TYPES.STOP_LIMIT) {
            // Stop buy: above current price (breakout) / Stop sell: below current price
            stopPrice = isBuyAction
              ? signalPrice * (1 + stopOffset)
              : signalPrice * (1 - stopOffset)
          }

          pendingOrders.push({
            symbol,
            action: signal.action,
            quantity,
            signalPrice,
            signalDate: today.date,
            orderType,
            limitPrice,
            stopPrice,
          })
        }
      }
    }

    // Calculate end-of-day portfolio value
    const endOfDayValue = calculatePortfolioValue(cash, positions, today.symbols)
    equityCurve.push(endOfDayValue)
    equityWithDates.push({ date: today.date, value: endOfDayValue })

    // Update margin account state
    marginAccount.equity = endOfDayValue
    marginAccount.cash = cash

    // Calculate unrealized P&L for margin calculations
    let unrealizedPnL = 0
    let totalPositionValue = 0
    const currentPrices = new Map()

    for (const [symbol, position] of positions) {
      if (position.shares === 0) continue
      const symbolData = today.symbols.get(symbol)
      if (!symbolData) continue

      const currentPrice = symbolData.bar.close
      currentPrices.set(symbol, currentPrice)
      const posValue = Math.abs(position.shares) * currentPrice
      totalPositionValue += posValue

      if (position.shares > 0) {
        unrealizedPnL += (currentPrice - position.avgCost) * position.shares
      } else {
        unrealizedPnL += (position.avgCost - currentPrice) * Math.abs(position.shares)
      }
    }

    marginAccount.unrealizedPnL = unrealizedPnL

    // Calculate current leverage
    const currentLeverage = endOfDayValue > 0 ? totalPositionValue / endOfDayValue : 0

    // Calculate margin interest (daily accrual)
    let interestPaid = 0
    if (marginAccount.config.interestRate > 0 && marginAccount.borrowedAmount > 0) {
      if (lastInterestDate) {
        const daysSinceInterest = Math.max(
          1,
          Math.floor((new Date(today.date) - new Date(lastInterestDate)) / (1000 * 60 * 60 * 24))
        )
        interestPaid = calculateMarginInterest(marginAccount, daysSinceInterest)
        cash -= interestPaid
        marginAccount.accruedInterest += interestPaid
      }
      lastInterestDate = today.date
    }

    // Record margin history
    marginHistory.push({
      date: today.date,
      equity: endOfDayValue,
      cash: cash,
      marginUsed: marginAccount.marginUsed,
      borrowedAmount: marginAccount.borrowedAmount,
      leverage: currentLeverage,
      unrealizedPnL,
      interestPaid,
    })

    // Check for margin calls
    if (totalPositionValue > 0) {
      const marginCheck = checkMarginCall(marginAccount, positions, currentPrices)

      if (marginCheck.liquidation) {
        // Force liquidate positions
        const liquidationOrders = generateLiquidationOrders(
          marginAccount,
          positions,
          currentPrices,
          marginCheck.deficit
        )

        liquidations.push({
          date: today.date,
          deficit: marginCheck.deficit,
          orders: liquidationOrders.length,
        })

        // Add liquidation orders to pending (will execute next day)
        for (const order of liquidationOrders) {
          order.signalDate = today.date
          order.exitReason = 'margin_liquidation'
          pendingOrders.push(order)
        }
      } else if (marginCheck.marginCall) {
        // Record margin call event
        marginCalls.push({
          date: today.date,
          deficit: marginCheck.deficit,
          currentEquity: marginCheck.currentEquity,
          maintenanceMargin: marginCheck.maintenanceMargin,
        })
      }
    }

    // Perform daily settlement for futures-style accounts
    if (marginAccount.config.markToMarket) {
      const settlement = performDailySettlement(marginAccount, positions, currentPrices, today.date)
      marginAccount = settlement.account
      cash = marginAccount.cash
    }
  }

  // Close any remaining positions at last day's close
  const lastDay = timeline[timeline.length - 1]
  for (const [symbol, position] of positions) {
    const symbolData = lastDay.symbols.get(symbol)
    if (symbolData && position.shares !== 0) {
      const closePrice = symbolData.bar.close
      const absShares = Math.abs(position.shares)
      const tradeValue = absShares * closePrice
      const commissionAmount = tradeValue * commission

      if (position.shares > 0) {
        // Close long position
        const proceeds = tradeValue - commissionAmount
        const costBasis = position.shares * position.avgCost
        const pnl = proceeds - costBasis

        cash += proceeds

        trades.push({
          id: generateTradeId(),
          symbol,
          type: 'SELL',
          action: 'close_position',
          signalDate: lastDay.date,
          executionDate: lastDay.date,
          executionPrice: closePrice,
          shares: position.shares,
          proceeds,
          pnl,
          pnlPercent: costBasis > 0 ? (pnl / costBasis) * 100 : 0,
          commission: commissionAmount,
        })
      } else {
        // Close short position (cover)
        const cost = tradeValue + commissionAmount
        const costBasis = absShares * position.avgCost
        // For shorts: pnl = (entryPrice - exitPrice) * shares
        const pnl = costBasis - tradeValue - commissionAmount

        cash -= cost
        // Add back the margin (original short proceeds)
        cash += costBasis

        trades.push({
          id: generateTradeId(),
          symbol,
          type: 'COVER',
          action: 'close_position',
          signalDate: lastDay.date,
          executionDate: lastDay.date,
          executionPrice: closePrice,
          shares: absShares,
          cost,
          pnl,
          pnlPercent: costBasis > 0 ? (pnl / costBasis) * 100 : 0,
          commission: commissionAmount,
        })
      }

      position.shares = 0
    }
  }

  // Update final equity curve value
  equityCurve[equityCurve.length - 1] = cash
  equityWithDates[equityWithDates.length - 1].value = cash

  return {
    trades,
    equityCurve,
    equityWithDates,
    positions: Object.fromEntries(positions),
    marginHistory,
    marginCalls,
    liquidations,
  }
}

/**
 * Build unified timeline from all symbols
 */
function buildTimeline(symbolIndicators) {
  // Get all unique dates
  const allDates = new Set()
  for (const { data } of symbolIndicators.values()) {
    for (const bar of data) {
      allDates.add(bar.date)
    }
  }

  // Sort dates
  const sortedDates = [...allDates].sort()

  // Build timeline
  const timeline = sortedDates.map(date => {
    const symbols = new Map()

    for (const [symbol, { data, indicators }] of symbolIndicators) {
      const index = data.findIndex(b => b.date === date)
      if (index >= 0) {
        symbols.set(symbol, {
          bar: data[index],
          indicators: extractIndicatorsAtIndex(indicators, index),
          index,
        })
      }
    }

    return { date, symbols }
  })

  return timeline
}

/**
 * Extract indicator values at specific index
 */
function extractIndicatorsAtIndex(indicators, index) {
  const result = {}
  for (const [key, value] of Object.entries(indicators)) {
    if (Array.isArray(value)) {
      result[key] = value[index]
    } else if (typeof value === 'object' && value !== null) {
      // Handle nested objects like bollingerBands
      result[key] = {}
      for (const [subKey, subValue] of Object.entries(value)) {
        if (Array.isArray(subValue)) {
          result[key][subKey] = subValue[index]
        }
      }
    }
  }
  return result
}

/**
 * Execute a trade order
 *
 * @param {Object} order - Order details
 * @param {number} executionPrice - Price at which to execute (after slippage)
 * @param {number} cash - Available cash
 * @param {Map} positions - Current positions
 * @param {number} commission - Commission rate
 * @param {string} date - Execution date
 * @param {number} basePrice - Original price before slippage (for tracking)
 */
function executeOrder(order, executionPrice, cash, positions, commission, date, basePrice = null) {
  const { symbol, action, quantity, signalPrice, signalDate, exitReason } = order

  // Calculate actual slippage (difference from base price, not signal price)
  const actualSlippage =
    basePrice !== null ? executionPrice - basePrice : executionPrice - signalPrice

  if (action === 'buy') {
    // Calculate trade value and commission separately
    const tradeValue = executionPrice * quantity
    const commissionAmount = tradeValue * commission
    const totalCost = tradeValue + commissionAmount

    if (totalCost > cash) {
      // Adjust quantity to what we can afford
      const affordableQty = Math.floor(cash / (executionPrice * (1 + commission)))
      if (affordableQty <= 0) return { newCash: cash, trade: null }
      return executeOrder(
        { ...order, quantity: affordableQty },
        executionPrice,
        cash,
        positions,
        commission,
        date,
        basePrice
      )
    }

    // Update position - track cost basis WITHOUT commission (just share value)
    // Commission is a transaction cost, not part of the investment
    const position = positions.get(symbol) || { shares: 0, avgCost: 0, totalCost: 0 }
    const newTotalCost = position.totalCost + tradeValue // Use tradeValue, not totalCost
    const newShares = position.shares + quantity
    position.avgCost = newTotalCost / newShares // avgCost is pure share cost, no commission
    position.shares = newShares
    position.totalCost = newTotalCost
    positions.set(symbol, position)

    return {
      newCash: cash - totalCost, // Deduct full cost including commission from cash
      trade: {
        id: generateTradeId(),
        symbol,
        type: 'BUY',
        signalDate,
        executionDate: date,
        signalPrice,
        executionPrice,
        shares: quantity,
        cost: totalCost,
        slippage: actualSlippage,
        slippagePct: basePrice ? ((executionPrice - basePrice) / basePrice) * 100 : 0,
        commission: commissionAmount,
      },
    }
  } else if (action === 'sell') {
    const position = positions.get(symbol)
    if (!position || position.shares <= 0) {
      return { newCash: cash, trade: null }
    }

    const sellQty = Math.min(quantity, position.shares)
    const tradeValue = executionPrice * sellQty
    const commissionAmount = tradeValue * commission
    const proceeds = tradeValue - commissionAmount

    // Cost basis is the original purchase price (without any commission)
    const costBasis = position.avgCost * sellQty

    // P&L = what we received minus what we paid for shares minus commissions on both sides
    // Since costBasis doesn't include buy commission, and proceeds already has sell commission deducted,
    // we need to think about this correctly:
    // - costBasis = original share cost (no commission)
    // - proceeds = sale value minus sell commission
    // - But the buy commission was already deducted from cash, so it's reflected in the final portfolio value
    // For the P&L on this trade, we show: proceeds - costBasis (net of sell commission)
    const pnl = proceeds - costBasis

    position.shares -= sellQty
    if (position.shares === 0) {
      position.avgCost = 0
      position.totalCost = 0
    }

    return {
      newCash: cash + proceeds,
      trade: {
        id: generateTradeId(),
        symbol,
        type: 'SELL',
        signalDate,
        executionDate: date,
        signalPrice,
        executionPrice,
        shares: sellQty,
        proceeds,
        pnl,
        pnlPercent: costBasis > 0 ? (pnl / costBasis) * 100 : 0,
        slippage: actualSlippage,
        slippagePct: basePrice ? ((basePrice - executionPrice) / basePrice) * 100 : 0,
        commission: commissionAmount,
        exitReason: exitReason || null, // 'stop_loss', 'take_profit', 'trailing_stop', or null
      },
    }
  } else if (action === 'short') {
    // Open a short position - sell borrowed shares
    const tradeValue = executionPrice * quantity
    const commissionAmount = tradeValue * commission
    const proceeds = tradeValue - commissionAmount

    // Check if we have an existing position
    const existingPosition = positions.get(symbol) || { shares: 0, avgCost: 0, totalCost: 0 }

    // Can't short if we already have a long position
    if (existingPosition.shares > 0) {
      return { newCash: cash, trade: null }
    }

    // For shorts, we receive proceeds but need margin (simplified: we hold proceeds)
    // Track short position with negative shares
    const newShares = existingPosition.shares - quantity
    const newTotalCost = Math.abs(existingPosition.totalCost) + tradeValue
    existingPosition.shares = newShares
    existingPosition.avgCost = newTotalCost / Math.abs(newShares)
    existingPosition.totalCost = newTotalCost
    positions.set(symbol, existingPosition)

    return {
      newCash: cash + proceeds, // Receive proceeds from short sale
      trade: {
        id: generateTradeId(),
        symbol,
        type: 'SHORT',
        signalDate,
        executionDate: date,
        signalPrice,
        executionPrice,
        shares: quantity,
        proceeds,
        slippage: actualSlippage,
        slippagePct: basePrice ? ((basePrice - executionPrice) / basePrice) * 100 : 0,
        commission: commissionAmount,
      },
    }
  } else if (action === 'cover') {
    // Close short position - buy back shares
    const position = positions.get(symbol)
    if (!position || position.shares >= 0) {
      return { newCash: cash, trade: null }
    }

    const coverQty = Math.min(quantity, Math.abs(position.shares))
    const tradeValue = executionPrice * coverQty
    const commissionAmount = tradeValue * commission
    const totalCost = tradeValue + commissionAmount

    if (totalCost > cash) {
      // Adjust quantity to what we can afford
      const affordableQty = Math.floor(cash / (executionPrice * (1 + commission)))
      if (affordableQty <= 0) return { newCash: cash, trade: null }
      return executeOrder(
        { ...order, quantity: affordableQty },
        executionPrice,
        cash,
        positions,
        commission,
        date,
        basePrice
      )
    }

    // Cost basis for short is the price we sold at
    const costBasis = position.avgCost * coverQty

    // P&L for short = (sell price - buy back price) * shares
    // costBasis = what we sold at, tradeValue = what we're buying back at
    const pnl = costBasis - tradeValue - commissionAmount

    position.shares += coverQty // Reduce short position (move toward 0)
    if (position.shares === 0) {
      position.avgCost = 0
      position.totalCost = 0
    }

    return {
      newCash: cash - totalCost,
      trade: {
        id: generateTradeId(),
        symbol,
        type: 'COVER',
        signalDate,
        executionDate: date,
        signalPrice,
        executionPrice,
        shares: coverQty,
        cost: totalCost,
        pnl,
        pnlPercent: costBasis > 0 ? (pnl / costBasis) * 100 : 0,
        slippage: actualSlippage,
        slippagePct: basePrice ? ((executionPrice - basePrice) / basePrice) * 100 : 0,
        commission: commissionAmount,
        exitReason: exitReason || null,
      },
    }
  }

  return { newCash: cash, trade: null }
}

/**
 * Calculate total portfolio value
 */
function calculatePortfolioValue(cash, positions, symbolData) {
  let value = cash

  for (const [symbol, position] of positions) {
    if (position.shares !== 0) {
      const data = symbolData.get(symbol)
      if (data) {
        if (position.shares > 0) {
          // Long position: add current value
          value += position.shares * data.bar.close
        } else {
          // Short position: liability = current price - entry price
          // We received avgCost when we shorted, now we owe current price
          // Net value = avgCost - currentPrice for each share
          const absShares = Math.abs(position.shares)
          const shortProceeds = absShares * position.avgCost // What we received
          const currentLiability = absShares * data.bar.close // What we owe
          value += shortProceeds - currentLiability // Net P&L from short
        }
      }
    }
  }

  return value
}

/**
 * Downsample equity curve for charting
 */
function downsampleEquityCurve(curve, maxPoints) {
  if (curve.length <= maxPoints) return curve

  const result = []
  const step = curve.length / maxPoints

  for (let i = 0; i < maxPoints; i++) {
    const index = Math.min(Math.floor(i * step), curve.length - 1)
    result.push(curve[index])
  }

  // Always include the last point
  result[result.length - 1] = curve[curve.length - 1]

  return result
}

/**
 * Calculate monthly returns
 */
function calculateMonthlyReturns(equityWithDates) {
  if (!equityWithDates || equityWithDates.length < 2) return []

  const monthlyData = new Map()

  for (const { date, value } of equityWithDates) {
    const month = date.substring(0, 7)
    if (!monthlyData.has(month)) {
      monthlyData.set(month, { first: value, last: value })
    } else {
      monthlyData.get(month).last = value
    }
  }

  const returns = []
  const months = [...monthlyData.keys()].sort()

  for (let i = 1; i < months.length; i++) {
    const prevValue = monthlyData.get(months[i - 1]).last
    const currValue = monthlyData.get(months[i]).last
    const ret = ((currValue - prevValue) / prevValue) * 100

    returns.push(Number(ret.toFixed(2)))
  }

  return returns
}

/**
 * Get strategy by ID
 */
function getStrategy(strategyId) {
  const strategies = {
    ma_crossover: maCrossoverStrategy,
    rsi_momentum: rsiMomentumStrategy,
    breakout: breakoutStrategy,
    mean_reversion: meanReversionStrategy,
    trend_following: trendFollowingStrategy,
  }

  return strategies[strategyId]
}

// ============ Strategy Implementations ============

/**
 * Moving Average Crossover Strategy
 * Buy when 50 SMA crosses above 200 SMA
 * Sell when 50 SMA crosses below 200 SMA
 * Short when 50 SMA crosses below 200 SMA (if enabled)
 */
const maCrossoverStrategy = {
  name: 'Moving Average Crossover',
  description: '50/200 day MA strategy',

  generateSignal({
    symbol: _symbol,
    bar,
    indicators,
    index: _index,
    position,
    cash: _cash,
    portfolioValue,
    enableShortSelling,
  }) {
    const sma50 = indicators.sma50
    const sma200 = indicators.sma200

    if (sma50 === null || sma200 === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Golden cross - buy signal (or cover short)
    if (sma50 > sma200) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares) }
      }
      if (noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'buy', quantity: shares }
        }
      }
    }

    // Death cross - sell signal (or open short)
    if (sma50 < sma200) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares }
      }
      if (enableShortSelling && noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'short', quantity: shares }
        }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * RSI Momentum Strategy
 * Buy when RSI < 30 (oversold)
 * Sell when RSI > 70 (overbought)
 * Short when RSI > 70 (if enabled)
 */
const rsiMomentumStrategy = {
  name: 'RSI Momentum',
  description: 'Buy oversold, sell overbought',

  generateSignal({
    symbol: _symbol,
    bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue,
    enableShortSelling,
  }) {
    const rsi = indicators.rsi14

    if (rsi === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Oversold - buy (or cover short)
    if (rsi < 30) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares) }
      }
      if (noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'buy', quantity: shares }
        }
      }
    }

    // Overbought - sell (or open short)
    if (rsi > 70) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares }
      }
      if (enableShortSelling && noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'short', quantity: shares }
        }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * Breakout Strategy
 * Buy when price breaks 52-week high
 * Sell when price drops below 20-day SMA
 * Short on 52-week lows (if enabled)
 */
const breakoutStrategy = {
  name: 'Breakout Strategy',
  description: 'Buy on 52-week highs',

  generateSignal({
    symbol: _symbol,
    bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue,
    enableShortSelling,
  }) {
    const highest52 = indicators.highest52Week
    const lowest52 = indicators.lowest52Week
    const sma20 = indicators.sma20

    if (highest52 === null || sma20 === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // New 52-week high - buy (or cover short)
    if (bar.high >= highest52) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares) }
      }
      if (noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'buy', quantity: shares }
        }
      }
    }

    // Price below 20 SMA - exit long
    if (bar.close < sma20 && hasLongPosition) {
      return { action: 'sell', quantity: position.shares }
    }

    // New 52-week low - short (if enabled)
    if (enableShortSelling && lowest52 !== null && bar.low <= lowest52 && noPosition) {
      const positionSize = portfolioValue * 0.95
      const shares = Math.floor(positionSize / bar.close)
      if (shares > 0) {
        return { action: 'short', quantity: shares }
      }
    }

    // Price above 20 SMA - exit short
    if (bar.close > sma20 && hasShortPosition) {
      return { action: 'cover', quantity: Math.abs(position.shares) }
    }

    return { action: 'hold' }
  },
}

/**
 * Mean Reversion Strategy
 * Buy when price touches lower Bollinger Band
 * Sell when price touches upper Bollinger Band
 * Short at upper band (if enabled)
 */
const meanReversionStrategy = {
  name: 'Mean Reversion',
  description: 'Buy dips, sell rallies',

  generateSignal({
    symbol: _symbol,
    bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue,
    enableShortSelling,
  }) {
    const bb = indicators.bollingerBands
    if (!bb || bb.lower === null || bb.upper === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Price at lower band - buy (or cover short)
    if (bar.low <= bb.lower) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares) }
      }
      if (noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'buy', quantity: shares }
        }
      }
    }

    // Price at upper band - sell (or open short)
    if (bar.high >= bb.upper) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares }
      }
      if (enableShortSelling && noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'short', quantity: shares }
        }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * Trend Following Strategy
 * Buy when price above EMA and MACD positive
 * Sell when MACD crosses below signal or price below EMA
 * Short on downtrend (if enabled)
 */
const trendFollowingStrategy = {
  name: 'Trend Following',
  description: 'Follow the trend with stops',

  generateSignal({
    symbol: _symbol,
    bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue,
    enableShortSelling,
  }) {
    const ema26 = indicators.ema26
    const macdData = indicators.macd

    if (ema26 === null || !macdData || macdData.macd === null) {
      return { action: 'hold' }
    }

    const macdLine = macdData.macd
    const _signalLine = macdData.signal
    const histogram = macdData.histogram

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    const isUptrend = bar.close > ema26 && macdLine > 0 && histogram > 0
    const isDowntrend = bar.close < ema26 && macdLine < 0 && histogram < 0

    // Uptrend confirmed - buy (or cover short)
    if (isUptrend) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares) }
      }
      if (noPosition) {
        const positionSize = portfolioValue * 0.95
        const shares = Math.floor(positionSize / bar.close)
        if (shares > 0) {
          return { action: 'buy', quantity: shares }
        }
      }
    }

    // Trend weakening - sell long
    if ((bar.close < ema26 || histogram < 0) && hasLongPosition) {
      return { action: 'sell', quantity: position.shares }
    }

    // Downtrend confirmed - short (if enabled)
    if (enableShortSelling && isDowntrend && noPosition) {
      const positionSize = portfolioValue * 0.95
      const shares = Math.floor(positionSize / bar.close)
      if (shares > 0) {
        return { action: 'short', quantity: shares }
      }
    }

    // Trend reversing up - cover short
    if ((bar.close > ema26 || histogram > 0) && hasShortPosition) {
      return { action: 'cover', quantity: Math.abs(position.shares) }
    }

    return { action: 'hold' }
  },
}

export { getStrategy }
// Re-export calculateSlippage for backwards compatibility
export { calculateSlippage } from './slippage'
