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
    strategyParams = null, // Custom strategy parameters (e.g., RSI thresholds)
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
    trades: [],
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
    // Determine custom SMA periods needed based on strategy and params
    const customSmaPeriods = getCustomSmaPeriods(strategyId, strategyParams)
    // Extract RSI period from strategy parameters (default: 14)
    const rsiPeriod = strategyParams?.rsiPeriod || 14
    const indicatorOptions = { customSmaPeriods, rsiPeriod }

    const symbolIndicators = new Map()
    for (const [symbol, data] of dataMap) {
      const indicators = calculateAllIndicators(data.data, indicatorOptions)
      symbolIndicators.set(symbol, { data: data.data, indicators })
    }

    onProgress?.({ step: 'strategy', message: 'Running strategy...', progress: 50 })

    // Step 3: Get the strategy function with custom parameters
    const strategy = customStrategy || getStrategy(strategyId, strategyParams)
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
      signalLog,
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
    results.allTrades = trades // Full trade list for export/analysis
    results.trades = trades.slice(0, 100) // Limit trades for UI display
    results.equityCurve = downsampleEquityCurve(equityCurve, 50) // For charting
    results.equityWithDates = equityWithDates
    results.monthlyReturns = calculateMonthlyReturns(equityWithDates)
    results.finalPositions = positions

    // Add raw price data for portfolio analysis (correlation, etc.)
    results.symbolPriceData = {}
    for (const [symbol, { data }] of symbolIndicators) {
      if (!data || !Array.isArray(data)) continue
      results.symbolPriceData[symbol] = data.map(d => ({
        date: d.date || d.timestamp,
        close: d.close || d.price,
      }))
    }

    // Add full OHLCV data for candlestick chart visualization
    results.ohlcvData = {}
    for (const [symbol, { data }] of symbolIndicators) {
      if (!data || !Array.isArray(data)) continue
      results.ohlcvData[symbol] = data.map(d => ({
        date: d.date,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: d.volume || 0,
      }))
    }

    // Add indicator data for chart overlays
    results.indicatorData = {}
    for (const [symbol, { data, indicators }] of symbolIndicators) {
      // Skip if data is invalid
      if (!data || !Array.isArray(data)) continue
      // Indicators are already arrays aligned with data - just pass them through
      results.indicatorData[symbol] = {
        dates: data.map(d => d.date),
        sma20: indicators.sma20 || [],
        sma50: indicators.sma50 || [],
        sma200: indicators.sma200 || [],
        ema26: indicators.ema26 || [],
        rsi14: indicators.rsi14 || [],
        bollingerUpper: indicators.bollingerBands?.upper || [],
        bollingerMiddle: indicators.bollingerBands?.middle || [],
        bollingerLower: indicators.bollingerBands?.lower || [],
      }
    }

    // Add margin/leverage data
    results.marginHistory = marginHistory || []
    results.marginCalls = marginCalls || []
    results.liquidations = liquidations || []

    // Add signal log for debugging (limit to last 200 entries for UI)
    results.signalLog = signalLog?.slice(-200) || []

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
  const signalLog = [] // Track signal generation for debugging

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

    // Generate signals for each symbol - TWO-PHASE APPROACH
    // Phase 1: Collect all signals first to count entry signals
    const collectedSignals = []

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

      // Log signal for debugging (sample every 5th day or on action signals)
      // to avoid memory bloat while still providing useful debug info
      if (signal && (i % 5 === 0 || signal.action !== 'hold')) {
        const logEntry = createSignalLogEntry(
          today.date,
          symbol,
          signal,
          indicators,
          positions.get(symbol) || null,
          strategy.name || 'Custom'
        )
        signalLog.push(logEntry)
      }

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

        collectedSignals.push({
          symbol,
          signal,
          bar,
          indicators,
        })
      }
    }

    // Phase 2: Calculate allocation based on number of entry signals
    // Count how many are entry signals (buy/short) that need capital allocation
    const entrySignals = collectedSignals.filter(
      s => s.signal.action === 'buy' || s.signal.action === 'short'
    )
    const entrySignalCount = entrySignals.length

    // Calculate per-symbol allocation for entry signals
    // This ensures total allocation doesn't exceed available capital
    const allocationPercent = positionSizingParams.percentage || 95
    const perSymbolAllocation =
      entrySignalCount > 0
        ? (portfolioValue * (allocationPercent / 100)) / entrySignalCount
        : portfolioValue * (allocationPercent / 100)

    // Phase 3: Create pending orders with proper position sizing
    for (const { symbol, signal, bar, indicators } of collectedSignals) {
      // Calculate position size based on selected method
      let quantity = signal.quantity

      // Apply position sizing for buy or short orders without explicit quantity
      if (
        (signal.action === 'buy' || signal.action === 'short') &&
        (!signal.quantity || signal.usePositionSizing)
      ) {
        // Use per-symbol allocation instead of full portfolioValue
        quantity = calculatePositionSize(positionSizing, {
          portfolioValue: perSymbolAllocation, // KEY FIX: Use divided allocation
          price: bar.close,
          winRate,
          avgWin,
          avgLoss,
          atr: indicators.atr14 || null,
          currentPositions: currentPositionCount,
          ...positionSizingParams,
          // Override percentage to 100% since we already divided allocation
          percentage: 100,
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
          stopPrice = isBuyAction ? signalPrice * (1 + stopOffset) : signalPrice * (1 - stopOffset)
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
          exitReason: signal.exitReason || null, // Propagate exit reason from signal
        })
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
    signalLog,
  }
}

