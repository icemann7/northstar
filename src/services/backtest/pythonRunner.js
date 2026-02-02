/**
 * Python Strategy Runner using Pyodide
 *
 * Enables writing trading strategies in Python that run client-side
 * using WebAssembly Python (Pyodide).
 *
 * Note: Pyodide loads ~10MB on first use, but provides a full Python 3.11 runtime.
 */

// CDN URL for Pyodide
const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/'

// Pyodide instance (lazily loaded)
let pyodideInstance = null
let pyodideLoading = false
let loadPromise = null

/**
 * Initialize Pyodide - loads the Python runtime
 * This is lazy-loaded on first use to avoid impacting initial page load.
 *
 * @param {Function} onProgress - Progress callback (0-100)
 * @returns {Promise<Object>} Pyodide instance
 */
export async function initializePyodide(onProgress = () => {}) {
  if (pyodideInstance) {
    return pyodideInstance
  }

  if (pyodideLoading) {
    return loadPromise
  }

  pyodideLoading = true
  onProgress(5)

  loadPromise = new Promise(async (resolve, reject) => {
    try {
      // Dynamically load Pyodide script
      if (!window.loadPyodide) {
        onProgress(10)
        await loadScript(`${PYODIDE_CDN}pyodide.js`)
        onProgress(30)
      }

      // Initialize Pyodide
      onProgress(35)
      pyodideInstance = await window.loadPyodide({
        indexURL: PYODIDE_CDN,
        stdout: (text) => console.log('[Python]', text),
        stderr: (text) => console.error('[Python]', text)
      })

      onProgress(70)

      // Load numpy for numerical operations
      await pyodideInstance.loadPackage('numpy')
      onProgress(90)

      // Set up the strategy execution environment
      await setupPythonEnvironment(pyodideInstance)
      onProgress(100)

      pyodideLoading = false
      resolve(pyodideInstance)

    } catch (error) {
      pyodideLoading = false
      pyodideInstance = null
      reject(new Error(`Failed to initialize Python runtime: ${error.message}`))
    }
  })

  return loadPromise
}

/**
 * Load a script dynamically
 */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = resolve
    script.onerror = () => reject(new Error(`Failed to load ${src}`))
    document.head.appendChild(script)
  })
}

/**
 * Set up the Python environment with trading helper functions
 */
async function setupPythonEnvironment(pyodide) {
  await pyodide.runPythonAsync(`
import numpy as np
import json
from dataclasses import dataclass
from typing import Optional, Dict, Any, List

# Bar data class
@dataclass
class Bar:
    date: str
    open: float
    high: float
    low: float
    close: float
    volume: float

# Position data class
@dataclass
class Position:
    symbol: str
    shares: int
    avg_cost: float
    current_price: float
    unrealized_pnl: float
    unrealized_pnl_percent: float

# Context class
class Context:
    def __init__(self, data: dict):
        self.state = {}
        self.cash = data.get('cash', 10000)
        self.equity = data.get('equity', 10000)
        self.initial_capital = data.get('initialCapital', 10000)
        self._positions = data.get('positions', {})

    @property
    def positions(self) -> Dict[str, Position]:
        return {
            k: Position(
                symbol=v.get('symbol', k),
                shares=v.get('shares', 0),
                avg_cost=v.get('avgCost', 0),
                current_price=v.get('currentPrice', 0),
                unrealized_pnl=v.get('unrealizedPnL', 0),
                unrealized_pnl_percent=v.get('unrealizedPnLPercent', 0)
            )
            for k, v in self._positions.items()
        }

# Indicators class
class Indicators:
    def __init__(self, data: dict):
        self.sma20 = data.get('sma20', 0)
        self.sma50 = data.get('sma50', 0)
        self.sma200 = data.get('sma200', 0)
        self.ema12 = data.get('ema12', 0)
        self.ema26 = data.get('ema26', 0)
        self.rsi14 = data.get('rsi14', 50)
        self.macd = data.get('macd', 0)
        self.macd_signal = data.get('macdSignal', 0)
        self.macd_histogram = data.get('macdHistogram', 0)
        self.bollinger_upper = data.get('bollingerUpper', 0)
        self.bollinger_middle = data.get('bollingerMiddle', 0)
        self.bollinger_lower = data.get('bollingerLower', 0)
        self.atr14 = data.get('atr14', 0)
        self.adx14 = data.get('adx14', 0)
        self.obv = data.get('obv', 0)
        self.vwap = data.get('vwap', 0)

# Global strategy instance holder
_strategy_instance = None

def register_strategy(strategy_class):
    """Register a strategy class to be used"""
    global _strategy_instance
    _strategy_instance = strategy_class()
    return strategy_class

def get_strategy():
    """Get the registered strategy"""
    return _strategy_instance

# Signal creation helper
def buy(size='95%', stop_loss=None, take_profit=None, trailing_stop=None):
    signal = {'action': 'buy', 'size': size}
    if stop_loss: signal['stopLoss'] = stop_loss
    if take_profit: signal['takeProfit'] = take_profit
    if trailing_stop: signal['trailingStop'] = trailing_stop
    return signal

def sell(size='all'):
    return {'action': 'sell', 'size': size}

def hold():
    return None

print("Python trading environment initialized")
`)
}

