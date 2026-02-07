/**
 * Natural Language Backtest Parser
 * Parses free-text descriptions into backtest configuration
 * Client-side only — no API calls needed
 */

// Common stock symbols
const STOCK_SYMBOLS = [
  'AAPL',
  'MSFT',
  'GOOGL',
  'AMZN',
  'TSLA',
  'META',
  'NVDA',
  'JPM',
  'V',
  'JNJ',
  'XOM',
  'BA',
  'DIS',
  'AMD',
  'NFLX',
  'SPY',
  'QQQ',
  'INTC',
  'WMT',
  'KO',
  'PEP',
  'MCD',
  'NKE',
  'PLTR',
  'SOFI',
  'RIVN',
  'UBER',
  'SQ',
  'PYPL',
  'COIN',
]
const CRYPTO_SYMBOLS = [
  'bitcoin',
  'ethereum',
  'solana',
  'cardano',
  'polkadot',
  'dogecoin',
  'ripple',
]

// Strategy keyword mapping
const STRATEGY_MAP = [
  { keywords: ['rsi', 'oversold', 'overbought', 'relative strength'], id: 'rsi_momentum' },
  {
    keywords: [
      'sma crossover',
      'moving average crossover',
      'golden cross',
      'death cross',
      'ma crossover',
      '50/200',
      '200 day',
    ],
    id: 'ma_crossover',
  },
  { keywords: ['breakout', 'resistance', 'support', 'channel'], id: 'breakout' },
  {
    keywords: ['mean reversion', 'reversion', 'mean-reversion', 'bollinger', 'z-score'],
    id: 'mean_reversion',
  },
  { keywords: ['trend follow', 'trend-follow', 'adx', 'directional'], id: 'trend_following' },
  { keywords: ['aggressive rsi', 'rsi aggressive', 'fast rsi'], id: 'rsi_aggressive' },
  {
    keywords: ['fast crossover', 'fast ma', 'short-term crossover', '20/50'],
    id: 'ma_crossover_fast',
  },
  { keywords: ['momentum', 'fast'], id: 'ma_crossover_fast' },
  { keywords: ['conservative', 'safe', 'low risk'], id: 'rsi_momentum' },
]

// Date range keywords
const DATE_RANGES = [
  { keywords: ['1 year', '1y', 'one year', '12 months'], months: 12 },
  { keywords: ['2 year', '2y', 'two year', '24 months'], months: 24 },
  { keywords: ['3 year', '3y', 'three year', '36 months'], months: 36 },
  { keywords: ['5 year', '5y', 'five year', '60 months'], months: 60 },
  { keywords: ['10 year', '10y', 'ten year'], months: 120 },
  { keywords: ['6 month', '6m', 'six month', 'half year'], months: 6 },
  { keywords: ['ytd', 'year to date'], type: 'ytd' },
  { keywords: ['max', 'all time', 'maximum', 'all data'], type: 'max' },
]

// Capital keywords
const CAPITAL_PATTERNS = [
  /\$\s*([\d,]+)(?:k)?/i, // $10000, $10,000, $10k
  /([\d,]+)\s*(?:dollars|usd)/i, // 10000 dollars
  /capital\s*(?:of\s*)?\$?\s*([\d,]+)/i, // capital of 10000
  /([\d]+)k\s*(?:capital)?/i, // 10k capital
]

/**
 * Parse natural language input into backtest configuration
 * @param {string} text - User's natural language input
 * @returns {{ symbols: string[], strategy: string|null, startDate: string|null, endDate: string|null, capital: string|null, assetClass: string|null, confidence: number, parsed: string[] }}
 */
export function parseBacktestInput(text) {
  const lower = text.toLowerCase().trim()
  const parsed = []
  let confidence = 0

  // 1. Extract symbols
  const symbols = []
  // Check for stock symbols (case-insensitive word boundary match)
  for (const sym of STOCK_SYMBOLS) {
    const regex = new RegExp(`\\b${sym}\\b`, 'i')
    if (regex.test(text)) {
      symbols.push(sym)
      parsed.push(`Symbol: ${sym}`)
      confidence += 20
    }
  }
  // Check for crypto
  let assetClass = null
  for (const sym of CRYPTO_SYMBOLS) {
    if (lower.includes(sym)) {
      symbols.push(sym)
      assetClass = 'crypto'
      parsed.push(`Crypto: ${sym}`)
      confidence += 20
    }
  }
  if (symbols.length > 0 && !assetClass) assetClass = 'stocks'

  // 2. Extract strategy
  let strategy = null
  for (const mapping of STRATEGY_MAP) {
    for (const kw of mapping.keywords) {
      if (lower.includes(kw)) {
        strategy = mapping.id
        parsed.push(`Strategy: ${kw} → ${mapping.id}`)
        confidence += 25
        break
      }
    }
    if (strategy) break
  }

  // 3. Extract date range
  let startDate = null
  let endDate = null
  const today = new Date()
  endDate = today.toISOString().split('T')[0]

  for (const range of DATE_RANGES) {
    for (const kw of range.keywords) {
      if (lower.includes(kw)) {
        if (range.type === 'ytd') {
          startDate = new Date(today.getFullYear(), 0, 1).toISOString().split('T')[0]
        } else if (range.type === 'max') {
          startDate = '2010-01-01'
        } else {
          const start = new Date(today)
          start.setMonth(start.getMonth() - range.months)
          startDate = start.toISOString().split('T')[0]
        }
        parsed.push(`Date range: ${kw}`)
        confidence += 15
        break
      }
    }
    if (startDate) break
  }

  // 4. Extract capital
  let capital = null
  for (const pattern of CAPITAL_PATTERNS) {
    const match = text.match(pattern)
    if (match) {
      let val = match[1].replace(/,/g, '')
      if (text.toLowerCase().includes(val + 'k') || match[0].toLowerCase().includes('k')) {
        val = String(parseInt(val) * 1000)
      }
      capital = val
      parsed.push(`Capital: $${parseInt(val).toLocaleString()}`)
      confidence += 15
      break
    }
  }

  // Cap confidence at 100
  confidence = Math.min(confidence, 100)

  return {
    symbols,
    strategy,
    startDate,
    endDate: startDate ? endDate : null,
    capital,
    assetClass,
    confidence,
    parsed,
  }
}