/**
 * Create a signal log entry for debugging
 * @param {string} date - Current date
 * @param {string} symbol - Symbol being evaluated
 * @param {Object} signal - Signal object from strategy
 * @param {Object} indicators - Current indicator values
 * @param {Object} position - Current position (if any)
 * @param {string} strategyName - Name of strategy being used
 * @returns {Object} Log entry for signal debugging
 */
function createSignalLogEntry(date, symbol, signal, indicators, position, _strategyName) {
  // Determine primary indicator value based on strategy type
  let indicatorValue = null
  let indicatorClass = 'neutral'
  let signalType = 'neutral'
  let reason = ''

  // Extract key indicator based on common patterns
  if (indicators.rsi14 !== null && indicators.rsi14 !== undefined) {
    indicatorValue = indicators.rsi14
    if (indicatorValue < 30) {
      indicatorClass = 'oversold'
      signalType = 'oversold'
    } else if (indicatorValue > 70) {
      indicatorClass = 'overbought'
      signalType = 'overbought'
    }
  } else if (indicators.sma50 !== null && indicators.sma200 !== null) {
    // MA spread as percentage
    const spread = ((indicators.sma50 - indicators.sma200) / indicators.sma200) * 100
    indicatorValue = spread
    if (spread > 0) {
      indicatorClass = 'oversold' // bullish
      signalType = 'golden_cross'
    } else {
      indicatorClass = 'overbought' // bearish
      signalType = 'death_cross'
    }
  } else if (indicators.macdHistogram !== null && indicators.macdHistogram !== undefined) {
    indicatorValue = indicators.macdHistogram
    signalType = indicatorValue > 0 ? 'bullish' : 'bearish'
    indicatorClass = indicatorValue > 0 ? 'oversold' : 'overbought'
  }

  // Build reason string
  if (signal.action === 'hold') {
    if (position && position.shares > 0) {
      reason = 'Position open, no exit signal'
    } else if (position && position.shares < 0) {
      reason = 'Short position open, no cover signal'
    } else {
      reason = 'No entry conditions met'
    }
  } else {
    reason = signal.exitReason || `${signal.action} signal triggered`
  }

  return {
    date,
    symbol,
    action: signal.action,
    indicatorValue,
    indicatorClass,
    signalType,
    reason,
    hasPosition: position && position.shares !== 0,
    positionSize: position ? position.shares : 0,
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

  // Pre-build date-to-index maps for O(1) lookups instead of O(n) findIndex
  const dateIndexMaps = new Map()
  for (const [symbol, { data }] of symbolIndicators) {
    const map = new Map()
    for (let i = 0; i < data.length; i++) {
      map.set(data[i].date, i)
    }
    dateIndexMaps.set(symbol, map)
  }

  // Build timeline using O(1) map lookups per symbol per date
  const timeline = sortedDates.map(date => {
    const symbols = new Map()

    for (const [symbol, { data, indicators }] of symbolIndicators) {
      const index = dateIndexMaps.get(symbol)?.get(date) ?? -1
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
    // Also track total entry commission for accurate P&L calculation on sell
    const position = positions.get(symbol) || {
      shares: 0,
      avgCost: 0,
      totalCost: 0,
      totalEntryCommission: 0,
    }
    const newTotalCost = position.totalCost + tradeValue // Use tradeValue, not totalCost
    const newShares = position.shares + quantity
    position.avgCost = newTotalCost / newShares // avgCost is pure share cost, no commission
    position.shares = newShares
    position.totalCost = newTotalCost
    position.totalEntryCommission = (position.totalEntryCommission || 0) + commissionAmount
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

    // Calculate proportional entry commission for the shares being sold
    // If we bought 100 shares with $10 commission, selling 50 shares should allocate $5 entry commission
    const entryCommissionForThisSale = position.totalEntryCommission
      ? (position.totalEntryCommission * sellQty) / position.shares
      : 0

    // P&L = what we received minus what we paid for shares minus commissions on BOTH sides
    // - costBasis = original share cost (no commission)
    // - proceeds = sale value minus sell commission
    // - entryCommissionForThisSale = proportional buy-side commission
    // Net P&L reflects the true profit/loss after all transaction costs
    const pnl = proceeds - costBasis - entryCommissionForThisSale

    // Update position: reduce shares and proportionally reduce tracked entry commission
    const remainingEntryCommission = position.totalEntryCommission
      ? position.totalEntryCommission - entryCommissionForThisSale
      : 0
    position.shares -= sellQty
    if (position.shares === 0) {
      position.avgCost = 0
      position.totalCost = 0
      position.totalEntryCommission = 0
    } else {
      position.totalEntryCommission = remainingEntryCommission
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
        entryCommission: entryCommissionForThisSale, // Track entry commission allocated to this sale
        exitReason: exitReason || null, // 'stop_loss', 'take_profit', 'trailing_stop', or null
      },
    }
  } else if (action === 'short') {
    // Open a short position - sell borrowed shares
    const tradeValue = executionPrice * quantity
    const commissionAmount = tradeValue * commission
    const proceeds = tradeValue - commissionAmount

    // Check if we have an existing position
    const existingPosition = positions.get(symbol) || {
      shares: 0,
      avgCost: 0,
      totalCost: 0,
      totalEntryCommission: 0,
    }

    // Can't short if we already have a long position
    if (existingPosition.shares > 0) {
      return { newCash: cash, trade: null }
    }

    // For shorts, we receive proceeds but need margin (simplified: we hold proceeds)
    // Track short position with negative shares
    // Also track entry commission for accurate P&L on cover
    const newShares = existingPosition.shares - quantity
    const newTotalCost = Math.abs(existingPosition.totalCost) + tradeValue
    existingPosition.shares = newShares
    existingPosition.avgCost = newTotalCost / Math.abs(newShares)
    existingPosition.totalCost = newTotalCost
    existingPosition.totalEntryCommission =
      (existingPosition.totalEntryCommission || 0) + commissionAmount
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

    // Calculate proportional entry commission for the shares being covered
    const entryCommissionForThisCover = position.totalEntryCommission
      ? (position.totalEntryCommission * coverQty) / Math.abs(position.shares)
      : 0

    // P&L for short = (sell price - buy back price) * shares - commissions on BOTH sides
    // costBasis = what we sold at, tradeValue = what we're buying back at
    // Include both short entry commission and cover commission
    const pnl = costBasis - tradeValue - commissionAmount - entryCommissionForThisCover

    // Update position: reduce short and proportionally reduce tracked entry commission
    const remainingEntryCommission = position.totalEntryCommission
      ? position.totalEntryCommission - entryCommissionForThisCover
      : 0
    position.shares += coverQty // Reduce short position (move toward 0)
    if (position.shares === 0) {
      position.avgCost = 0
      position.totalCost = 0
      position.totalEntryCommission = 0
    } else {
      position.totalEntryCommission = remainingEntryCommission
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
        entryCommission: entryCommissionForThisCover, // Track entry commission allocated to this cover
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

    returns.push({ month: months[i], return: Number(ret.toFixed(2)) })
  }

  return returns
}

/**
 * Determine custom SMA periods needed based on strategy and parameters
 * @param {string} strategyId - Strategy identifier
 * @param {Object} strategyParams - Strategy parameters
 * @returns {number[]} Array of SMA periods to calculate
 */
function getCustomSmaPeriods(strategyId, strategyParams) {
  const periods = []

  if (strategyId === 'ma_crossover' && strategyParams) {
    const shortPeriod = strategyParams.shortPeriod
    const longPeriod = strategyParams.longPeriod

    // Add custom periods if they differ from standard 20/50/200
    if (shortPeriod && ![20, 50, 200].includes(shortPeriod)) {
      periods.push(shortPeriod)
    }
    if (longPeriod && ![20, 50, 200].includes(longPeriod)) {
      periods.push(longPeriod)
    }
  }

  if (strategyId === 'ma_crossover_fast' && strategyParams) {
    const shortPeriod = strategyParams.shortPeriod
    const longPeriod = strategyParams.longPeriod

    if (shortPeriod && ![20, 50, 200].includes(shortPeriod)) {
      periods.push(shortPeriod)
    }
    if (longPeriod && ![20, 50, 200].includes(longPeriod)) {
      periods.push(longPeriod)
    }
  }

  return periods
}

/**
 * Get strategy by ID with optional custom parameters
 * @param {string} strategyId - Strategy identifier
 * @param {Object} customParams - Optional custom parameters to override defaults
 * @returns {Object} Strategy object with generateSignal method
 */
function getStrategy(strategyId, customParams = null) {
  const strategies = {
    ma_crossover: maCrossoverStrategy,
    ma_crossover_fast: maCrossoverFastStrategy,
    rsi_momentum: rsiMomentumStrategy,
    rsi_aggressive: rsiAggressiveStrategy,
    breakout: breakoutStrategy,
    mean_reversion: meanReversionStrategy,
    trend_following: trendFollowingStrategy,
  }

  const strategy = strategies[strategyId]
  if (!strategy) return null

  // If custom parameters provided, wrap the strategy to inject them
  if (customParams) {
    return {
      ...strategy,
      generateSignal: args => strategy.generateSignal({ ...args, strategyParams: customParams }),
    }
  }

  return strategy
}

// ============ Strategy Implementations ============

/**
 * Moving Average Crossover Strategy
 * Buy when fast SMA crosses above slow SMA (golden cross)
 * Sell when fast SMA crosses below slow SMA (death cross)
 * Short when death cross (if enabled)
 *
 * Configurable parameters:
 * - shortPeriod: Fast MA period (default: 50)
 * - longPeriod: Slow MA period (default: 200)
 *
 * Now supports custom periods - indicators are dynamically calculated.
 */
const maCrossoverStrategy = {
  name: 'Moving Average Crossover',
  description: '50/200 day MA strategy',

  generateSignal({
    symbol: _symbol,
    bar: _bar,
    indicators,
    index: _index,
    position,
    cash: _cash,
    portfolioValue: _portfolioValue,
    enableShortSelling,
    strategyParams = {},
  }) {
    // Get configurable periods with defaults
    const shortPeriod = strategyParams.shortPeriod ?? 50
    const longPeriod = strategyParams.longPeriod ?? 200

    // Get SMA values dynamically based on configured periods
    const shortSma = indicators[`sma${shortPeriod}`]
    const longSma = indicators[`sma${longPeriod}`]

    if (shortSma === null || shortSma === undefined || longSma === null || longSma === undefined) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Golden cross - buy signal (or cover short)
    if (shortSma > longSma) {
      if (hasShortPosition) {
        return {
          action: 'cover',
          quantity: Math.abs(position.shares),
          exitReason: 'ma_golden_cross',
        }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Death cross - sell signal (or open short)
    if (shortSma < longSma) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares, exitReason: 'ma_death_cross' }
      }
      if (enableShortSelling && noPosition) {
        return { action: 'short', usePositionSizing: true }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * MA Crossover Fast Strategy
 * Uses 20/50 day MA for more frequent signals compared to standard 50/200
 * Buy when fast SMA crosses above slow SMA
 * Sell when fast SMA crosses below slow SMA
 * Short when death cross (if enabled)
 *
 * Now supports custom periods - indicators are dynamically calculated.
 */
const maCrossoverFastStrategy = {
  name: 'MA Crossover (Fast)',
  description: '20/50 day MA for more frequent signals',

  generateSignal({
    symbol: _symbol,
    bar: _bar,
    indicators,
    index: _index,
    position,
    cash: _cash,
    portfolioValue: _portfolioValue,
    enableShortSelling,
    strategyParams = {},
  }) {
    // Get configurable periods with defaults
    const shortPeriod = strategyParams.shortPeriod ?? 20
    const longPeriod = strategyParams.longPeriod ?? 50

    // Get SMA values dynamically based on configured periods
    const shortSma = indicators[`sma${shortPeriod}`]
    const longSma = indicators[`sma${longPeriod}`]

    if (shortSma === null || shortSma === undefined || longSma === null || longSma === undefined) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Golden cross - buy signal (or cover short)
    if (shortSma > longSma) {
      if (hasShortPosition) {
        return {
          action: 'cover',
          quantity: Math.abs(position.shares),
          exitReason: 'ma_golden_cross',
        }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Death cross - sell signal (or open short)
    if (shortSma < longSma) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares, exitReason: 'ma_death_cross' }
      }
      if (enableShortSelling && noPosition) {
        return { action: 'short', usePositionSizing: true }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * RSI Momentum Strategy
 * Buy when RSI < oversoldThreshold (default: 30)
 * Sell when RSI > overboughtThreshold (default: 70)
 * Short when RSI > overboughtThreshold (if enabled)
 *
 * Configurable parameters:
 * - oversoldThreshold: RSI level to trigger buy (default: 30)
 * - overboughtThreshold: RSI level to trigger sell (default: 70)
 */
const rsiMomentumStrategy = {
  name: 'RSI Momentum',
  description: 'Buy oversold, sell overbought',

  generateSignal({
    symbol: _symbol,
    bar: _bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue: _portfolioValue,
    enableShortSelling,
    strategyParams = {},
  }) {
    // Get configurable thresholds with defaults
    const oversoldThreshold = strategyParams.oversoldThreshold ?? 30
    const overboughtThreshold = strategyParams.overboughtThreshold ?? 70

    const rsi = indicators.rsi14

    if (rsi === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Oversold - buy (or cover short)
    if (rsi < oversoldThreshold) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares), exitReason: 'rsi_oversold' }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Overbought - sell (or open short)
    if (rsi > overboughtThreshold) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares, exitReason: 'rsi_overbought' }
      }
      if (enableShortSelling && noPosition) {
        return { action: 'short', usePositionSizing: true }
      }
    }

    return { action: 'hold' }
  },
}

/**
 * RSI Aggressive Strategy
 * More frequent trades with 20/80 thresholds (compared to 30/70 for standard RSI)
 * Buy when RSI < oversoldThreshold (default: 20)
 * Sell when RSI > overboughtThreshold (default: 80)
 * Short when RSI > overboughtThreshold (if enabled)
 *
 * Configurable parameters:
 * - oversoldThreshold: RSI level to trigger buy (default: 20)
 * - overboughtThreshold: RSI level to trigger sell (default: 80)
 */
const rsiAggressiveStrategy = {
  name: 'RSI Aggressive',
  description: 'More frequent trades with 20/80 thresholds',

  generateSignal({
    symbol: _symbol,
    bar: _bar,
    indicators,
    position,
    cash: _cash,
    portfolioValue: _portfolioValue,
    enableShortSelling,
    strategyParams = {},
  }) {
    // Get configurable thresholds with aggressive defaults (20/80)
    const oversoldThreshold = strategyParams.oversoldThreshold ?? 20
    const overboughtThreshold = strategyParams.overboughtThreshold ?? 80

    const rsi = indicators.rsi14

    if (rsi === null) {
      return { action: 'hold' }
    }

    const hasLongPosition = position && position.shares > 0
    const hasShortPosition = position && position.shares < 0
    const noPosition = !position || position.shares === 0

    // Oversold - buy (or cover short)
    if (rsi < oversoldThreshold) {
      if (hasShortPosition) {
        return { action: 'cover', quantity: Math.abs(position.shares), exitReason: 'rsi_oversold' }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Overbought - sell (or open short)
    if (rsi > overboughtThreshold) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares, exitReason: 'rsi_overbought' }
      }
      if (enableShortSelling && noPosition) {
        return { action: 'short', usePositionSizing: true }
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
    portfolioValue: _portfolioValue,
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
        return {
          action: 'cover',
          quantity: Math.abs(position.shares),
          exitReason: 'breakout_52w_high',
        }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Price below 20 SMA - exit long
    if (bar.close < sma20 && hasLongPosition) {
      return { action: 'sell', quantity: position.shares, exitReason: 'price_below_sma20' }
    }

    // New 52-week low - short (if enabled)
    if (enableShortSelling && lowest52 !== null && bar.low <= lowest52 && noPosition) {
      return { action: 'short', usePositionSizing: true }
    }

    // Price above 20 SMA - exit short
    if (bar.close > sma20 && hasShortPosition) {
      return {
        action: 'cover',
        quantity: Math.abs(position.shares),
        exitReason: 'price_above_sma20',
      }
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
    portfolioValue: _portfolioValue,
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
        return {
          action: 'cover',
          quantity: Math.abs(position.shares),
          exitReason: 'bollinger_lower_band',
        }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Price at upper band - sell (or open short)
    if (bar.high >= bb.upper) {
      if (hasLongPosition) {
        return { action: 'sell', quantity: position.shares, exitReason: 'bollinger_upper_band' }
      }
      if (enableShortSelling && noPosition) {
        return { action: 'short', usePositionSizing: true }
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
    portfolioValue: _portfolioValue,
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
        return {
          action: 'cover',
          quantity: Math.abs(position.shares),
          exitReason: 'trend_reversal_up',
        }
      }
      if (noPosition) {
        return { action: 'buy', usePositionSizing: true }
      }
    }

    // Trend weakening - sell long
    if ((bar.close < ema26 || histogram < 0) && hasLongPosition) {
      return { action: 'sell', quantity: position.shares, exitReason: 'trend_weakening' }
    }

    // Downtrend confirmed - short (if enabled)
    if (enableShortSelling && isDowntrend && noPosition) {
      return { action: 'short', usePositionSizing: true }
    }

    // Trend reversing up - cover short
    if ((bar.close > ema26 || histogram > 0) && hasShortPosition) {
      return {
        action: 'cover',
        quantity: Math.abs(position.shares),
        exitReason: 'trend_reversal_up',
      }
    }

    return { action: 'hold' }
  },
}

export { getStrategy }
// Re-export calculateSlippage for backwards compatibility
export { calculateSlippage } from './slippage'
