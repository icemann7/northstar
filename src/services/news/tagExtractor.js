/**
 * Tag Extractor
 * Extracts stock symbols, crypto symbols, and relevant keywords from text
 */

// Common stock symbols to detect
const STOCK_SYMBOLS = [
  'AAPL', 'GOOGL', 'GOOG', 'MSFT', 'AMZN', 'META', 'TSLA', 'NVDA', 'AMD',
  'NFLX', 'DIS', 'BA', 'JPM', 'GS', 'MS', 'BAC', 'WFC', 'C',
  'V', 'MA', 'PYPL', 'SQ', 'COIN', 'HOOD',
  'WMT', 'TGT', 'COST', 'HD', 'LOW',
  'XOM', 'CVX', 'COP', 'OXY',
  'PFE', 'MRNA', 'JNJ', 'UNH', 'LLY',
  'SPY', 'QQQ', 'DIA', 'IWM', 'VTI'
]

// Common crypto symbols
const CRYPTO_SYMBOLS = [
  'BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DOGE', 'DOT', 'AVAX', 'MATIC',
  'LINK', 'UNI', 'ATOM', 'LTC', 'BCH', 'SHIB', 'APT', 'ARB', 'OP'
]

// Economy-related keywords
const ECONOMY_KEYWORDS = [
  'Fed', 'Federal Reserve', 'Interest Rate', 'Inflation', 'GDP',
  'Employment', 'Jobs Report', 'Recession', 'Treasury', 'Bond',
  'CPI', 'PPI', 'Unemployment', 'Payroll'
]

// News type indicators
const TYPE_INDICATORS = {
  analyst: ['upgrade', 'downgrade', 'rating', 'price target', 'analyst', 'recommendation'],
  options: ['options', 'calls', 'puts', 'strike', 'expiration', 'volatility'],
  corporate: ['earnings', 'revenue', 'CEO', 'acquisition', 'merger', 'IPO', 'dividend', 'buyback'],
  interview: ['interview', 'spoke to', 'says', 'told', 'exclusive']
}

/**
 * Extract stock and crypto symbols from text
 * @param {string} text - Text to analyze
 * @returns {string[]} Array of detected symbols
 */
export function extractTags(text) {
  if (!text) return []

  const tags = new Set()
  const upperText = text.toUpperCase()

  // Check for stock symbols
  for (const symbol of STOCK_SYMBOLS) {
    const regex = new RegExp(`\\b${symbol}\\b`)
    if (regex.test(upperText)) {
      tags.add(symbol)
    }
  }

  // Check for crypto symbols
  for (const symbol of CRYPTO_SYMBOLS) {
    const regex = new RegExp(`\\b${symbol}\\b`)
    if (regex.test(upperText)) {
      tags.add(symbol)
    }
  }

  // Extract ticker patterns like $AAPL or (AAPL)
  const tickerMatches = text.match(/\$([A-Z]{1,5})\b|\(([A-Z]{1,5})\)/g)
  if (tickerMatches) {
    tickerMatches.forEach(match => {
      const symbol = match.replace(/[$()]/g, '')
      if (symbol.length >= 1 && symbol.length <= 5) {
        tags.add(symbol)
      }
    })
  }

  // Limit to 5 most relevant tags
  return Array.from(tags).slice(0, 5)
}

/**
 * Detect news category from content
 * @param {string} text - Text to analyze
 * @returns {string} Category: 'stocks' | 'crypto' | 'economy'
 */
export function detectCategory(text) {
  if (!text) return 'stocks'

  const lowerText = text.toLowerCase()

  // Check for crypto keywords
  const cryptoKeywords = ['bitcoin', 'ethereum', 'crypto', 'blockchain', 'defi', 'nft', 'token']
  const hasCrypto = cryptoKeywords.some(kw => lowerText.includes(kw))

  // Check for economy keywords
  const hasEconomy = ECONOMY_KEYWORDS.some(kw =>
    lowerText.includes(kw.toLowerCase())
  )

  // Check for stock-specific keywords
  const stockKeywords = ['stock', 'share', 'equity', 'nasdaq', 'nyse', 'dow', 's&p']
  const hasStock = stockKeywords.some(kw => lowerText.includes(kw))

  // Priority: crypto > economy > stocks (default)
  if (hasCrypto && !hasStock) return 'crypto'
  if (hasEconomy && !hasStock && !hasCrypto) return 'economy'
  return 'stocks'
}

/**
 * Detect news type from headline
 * @param {string} headline - Article headline
 * @returns {string} Type: 'analyst' | 'options' | 'corporate' | 'news'
 */
export function detectNewsType(headline) {
  if (!headline) return 'news'

  const lowerHeadline = headline.toLowerCase()

  for (const [type, indicators] of Object.entries(TYPE_INDICATORS)) {
    if (indicators.some(ind => lowerHeadline.includes(ind))) {
      return type
    }
  }

  return 'news'
}
