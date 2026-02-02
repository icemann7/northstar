/**
 * Backtest Constants
 *
 * Static data and configuration options for the backtest page.
 */

import { POSITION_SIZING_METHODS } from '../../services/backtest/positionSizing'

// Sector definitions for filtering
export const SECTORS = {
  TECHNOLOGY: 'Technology',
  CONSUMER_DISCRETIONARY: 'Consumer Discretionary',
  COMMUNICATION: 'Communication Services',
  FINANCIAL: 'Financial',
  HEALTHCARE: 'Healthcare',
  INDUSTRIAL: 'Industrial',
  ENERGY: 'Energy',
  ETF: 'ETF'
}

// Popular stock symbols with sector/industry info
export const STOCK_SYMBOLS = [
  { symbol: 'AAPL', name: 'Apple', sector: SECTORS.TECHNOLOGY, industry: 'Consumer Electronics' },
  { symbol: 'GOOGL', name: 'Google', sector: SECTORS.COMMUNICATION, industry: 'Internet Services' },
  { symbol: 'MSFT', name: 'Microsoft', sector: SECTORS.TECHNOLOGY, industry: 'Software' },
  { symbol: 'AMZN', name: 'Amazon', sector: SECTORS.CONSUMER_DISCRETIONARY, industry: 'E-Commerce' },
  { symbol: 'NVDA', name: 'NVIDIA', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  { symbol: 'TSLA', name: 'Tesla', sector: SECTORS.CONSUMER_DISCRETIONARY, industry: 'Electric Vehicles' },
  { symbol: 'META', name: 'Meta', sector: SECTORS.COMMUNICATION, industry: 'Social Media' },
  { symbol: 'SPY', name: 'S&P 500 ETF', sector: SECTORS.ETF, industry: 'Index Fund' },
  { symbol: 'JPM', name: 'JPMorgan', sector: SECTORS.FINANCIAL, industry: 'Banking' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: SECTORS.HEALTHCARE, industry: 'Pharmaceuticals' },
  { symbol: 'XOM', name: 'Exxon Mobil', sector: SECTORS.ENERGY, industry: 'Oil & Gas' },
  { symbol: 'BA', name: 'Boeing', sector: SECTORS.INDUSTRIAL, industry: 'Aerospace' },
  { symbol: 'V', name: 'Visa', sector: SECTORS.FINANCIAL, industry: 'Payment Services' },
  { symbol: 'DIS', name: 'Disney', sector: SECTORS.COMMUNICATION, industry: 'Entertainment' },
  { symbol: 'AMD', name: 'AMD', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  { symbol: 'NFLX', name: 'Netflix', sector: SECTORS.COMMUNICATION, industry: 'Streaming' },
]

// Crypto symbols mapped to CoinGecko IDs with categories
export const CRYPTO_SYMBOLS = [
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
    description: 'Buy oversold, sell overbought',
    risk: 'moderate',
    parameters: {
      rsiPeriod: { label: 'RSI Period', default: 14, min: 5, max: 30, step: 1 },
      oversoldThreshold: { label: 'Oversold Threshold', default: 30, min: 10, max: 40, step: 5 },
      overboughtThreshold: { label: 'Overbought Threshold', default: 70, min: 60, max: 90, step: 5 }
    }
  },
  {
    id: 'ma_crossover',
    name: 'Moving Average Crossover',
    description: '50/200 day MA strategy',
    risk: 'low',
    parameters: {
      shortPeriod: { label: 'Short MA Period', default: 50, min: 10, max: 100, step: 5 },
      longPeriod: { label: 'Long MA Period', default: 200, min: 100, max: 300, step: 10 }
    }
  },
  {
    id: 'breakout',
    name: 'Breakout Strategy',
    description: 'Buy on 52-week highs',
    risk: 'high',
    parameters: {
      lookbackPeriod: { label: 'Lookback Days', default: 252, min: 20, max: 365, step: 10 },
      breakoutThreshold: { label: 'Breakout Threshold %', default: 0, min: 0, max: 5, step: 0.5 }
    }
  },
  {
    id: 'mean_reversion',
    name: 'Mean Reversion',
    description: 'Buy dips, sell rallies',
    risk: 'moderate',
    parameters: {
      lookbackPeriod: { label: 'Lookback Period', default: 20, min: 5, max: 50, step: 5 },
      stdDevMultiplier: { label: 'Std Dev Multiplier', default: 2, min: 1, max: 3, step: 0.5 }
    }
  },
  {
    id: 'trend_following',
    name: 'Trend Following',
    description: 'Follow the trend with stops',
    risk: 'moderate',
    parameters: {
      trendPeriod: { label: 'Trend Period', default: 20, min: 10, max: 50, step: 5 },
      atrMultiplier: { label: 'ATR Multiplier', default: 2, min: 1, max: 4, step: 0.5 }
    }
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
  [POSITION_SIZING_METHODS.EQUAL_WEIGHT]: 'Equal Weight'
}

// Date presets for quick selection
export const DATE_PRESETS = [
  { label: '1Y', months: 12 },
  { label: '3Y', months: 36 },
  { label: '5Y', months: 60 },
  { label: '10Y', months: 120 },
  { label: 'YTD', type: 'ytd' },
  { label: 'MAX', type: 'max' }
]

// Results tab options
export const RESULTS_TABS = [
  { id: 'performance', label: 'Performance', icon: 'TrendingUp' },
  { id: 'trades', label: 'Trade Log', icon: 'List' },
  { id: 'analytics', label: 'Analytics', icon: 'BarChart2' },
  { id: 'charts', label: 'Charts', icon: 'LineChart' }
]

// Rebalancing frequency options
export const REBALANCE_FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' }
]

// Order type options
export const ORDER_TYPES = [
  { value: 'market', label: 'Market Order' },
  { value: 'limit', label: 'Limit Order' },
  { value: 'stop', label: 'Stop Order' },
  { value: 'stop_limit', label: 'Stop-Limit Order' }
]

// Rolling metrics options
export const ROLLING_METRICS = [
  { value: 'rollingSharpe', label: 'Rolling Sharpe Ratio' },
  { value: 'rollingSortino', label: 'Rolling Sortino Ratio' },
  { value: 'rollingVolatility', label: 'Rolling Volatility' },
  { value: 'rollingDrawdown', label: 'Rolling Max Drawdown' },
  { value: 'rollingBeta', label: 'Rolling Beta' }
]

// Timeframe options for analysis granularity
export const TIMEFRAMES = [
  { value: 'daily', label: 'Daily', shortLabel: '1D', description: 'End-of-day prices' },
  { value: 'weekly', label: 'Weekly', shortLabel: '1W', description: 'Weekly aggregated' },
  { value: 'monthly', label: 'Monthly', shortLabel: '1M', description: 'Monthly aggregated' }
]

// Chart timeframe options for display
export const CHART_TIMEFRAMES = [
  { value: '1D', label: '1 Day' },
  { value: '1W', label: '1 Week' },
  { value: '1M', label: '1 Month' },
  { value: '3M', label: '3 Months' },
  { value: '6M', label: '6 Months' },
  { value: '1Y', label: '1 Year' },
  { value: 'ALL', label: 'All Data' }
]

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
      definition: cs
    }))
  ]
}
