/**
 * Strategy Worker - Sandboxed execution environment for user strategies
 *
 * This Web Worker provides isolation from the main thread, preventing
 * malicious code from accessing localStorage, DOM, or other browser APIs.
 */

// Disable dangerous globals in worker scope
const dangerousGlobals = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource',
  'importScripts', 'indexedDB', 'caches', 'localStorage', 'sessionStorage'
]

dangerousGlobals.forEach(name => {
  if (name in self) {
    self[name] = undefined
  }
})

// Safe math and utility functions available to strategies
const safeMath = {
  abs: Math.abs,
  ceil: Math.ceil,
  floor: Math.floor,
  max: Math.max,
  min: Math.min,
  pow: Math.pow,
  round: Math.round,
  sqrt: Math.sqrt,
  log: Math.log,
  exp: Math.exp,
  sign: Math.sign,
  random: Math.random
}

// Handle messages from main thread
self.onmessage = function(e) {
  const { type, payload, id } = e.data

  try {
    switch (type) {
      case 'compile':
        handleCompile(payload, id)
        break
      case 'execute':
        handleExecute(payload, id)
        break
      case 'validate':
        handleValidate(payload, id)
        break
      default:
        throw new Error(`Unknown message type: ${type}`)
    }
  } catch (error) {
    self.postMessage({
      id,
      success: false,
      error: error.message,
      line: extractLineNumber(error)
    })
  }
}

/**
 * Compile strategy code and validate structure
 */
function handleCompile(payload, id) {
  const { code } = payload

  // Create a restricted Function instead of eval
  // This prevents access to the closure scope
  const wrappedCode = `
    'use strict';
    const Math = this.Math;
    ${code}
  `

  // Execute with restricted context
  const restrictedContext = { Math: safeMath }
  const fn = new Function(wrappedCode)
  const strategy = fn.call(restrictedContext)

  // Validate strategy structure
  validateStrategy(strategy)

  self.postMessage({
    id,
    success: true,
    strategy: {
      name: strategy.name,
      description: strategy.description || 'Custom code strategy',
      hasOnInit: typeof strategy.onInit === 'function',
      hasOnEnd: typeof strategy.onEnd === 'function'
    }
  })
}

/**
 * Execute strategy's onBar function for a single bar
 */
function handleExecute(payload, id) {
  const { code, bar, indicators, position, context } = payload

  // Recreate the strategy function
  const wrappedCode = `
    'use strict';
    const Math = this.Math;
    ${code}
  `

  const restrictedContext = { Math: safeMath }
  const fn = new Function(wrappedCode)
  const strategy = fn.call(restrictedContext)

  // Initialize context state if needed
  if (!context.initialized && strategy.onInit) {
    strategy.onInit(context)
    context.initialized = true
  }

  // Execute onBar
  const signal = strategy.onBar(bar, indicators, position, context)

  self.postMessage({
    id,
    success: true,
    signal: normalizeSignal(signal),
    context: context
  })
}

/**
 * Validate code without executing strategy logic
 */
function handleValidate(payload, id) {
  const { code } = payload

  // Try to parse the code
  const wrappedCode = `
    'use strict';
    const Math = this.Math;
    ${code}
  `

  const restrictedContext = { Math: safeMath }
  const fn = new Function(wrappedCode)
  const strategy = fn.call(restrictedContext)

  validateStrategy(strategy)

  self.postMessage({
    id,
    success: true,
    valid: true,
    name: strategy.name,
    description: strategy.description,
    hasOnInit: typeof strategy.onInit === 'function',
    hasOnEnd: typeof strategy.onEnd === 'function'
  })
}

/**
 * Validate strategy object structure
 */
function validateStrategy(strategy) {
  if (!strategy || typeof strategy !== 'object') {
    throw new Error('Strategy must be an object. Make sure the last line exports the strategy.')
  }

  if (!strategy.name || typeof strategy.name !== 'string') {
    throw new Error('Strategy must have a "name" property (string)')
  }

  if (typeof strategy.onBar !== 'function') {
    throw new Error('Strategy must have an "onBar" function')
  }

  if (strategy.onInit && typeof strategy.onInit !== 'function') {
    throw new Error('onInit must be a function if provided')
  }

  if (strategy.onEnd && typeof strategy.onEnd !== 'function') {
    throw new Error('onEnd must be a function if provided')
  }
}

/**
 * Normalize signal to consistent structure
 */
function normalizeSignal(signal) {
  if (signal == null) {
    return { action: 'hold' }
  }

  if (typeof signal !== 'object') {
    return { action: 'hold' }
  }

  const validActions = ['buy', 'sell', 'short', 'cover', 'hold']
  const action = (signal.action || 'hold').toLowerCase()

  if (!validActions.includes(action)) {
    return { action: 'hold' }
  }

  let size = signal.size
  if (typeof size === 'string') {
    if (size === 'all') {
      size = 1.0
    } else if (size.endsWith('%')) {
      size = parseFloat(size) / 100
    } else {
      size = parseFloat(size)
    }
  }

  return {
    action,
    size: size || 0.95,
    type: signal.type || 'market',
    limitPrice: signal.limitPrice,
    stopPrice: signal.stopPrice,
    stopLoss: signal.stopLoss,
    takeProfit: signal.takeProfit,
    trailingStop: signal.trailingStop
  }
}

/**
 * Extract line number from error
 */
function extractLineNumber(error) {
  if (!error.stack) return null

  const match = error.stack.match(/<anonymous>:(\d+):/)
  if (match) {
    return Math.max(1, parseInt(match[1], 10) - 4) // Adjust for wrapper lines
  }

  return null
}
