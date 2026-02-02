/**
 * Code Strategy Runner
 * Executes JavaScript-based trading strategies with sandboxed Web Worker isolation
 *
 * SECURITY: All user code is executed in an isolated Web Worker that has no access to:
 * - localStorage, sessionStorage, indexedDB
 * - fetch, XMLHttpRequest, WebSocket
 * - DOM, window, document
 * - importScripts
 */

let workerInstance = null
let messageId = 0
const pendingMessages = new Map()

/**
 * Get or create the strategy worker instance
 * @returns {Worker} Web Worker instance
 */
function getWorker() {
  if (!workerInstance) {
    // Create worker from the worker file
    workerInstance = new Worker(
      new URL('./strategyWorker.js', import.meta.url),
      { type: 'module' }
    )

    // Handle messages from worker
    workerInstance.onmessage = (e) => {
      const { id, ...result } = e.data
      const pending = pendingMessages.get(id)
      if (pending) {
        pendingMessages.delete(id)
        pending.resolve(result)
      }
    }

    // Handle worker errors
    workerInstance.onerror = (error) => {
      console.error('Strategy worker error:', error)
      // Reject all pending messages
      pendingMessages.forEach((pending) => {
        pending.reject(new Error('Strategy worker crashed'))
      })
      pendingMessages.clear()
      // Recreate worker on next use
      workerInstance = null
    }
  }

  return workerInstance
}

/**
 * Send a message to the worker and wait for response
 * @param {string} type - Message type
 * @param {Object} payload - Message payload
 * @param {number} timeout - Timeout in milliseconds (default 5000)
 * @returns {Promise<Object>} Worker response
 */
function sendToWorker(type, payload, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const id = ++messageId
    const worker = getWorker()

    // Set up timeout
    const timeoutId = setTimeout(() => {
      pendingMessages.delete(id)
      reject(new Error('Strategy execution timeout - code may contain infinite loop'))
    }, timeout)

    // Store pending message handler
    pendingMessages.set(id, {
      resolve: (result) => {
        clearTimeout(timeoutId)
        resolve(result)
      },
      reject: (error) => {
        clearTimeout(timeoutId)
        reject(error)
      }
    })

    // Send message to worker
    worker.postMessage({ type, payload, id })
  })
}

/**
 * Compile a code-based strategy from source code
 * @param {string} code - JavaScript strategy source code
 * @returns {Promise<Object>} Compiled strategy object or error
 */
export async function compileCodeStrategy(code) {
  try {
    const result = await sendToWorker('compile', { code })

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        line: result.line
      }
    }

    // Create a wrapper strategy that communicates with the worker
    const strategy = createWorkerStrategy(code, result.strategy)

    return {
      success: true,
      strategy
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
      line: null
    }
  }
}

/**
 * Create a strategy object that executes via the worker
 * @param {string} code - Original strategy code
 * @param {Object} metadata - Strategy metadata from compilation
 * @returns {Object} Strategy object
 */
function createWorkerStrategy(code, metadata) {
  const context = {
    state: {},
    initialized: false
  }

  return {
    id: `code_${Date.now()}`,
    name: metadata.name,
    description: metadata.description,
    type: 'code',

    // Initialize function
    initialize: (ctx) => {
      Object.assign(context, {
        cash: ctx.cash || 0,
        equity: ctx.equity || 0,
        initialCapital: ctx.initialCapital || 0
      })
    },

    // Generate signal for each bar (synchronous wrapper)
    generateSignal: (bar, indicators, position, portfolioState) => {
      // Update context
      context.cash = portfolioState?.cash || 0
      context.equity = portfolioState?.equity || 0

      // For synchronous compatibility, we use a pre-compiled approach
      // The actual execution happens in the engine's async flow
      return {
        action: 'pending',
        _async: true,
        _code: code,
        _bar: bar,
        _indicators: formatIndicators(indicators),
        _position: formatPosition(position, bar),
        _context: context
      }
    },

    // Async version for actual execution
    generateSignalAsync: async (bar, indicators, position, portfolioState) => {
      context.cash = portfolioState?.cash || 0
      context.equity = portfolioState?.equity || 0

      const result = await sendToWorker('execute', {
        code,
        bar,
        indicators: formatIndicators(indicators),
        position: formatPosition(position, bar),
        context
      })

      if (!result.success) {
        console.error('Strategy execution error:', result.error)
        return { action: 'hold' }
      }

      // Update context state from worker
      Object.assign(context.state, result.context?.state || {})
      context.initialized = true

      return result.signal
    },

    finalize: () => {
      // Clean up if needed
    }
  }
}

/**
 * Format indicators for the strategy
 */
function formatIndicators(indicators) {
  return {
    sma20: indicators.sma20,
    sma50: indicators.sma50,
    sma200: indicators.sma200,
    ema12: indicators.ema12,
    ema26: indicators.ema26,
    rsi14: indicators.rsi,
    macd: indicators.macd,
    macdSignal: indicators.macdSignal,
    macdHistogram: indicators.macdHistogram,
    bollingerUpper: indicators.bollingerBands?.upper,
    bollingerMiddle: indicators.bollingerBands?.middle,
    bollingerLower: indicators.bollingerBands?.lower,
    atr14: indicators.atr,
    adx14: indicators.adx,
    obv: indicators.obv,
    vwap: indicators.vwap,
    stochK: indicators.stochastic?.k,
    stochD: indicators.stochastic?.d,
    cci: indicators.cci,
    williamsR: indicators.williamsR
  }
}

/**
 * Format position for the strategy
 */
function formatPosition(position, bar) {
  if (!position) return null

  const avgCost = position.avgCost || position.averageCost
  return {
    symbol: position.symbol,
    shares: position.shares,
    avgCost,
    currentPrice: bar.close,
    unrealizedPnL: (bar.close - avgCost) * position.shares,
    unrealizedPnLPercent: ((bar.close - avgCost) / avgCost) * 100
  }
}

/**
 * Convert a code strategy to the format expected by the backtest engine
 * @param {Object} compiledStrategy - Compiled strategy from compileCodeStrategy
 * @returns {Object} Strategy function compatible with backtest engine
 */
export function createEngineStrategy(compiledStrategy) {
  return compiledStrategy // Strategy is already in correct format
}

/**
 * Run a code strategy through the backtest engine
 * @param {string} code - Strategy source code
 * @returns {Promise<Object>} Engine-compatible strategy or error
 */
export async function prepareCodeStrategy(code) {
  const compiled = await compileCodeStrategy(code)

  if (!compiled.success) {
    return {
      success: false,
      error: compiled.error,
      line: compiled.line
    }
  }

  return {
    success: true,
    strategy: compiled.strategy
  }
}

/**
 * Validate strategy code without running it
 * @param {string} code - Strategy source code
 * @returns {Promise<Object>} Validation result
 */
export async function validateStrategyCode(code) {
  try {
    const result = await sendToWorker('validate', { code })

    if (!result.success) {
      return {
        valid: false,
        error: result.error,
        line: result.line
      }
    }

    return {
      valid: true,
      name: result.name,
      description: result.description,
      hasOnInit: result.hasOnInit,
      hasOnEnd: result.hasOnEnd
    }
  } catch (error) {
    return {
      valid: false,
      error: error.message
    }
  }
}

/**
 * Terminate the worker (for cleanup)
 */
export function terminateWorker() {
  if (workerInstance) {
    workerInstance.terminate()
    workerInstance = null
    pendingMessages.clear()
  }
}