/**
 * Validate Python strategy code
 *
 * @param {string} code - Python strategy code
 * @returns {Promise<Object>} Validation result
 */
export async function validatePythonCode(code) {
  try {
    const pyodide = await initializePyodide()

    // Try to compile the code to check for syntax errors
    await pyodide.runPythonAsync(`
import ast
code = """${code.replace(/\\/g, '\\\\').replace(/"""/g, '\\"\\"\\"')}"""
ast.parse(code)
    `)

    // Check if it defines a strategy class with on_bar method
    const hasOnBar = code.includes('def on_bar') || code.includes('def onBar')
    if (!hasOnBar) {
      return {
        valid: false,
        error: 'Strategy must define an on_bar(self, bar, indicators, position, context) method'
      }
    }

    // Extract strategy name from class definition
    const classMatch = code.match(/class\s+(\w+)/)
    const name = classMatch ? classMatch[1] : 'PythonStrategy'

    return {
      valid: true,
      name: name,
      description: 'Python Strategy'
    }

  } catch (error) {
    const message = error.message || String(error)

    // Try to extract line number from Python error
    const lineMatch = message.match(/line (\d+)/)
    const line = lineMatch ? parseInt(lineMatch[1], 10) : null

    return {
      valid: false,
      error: message,
      line: line
    }
  }
}

/**
 * Execute a Python strategy on bar data
 *
 * @param {string} code - Python strategy code
 * @param {Object} barData - OHLCV data for current bar
 * @param {Object} indicators - Technical indicators
 * @param {Object|null} position - Current position or null
 * @param {Object} context - Trading context (cash, equity, etc.)
 * @returns {Promise<Object|null>} Trade signal or null
 */
export async function executePythonStrategy(code, barData, indicators, position, context) {
  try {
    const pyodide = await initializePyodide()

    // Execute the strategy code to define the class
    await pyodide.runPythonAsync(code)

    // Call the strategy's on_bar method
    const result = await pyodide.runPythonAsync(`
import json

# Get the strategy
strategy = get_strategy()
if strategy is None:
    raise ValueError("No strategy registered. Use @register_strategy decorator on your strategy class.")

# Create data objects
bar_data = ${JSON.stringify(barData)}
bar = Bar(
    date=bar_data.get('date', ''),
    open=bar_data.get('open', 0),
    high=bar_data.get('high', 0),
    low=bar_data.get('low', 0),
    close=bar_data.get('close', 0),
    volume=bar_data.get('volume', 0)
)

indicators_data = ${JSON.stringify(indicators)}
indicators = Indicators(indicators_data)

position_data = ${JSON.stringify(position)}
position = Position(
    symbol=position_data.get('symbol', ''),
    shares=position_data.get('shares', 0),
    avg_cost=position_data.get('avgCost', 0),
    current_price=position_data.get('currentPrice', 0),
    unrealized_pnl=position_data.get('unrealizedPnL', 0),
    unrealized_pnl_percent=position_data.get('unrealizedPnLPercent', 0)
) if position_data else None

context_data = ${JSON.stringify(context)}
ctx = Context(context_data)

# Execute strategy
signal = strategy.on_bar(bar, indicators, position, ctx)

# Return result as JSON
json.dumps(signal) if signal else 'null'
    `)

    // Parse the result
    if (result === 'null' || result === 'None' || !result) {
      return null
    }

    return JSON.parse(result)

  } catch (error) {
    console.error('Python strategy execution error:', error)
    throw new Error(`Strategy execution failed: ${error.message}`)
  }
}

/**
 * Check if Python runtime is loaded
 */
export function isPythonReady() {
  return pyodideInstance !== null
}

/**
 * Get Python runtime status
 */
export function getPythonStatus() {
  if (pyodideInstance) {
    return { status: 'ready', message: 'Python runtime loaded' }
  }
  if (pyodideLoading) {
    return { status: 'loading', message: 'Loading Python runtime...' }
  }
  return { status: 'unloaded', message: 'Python runtime not loaded' }
}

/**
 * Python strategy templates
 */
