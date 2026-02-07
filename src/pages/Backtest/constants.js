/**
 * Backtest Constants
 *
 * Static data and configuration options for the backtest page.
 */

import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'

// Sector definitions for filtering
const SECTORS = {
  TECHNOLOGY: 'Technology',
  CONSUMER_DISCRETIONARY: 'Consumer Discretionary',
  COMMUNICATION: 'Communication Services',
  FINANCIAL: 'Financial',
  HEALTHCARE: 'Healthcare',
  INDUSTRIAL: 'Industrial',
  ENERGY: 'Energy',
  ETF: 'ETF',
}

// Popular stock symbols with sector/industry info
const STOCK_SYMBOLS = [
  { symbol: 'AAPL', name: 'Apple', sector: SECTORS.TECHNOLOGY, industry: 'Consumer Electronics' },
  { symbol: 'GOOGL', name: 'Google', sector: SECTORS.COMMUNICATION, industry: 'Internet Services' },
  { symbol: 'MSFT', name: 'Microsoft', sector: SECTORS.TECHNOLOGY, industry: 'Software' },
  {
    symbol: 'AMZN',
    name: 'Amazon',
    sector: SECTORS.CONSUMER_DISCRETIONARY,
    industry: 'E-Commerce',
  },
  { symbol: 'NVDA', name: 'NVIDIA', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  {
    symbol: 'TSLA',
    name: 'Tesla',
    sector: SECTORS.CONSUMER_DISCRETIONARY,
    industry: 'Electric Vehicles',
  },
  { symbol: 'META', name: 'Meta', sector: SECTORS.COMMUNICATION, industry: 'Social Media' },
  { symbol: 'SPY', name: 'S&P 500 ETF', sector: SECTORS.ETF, industry: 'Index Fund' },
  { symbol: 'JPM', name: 'JPMorgan', sector: SECTORS.FINANCIAL, industry: 'Banking' },
  {
    symbol: 'JNJ',
    name: 'Johnson & Johnson',
    sector: SECTORS.HEALTHCARE,
    industry: 'Pharmaceuticals',
  },
  { symbol: 'XOM', name: 'Exxon Mobil', sector: SECTORS.ENERGY, industry: 'Oil & Gas' },
  { symbol: 'BA', name: 'Boeing', sector: SECTORS.INDUSTRIAL, industry: 'Aerospace' },
  { symbol: 'V', name: 'Visa', sector: SECTORS.FINANCIAL, industry: 'Payment Services' },
  { symbol: 'DIS', name: 'Disney', sector: SECTORS.COMMUNICATION, industry: 'Entertainment' },
  { symbol: 'AMD', name: 'AMD', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  { symbol: 'NFLX', name: 'Netflix', sector: SECTORS.COMMUNICATION, industry: 'Streaming' },
]

// Crypto symbols mapped to CoinGecko IDs with categories
const CRYPTO_SYMBOLS = [
  { symbol: 'bitcoin', name: 'Bitcoin', displaySymbol: 'BTC', category: 'Store of Value' },
  { symbol: 'ethereum', name: 'Ethereum', displaySymbol: 'ETH', category: 'Smart Contract' },
  { symbol: 'solana', name: 'Solana', displaySymbol: 'SOL', category: 'Smart Contract' },
  { symbol: 'ripple', name: 'Ripple', displaySymbol: 'XRP', category: 'Payment' },
  { symbol: 'cardano', name: 'Cardano', displaySymbol: 'ADA', category: 'Smart Contract' },
  { symbol: 'dogecoin', name: 'Dogecoin', displaySymbol: 'DOGE', category: 'Meme' },
  { symbol: 'avalanche-2', name: 'Avalanche', displaySymbol: 'AVAX', category: 'Smart Contract' },
  { symbol: 'chainlink', name: 'Chainlink', displaySymbol: 'LINK', category: 'Oracle' },
]

// Pre-built strategies with editable parameters
export const STRATEGIES = [
  {
    id: 'rsi_momentum',
    name: 'RSI Momentum',
    description: 'Buy oversold, sell overbought. Expect 1–5 trades/year.',
    risk: 'moderate',
    parameters: {
      rsiPeriod: { label: 'RSI Period', default: 14, min: 5, max: 30, step: 1 },
      oversoldThreshold: { label: 'Oversold Threshold', default: 30, min: 10, max: 40, step: 5 },
      overboughtThreshold: {
        label: 'Overbought Threshold',
        default: 70,
        min: 60,
        max: 90,
        step: 5,
      },
    },
  },
  {
    id: 'ma_crossover',
    name: 'Moving Average Crossover',
    description: '50/200 day MA (golden/death cross). Expect 1-3 trades/year.',
    risk: 'low',
    parameters: {
      shortPeriod: { label: 'Short MA Period', default: 50, min: 10, max: 100, step: 5 },
      longPeriod: { label: 'Long MA Period', default: 200, min: 100, max: 300, step: 10 },
    },
  },
  {
    id: 'breakout',
    name: 'Breakout Strategy',
    description: 'Buy on 52-week highs. Frequency varies by conditions.',
    risk: 'high',
    parameters: {
      lookbackPeriod: { label: 'Lookback Days', default: 252, min: 20, max: 365, step: 10 },
      breakoutThreshold: { label: 'Breakout Threshold %', default: 0, min: 0, max: 5, step: 0.5 },
    },
  },
  {
    id: 'mean_reversion',
    name: 'Mean Reversion',
    description: 'Buy dips, sell rallies (Bollinger Bands). Expect 10-30 trades/year.',
    risk: 'moderate',
    parameters: {
      lookbackPeriod: { label: 'Lookback Period', default: 20, min: 5, max: 50, step: 5 },
      stdDevMultiplier: { label: 'Std Dev Multiplier', default: 2, min: 1, max: 3, step: 0.5 },
    },
  },
  {
    id: 'trend_following',
    name: 'Trend Following',
    description: 'Follow trend with EMA/MACD confirmation. Expect 5-15 trades/year.',
    risk: 'moderate',
    parameters: {
      trendPeriod: { label: 'Trend Period', default: 20, min: 10, max: 50, step: 5 },
      atrMultiplier: { label: 'ATR Multiplier', default: 2, min: 1, max: 4, step: 0.5 },
    },
  },
  {
    id: 'rsi_aggressive',
    name: 'RSI Aggressive',
    description: 'Frequent trades with 20/80 thresholds. Expect 5–15 trades/year.',
    risk: 'high',
    parameters: {
      rsiPeriod: { label: 'RSI Period', default: 14, min: 5, max: 30, step: 1 },
      oversoldThreshold: { label: 'Oversold Threshold', default: 20, min: 10, max: 35, step: 5 },
      overboughtThreshold: {
        label: 'Overbought Threshold',
        default: 80,
        min: 65,
        max: 90,
        step: 5,
      },
    },
  },
  {
    id: 'ma_crossover_fast',
    name: 'MA Crossover (Fast)',
    description: '20/50 day MA for more frequent signals. Expect 5-15 trades/year.',
    risk: 'moderate',
    parameters: {
      shortPeriod: { label: 'Short MA Period', default: 20, min: 5, max: 50, step: 5 },
      longPeriod: { label: 'Long MA Period', default: 50, min: 20, max: 100, step: 5 },
    },
  },
]

/**
 * Strategy Templates - Curated presets for common trading styles
 * Each template selects a strategy AND configures optimal parameters
 */
export const STRATEGY_TEMPLATES = [
  {
    id: 'conservative',
    name: 'Conservative',
    description: 'Low-risk setup with wide RSI bands and long-term MA crossover',
    icon: 'Shield',
    strategyId: 'rsi_momentum',
    params: { rsiPeriod: 21, oversoldThreshold: 25, overboughtThreshold: 75 },
  },
  {
    id: 'momentum',
    name: 'Momentum',
    description: 'Trend-following with fast MA crossover for active trading',
    icon: 'TrendingUp',
    strategyId: 'ma_crossover_fast',
    params: { shortPeriod: 10, longPeriod: 30 },
  },
  {
    id: 'mean-reversion',
    name: 'Mean Reversion',
    description: 'Buy dips and sell rallies using tight Bollinger Bands',
    icon: 'RefreshCw',
    strategyId: 'mean_reversion',
    params: { lookbackPeriod: 14, stdDevMultiplier: 1.5 },
  },
]

/**
 * Get strategy parameters with user customizations from localStorage
 */
export function getStrategyParameters(strategyId) {
  const strategy = STRATEGIES.find(s => s.id === strategyId)
  if (!strategy?.parameters) return {}

  const savedParams = localStorage.getItem(`strategy-params-${strategyId}`)
  const customParams = savedParams ? JSON.parse(savedParams) : {}

  const params = {}
  Object.entries(strategy.parameters).forEach(([key, config]) => {
    params[key] = customParams[key] ?? config.default
  })
  return params
}

/**
 * Save custom strategy parameters to localStorage
 */
export function saveStrategyParameters(strategyId, params) {
  localStorage.setItem(`strategy-params-${strategyId}`, JSON.stringify(params))
}

/**
 * Reset strategy parameters to defaults
 */
export function resetStrategyParameters(strategyId) {
  localStorage.removeItem(`strategy-params-${strategyId}`)
}

// Position sizing method labels
export const POSITION_SIZING_LABELS = {
  [POSITION_SIZING_METHODS.FIXED_PERCENT]: 'Fixed Percent',
  [POSITION_SIZING_METHODS.KELLY_CRITERION]: 'Kelly Criterion',
  [POSITION_SIZING_METHODS.FIXED_FRACTIONAL]: 'Fixed Fractional',
  [POSITION_SIZING_METHODS.VOLATILITY_BASED]: 'Volatility Based',
  [POSITION_SIZING_METHODS.EQUAL_WEIGHT]: 'Equal Weight',
}

// Date presets for quick selection
export const DATE_PRESETS = [
  { label: '1Y', months: 12 },
  { label: '3Y', months: 36 },
  { label: '5Y', months: 60 },
  { label: '10Y', months: 120 },
  { label: 'YTD', type: 'ytd' },
  { label: 'MAX', type: 'max' },
]

// Rebalancing frequency options
export const REBALANCE_FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
]

// Order type options
export const ORDER_TYPES = [
  { value: 'market', label: 'Market Order' },
  { value: 'limit', label: 'Limit Order' },
  { value: 'stop', label: 'Stop Order' },
  { value: 'stop_limit', label: 'Stop-Limit Order' },
]

/**
 * Strategy recommendation matrix
 * Keys: `${style}_${risk}_${market}` (lowercase, underscore-joined)
 * Values: Array of { strategy, name, reason } ranked by fit
 */
export const STRATEGY_RECOMMENDATIONS = {
  day_conservative_trending: [
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Reliable trend signals with moderate frequency',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Clear overbought/oversold levels for entry/exit',
    },
  ],
  day_conservative_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Profits from price returning to mean in ranges',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'RSI works well in range-bound conditions',
    },
  ],
  day_conservative_either: [
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Versatile indicator for any market condition',
    },
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Simple signals with clear risk management',
    },
  ],
  day_moderate_trending: [
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'Quick signals for capturing short trends',
    },
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Momentum + trend combined for active trading',
    },
  ],
  day_moderate_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Statistical edges at band extremes',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Buy dips, sell rallies in range-bound markets',
    },
  ],
  day_moderate_either: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Adapts to both trending and ranging conditions',
    },
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Volatility-based entries work in any regime',
    },
  ],
  day_aggressive_trending: [
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'Maximum signal frequency for trend riding',
    },
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Captures momentum shifts quickly',
    },
  ],
  day_aggressive_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Aggressive entries at volatility extremes',
    },
    {
      strategy: 'rsi_aggressive',
      name: 'RSI Aggressive',
      reason: 'Quick mean-reversion trades with tight bands',
    },
  ],
  day_aggressive_either: [
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'High-frequency signals for active traders',
    },
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Captures both breakouts and reversals',
    },
  ],
  swing_conservative_trending: [
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Ride multi-day trends with clear signals',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Patient entries at oversold levels in uptrends',
    },
  ],
  swing_conservative_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Ideal for buying dips in range-bound swings',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Statistical edge at band extremes over days',
    },
  ],
  swing_conservative_either: [
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Conservative RSI parameters for swing timing',
    },
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Reliable for multi-day position management',
    },
  ],
  swing_moderate_trending: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Best momentum indicator for swing trends',
    },
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Classic trend-following for swing positions',
    },
  ],
  swing_moderate_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Statistical mean reversion over swing periods',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Capitalize on 3-5 day price reversals',
    },
  ],
  swing_moderate_either: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Versatile momentum for any market regime',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Adaptable to trending and ranging swings',
    },
  ],
  swing_aggressive_trending: [
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'Aggressive trend entries with fast signals',
    },
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Early momentum entries for maximum capture',
    },
  ],
  swing_aggressive_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Tight bands for aggressive range plays',
    },
    {
      strategy: 'rsi_aggressive',
      name: 'RSI Aggressive',
      reason: 'Quick reversals with larger position sizes',
    },
  ],
  swing_aggressive_either: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Aggressive momentum for swing captures',
    },
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'Fast signals for active swing trading',
    },
  ],
  longterm_conservative_trending: [
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Long-term trend following with low turnover',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Patient buying at deep oversold levels',
    },
  ],
  longterm_conservative_ranging: [
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Accumulate at extremes for long-term holds',
    },
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Dollar-cost averaging at statistical lows',
    },
  ],
  longterm_conservative_either: [
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Simple, effective long-term trend signals',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Conservative timing for long-term positions',
    },
  ],
  longterm_moderate_trending: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Momentum confirmation for trend entries',
    },
    { strategy: 'ma_crossover', name: 'MA Crossover', reason: 'Classic long-term trend following' },
  ],
  longterm_moderate_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Accumulate during corrections systematically',
    },
    {
      strategy: 'rsi_momentum',
      name: 'RSI Momentum',
      reason: 'Wide bands for long-term entry points',
    },
  ],
  longterm_moderate_either: [
    {
      strategy: 'ma_crossover',
      name: 'MA Crossover',
      reason: 'Balanced approach for long-term growth',
    },
    { strategy: 'trend_following', name: 'Trend Following', reason: 'Momentum-based trend timing' },
  ],
  longterm_aggressive_trending: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Aggressive trend-following with leverage potential',
    },
    {
      strategy: 'ma_crossover_fast',
      name: 'MA Crossover (Fast)',
      reason: 'Active management within long-term trends',
    },
  ],
  longterm_aggressive_ranging: [
    {
      strategy: 'mean_reversion',
      name: 'Mean Reversion',
      reason: 'Aggressive accumulation at extremes',
    },
    {
      strategy: 'rsi_aggressive',
      name: 'RSI Aggressive',
      reason: 'Contrarian buying at deep discounts',
    },
  ],
  longterm_aggressive_either: [
    {
      strategy: 'trend_following',
      name: 'Trend Following',
      reason: 'Aggressive momentum for maximum returns',
    },
    { strategy: 'ma_crossover', name: 'MA Crossover', reason: 'Active long-term trend management' },
  ],
}

// Helper functions
export function getSymbolsByAssetClass(assetClass) {
  return assetClass === 'stocks' ? STOCK_SYMBOLS : CRYPTO_SYMBOLS
}

export function getFilterOptions(assetClass) {
  if (assetClass === 'stocks') {
    return [...new Set(STOCK_SYMBOLS.map(s => s.sector))]
  }
  return [...new Set(CRYPTO_SYMBOLS.map(s => s.category))]
}

export function filterSymbols(symbols, filter, assetClass) {
  if (filter === 'all') return symbols
  return symbols.filter(s =>
    assetClass === 'stocks' ? s.sector === filter : s.category === filter
  )
}

export function getAllStrategies(customStrategies = []) {
  return [
    ...STRATEGIES,
    ...customStrategies.map(cs => ({
      id: `custom_${cs.id}`,
      name: cs.name,
      description: 'Custom Strategy',
      risk: 'custom',
      isCustom: true,
      definition: cs,
    })),
  ]
}