export const PYTHON_TEMPLATES = {
  blank: {
    name: 'Blank Python Strategy',
    description: 'Start from scratch in Python',
    code: `# Python Trading Strategy Template
# Available: bar, indicators, position, context

from typing import Optional, Dict

@register_strategy
class MyStrategy:
    """Your custom trading strategy"""

    def __init__(self):
        # Initialize any state variables here
        self.trade_count = 0

    def on_bar(self, bar: Bar, indicators: Indicators,
               position: Optional[Position], context: Context) -> Optional[Dict]:
        """
        Called for each bar of data.

        Args:
            bar: Current OHLCV data (bar.open, bar.high, bar.low, bar.close, bar.volume)
            indicators: Technical indicators (indicators.rsi14, indicators.sma20, etc.)
            position: Current position or None if no position
            context: Trading context (context.cash, context.equity, context.state)

        Returns:
            Trade signal dict or None:
            - buy(size='10%', stop_loss=None, take_profit=None)
            - sell(size='all')
            - hold() or None to do nothing
        """
        # Your strategy logic here

        return hold()
`
  },

  rsiMomentum: {
    name: 'RSI Momentum',
    description: 'Buy oversold, sell overbought',
    code: `# RSI Momentum Strategy (Python)
# Buy when RSI drops below 30 (oversold)
# Sell when RSI rises above 70 (overbought)

@register_strategy
class RSIMomentum:
    """RSI-based momentum strategy"""

    def __init__(self):
        self.last_rsi = None

    def on_bar(self, bar, indicators, position, context):
        rsi = indicators.rsi14
        last_rsi = self.last_rsi
        self.last_rsi = rsi

        # Skip if we don't have previous RSI
        if last_rsi is None:
            return hold()

        # Buy signal: RSI crosses below 30
        if position is None and rsi < 30 and last_rsi >= 30:
            return buy(
                size='95%',
                stop_loss=bar.close * 0.95,  # 5% stop loss
                take_profit=bar.close * 1.10  # 10% take profit
            )

        # Sell signal: RSI crosses above 70
        if position and position.shares > 0 and rsi > 70 and last_rsi <= 70:
            return sell('all')

        return hold()
`
  },

  maCrossover: {
    name: 'MA Crossover',
    description: '50/200 day moving average crossover',
    code: `# Moving Average Crossover Strategy (Python)
# Buy when fast MA crosses above slow MA (golden cross)
# Sell when fast MA crosses below slow MA (death cross)

@register_strategy
class MACrossover:
    """50/200 day moving average crossover"""

    def __init__(self):
        self.prev_fast = None
        self.prev_slow = None

    def on_bar(self, bar, indicators, position, context):
        fast_ma = indicators.sma50
        slow_ma = indicators.sma200

        prev_fast = self.prev_fast
        prev_slow = self.prev_slow

        self.prev_fast = fast_ma
        self.prev_slow = slow_ma

        # Skip until we have previous values
        if prev_fast is None or prev_slow is None:
            return hold()

        # Golden Cross: fast crosses above slow
        if position is None and prev_fast <= prev_slow and fast_ma > slow_ma:
            return buy(size='95%')

        # Death Cross: fast crosses below slow
        if position and position.shares > 0 and prev_fast >= prev_slow and fast_ma < slow_ma:
            return sell('all')

        return hold()
`
  },

  bollingerBands: {
    name: 'Bollinger Bands',
    description: 'Mean reversion using Bollinger Bands',
    code: `# Bollinger Bands Mean Reversion Strategy (Python)
# Buy when price touches lower band (oversold)
# Sell when price touches upper band (overbought)

@register_strategy
class BollingerStrategy:
    """Mean reversion using Bollinger Bands"""

    def on_bar(self, bar, indicators, position, context):
        close = bar.close
        upper = indicators.bollinger_upper
        middle = indicators.bollinger_middle
        lower = indicators.bollinger_lower

        # Buy when price drops to lower band
        if position is None and close <= lower:
            return buy(
                size='90%',
                stop_loss=lower * 0.98,  # 2% below lower band
                take_profit=middle  # Target the middle band
            )

        # Sell when price rises to upper band
        if position and position.shares > 0 and close >= upper:
            return sell('all')

        # Also sell if price returns to middle band with profit
        if position and position.shares > 0:
            if close >= middle and position.unrealized_pnl_percent > 2:
                return sell('all')

        return hold()
`
  },

  trendFollowing: {
    name: 'Trend Following',
    description: 'Follow trends with ATR-based stops',
    code: `# Trend Following Strategy (Python)
# Enter in direction of trend, use ATR for position sizing and stops
import numpy as np

@register_strategy
class TrendFollowing:
    """Follow trends with ATR-based stops"""

    def __init__(self):
        self.entry_price = None
        self.stop_price = None

    def on_bar(self, bar, indicators, position, context):
        close = bar.close
        low = bar.low

        sma50 = indicators.sma50
        sma200 = indicators.sma200
        atr = indicators.atr14
        adx = indicators.adx14

        # Only trade when there's a clear trend (ADX > 25)
        is_trending = adx > 25
        is_uptrend = sma50 > sma200
        is_downtrend = sma50 < sma200

        # Update trailing stop for existing position
        if position and position.shares > 0 and self.stop_price:
            new_stop = close - (atr * 2)
            if new_stop > self.stop_price:
                self.stop_price = new_stop

            # Check if stop hit
            if low <= self.stop_price:
                self.entry_price = None
                self.stop_price = None
                return sell('all')

        # Entry: Buy in uptrend when trending
        if position is None and is_trending and is_uptrend:
            self.entry_price = close
            self.stop_price = close - (atr * 2)
            return buy(size='90%')

        # Exit on trend reversal
        if position and position.shares > 0 and is_downtrend:
            self.entry_price = None
            self.stop_price = None
            return sell('all')

        return hold()
`
  }
}

/**
 * Clean up Python runtime (for memory management)
 */
export function cleanupPython() {
  pyodideInstance = null
  pyodideLoading = false
  loadPromise = null
}
