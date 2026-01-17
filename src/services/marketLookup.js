import { marketCatalogCrypto, marketCatalogStocks } from '../data/dummyData'

const YAHOO_QUOTE_BASE = '/api/yahoo/v7/finance/quote'
const COINGECKO_SEARCH_BASE = '/api/coingecko/api/v3/search'
const COINGECKO_PRICE_BASE = '/api/coingecko/api/v3/simple/price'

const MIN_QUERY_LENGTH = 2
const CACHE_TTL_MS = 2 * 60 * 1000
const REQUEST_COOLDOWN_MS = 800
const RATE_LIMIT_BACKOFF_MS = 60 * 1000

const cache = {
  stocks: new Map(),
  crypto: new Map(),
}

let lastYahooRequestAt = 0
let lastCoinGeckoRequestAt = 0
let yahooBackoffUntil = 0
let coinGeckoBackoffUntil = 0

async function fetchJson(url, { signal } = {}) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status}`)
    error.status = response.status
    throw error
  }
  return response.json()
}

function normalizeCryptoResult(coin) {
  return {
    id: coin.id,
    symbol: coin.symbol?.toUpperCase() || '',
    name: coin.name,
    marketCapRank: coin.market_cap_rank || null,
  }
}

function applyStockQuotes(results, quoteResponse) {
  const quoteMap = new Map()
  const quotes = quoteResponse?.quoteResponse?.result || []

  quotes.forEach((quote) => {
    quoteMap.set(quote.symbol, {
      name: quote.shortName || quote.longName || quote.name,
      exchange: quote.fullExchangeName || quote.exchange || quote.exchDisp,
      price: quote.regularMarketPrice,
      change: quote.regularMarketChange,
      changePercent: quote.regularMarketChangePercent,
      volume: quote.regularMarketVolume,
      marketCap: quote.marketCap,
    })
  })

  return results.map((item) => ({
    ...item,
    ...(quoteMap.get(item.symbol) || {}),
  }))
}

function fallbackStocks(query = '') {
  const normalized = query.trim().toLowerCase()
  const filtered = marketCatalogStocks.filter((item) =>
    item.symbol.toLowerCase().includes(normalized) ||
    item.name.toLowerCase().includes(normalized)
  )
  return (normalized ? filtered : marketCatalogStocks).slice(0, 15)
}

function fallbackCrypto(query = '') {
  const normalized = query.trim().toLowerCase()
  const filtered = marketCatalogCrypto.filter((item) =>
    item.symbol.toLowerCase().includes(normalized) ||
    item.name.toLowerCase().includes(normalized)
  )
  return (normalized ? filtered : marketCatalogCrypto).slice(0, 15)
}

function getCachedResult(type, query) {
  const entry = cache[type].get(query)
  if (!entry) return null
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) return null
  return entry.results
}

function setCachedResult(type, query, results) {
  cache[type].set(query, { results, timestamp: Date.now() })
}

function buildStockResults(query) {
  const trimmed = query.trim().toUpperCase()
  const baseResults = fallbackStocks(query)

  if (!baseResults.length && trimmed) {
    return [{ symbol: trimmed, name: 'Symbol lookup', exchange: 'Market' }]
  }

  return baseResults
}

async function fetchStockQuotes(symbols, { signal } = {}) {
  if (!symbols.length) return null
  if (Date.now() < yahooBackoffUntil) return null
  if (Date.now() - lastYahooRequestAt < REQUEST_COOLDOWN_MS) return null

  try {
    lastYahooRequestAt = Date.now()
    return await fetchJson(`${YAHOO_QUOTE_BASE}?symbols=${encodeURIComponent(symbols.join(','))}`, { signal })
  } catch (error) {
    if (error?.status === 429) {
      yahooBackoffUntil = Date.now() + RATE_LIMIT_BACKOFF_MS
    }
    return null
  }
}

async function fetchCryptoQuotes(ids, { signal } = {}) {
  if (!ids.length) return null
  if (Date.now() < coinGeckoBackoffUntil) return null
  if (Date.now() - lastCoinGeckoRequestAt < REQUEST_COOLDOWN_MS) return null

  try {
    lastCoinGeckoRequestAt = Date.now()
    return await fetchJson(
      `${COINGECKO_PRICE_BASE}?ids=${encodeURIComponent(ids.join(','))}&vs_currencies=usd&include_24hr_change=true`,
      { signal }
    )
  } catch (error) {
    if (error?.status === 429) {
      coinGeckoBackoffUntil = Date.now() + RATE_LIMIT_BACKOFF_MS
    }
    return null
  }
}

export async function searchStocks(query, { signal } = {}) {
  const trimmed = query.trim()
  if (!trimmed) return fallbackStocks()
  if (trimmed.length < MIN_QUERY_LENGTH) return fallbackStocks(trimmed)

  const cached = getCachedResult('stocks', trimmed)
  if (cached) return cached

  const baseResults = buildStockResults(trimmed)
  const symbols = baseResults.map((item) => item.symbol)
  const quoteData = await fetchStockQuotes(symbols, { signal })

  if (!quoteData) {
    return baseResults
  }

  const enriched = applyStockQuotes(baseResults, quoteData)
  setCachedResult('stocks', trimmed, enriched)
  return enriched
}

export async function searchCrypto(query, { signal } = {}) {
  const trimmed = query.trim()
  if (!trimmed) return fallbackCrypto()
  if (trimmed.length < MIN_QUERY_LENGTH) return fallbackCrypto(trimmed)

  const cached = getCachedResult('crypto', trimmed)
  if (cached) return cached

  try {
    const data = await fetchJson(`${COINGECKO_SEARCH_BASE}?query=${encodeURIComponent(trimmed)}`, { signal })
    const coins = data?.coins || []
    const results = coins.slice(0, 12).map(normalizeCryptoResult)

    if (!results.length) {
      return fallbackCrypto(trimmed)
    }

    const priceData = await fetchCryptoQuotes(results.map((item) => item.id), { signal })

    if (!priceData) {
      setCachedResult('crypto', trimmed, results)
      return results
    }

    const enriched = results.map((item) => {
      const priceInfo = priceData?.[item.id] || {}
      return {
        ...item,
        price: priceInfo.usd,
        changePercent: priceInfo.usd_24h_change,
      }
    })
    setCachedResult('crypto', trimmed, enriched)
    return enriched
  } catch (error) {
    return fallbackCrypto(trimmed)
  }
}

export function getDefaultMarketList(type) {
  return type === 'crypto' ? fallbackCrypto() : fallbackStocks()
}

export async function refreshStockPrices(symbols, { signal } = {}) {
  const quoteData = await fetchStockQuotes(symbols, { signal })
  if (!quoteData) return null
  const quotes = quoteData?.quoteResponse?.result || []
  return quotes.reduce((acc, quote) => {
    acc[quote.symbol] = {
      symbol: quote.symbol,
      name: quote.shortName || quote.longName || quote.name,
      exchange: quote.fullExchangeName || quote.exchange || quote.exchDisp,
      price: quote.regularMarketPrice,
      change: quote.regularMarketChange,
      changePercent: quote.regularMarketChangePercent,
      volume: quote.regularMarketVolume,
      marketCap: quote.marketCap,
    }
    return acc
  }, {})
}

export async function refreshCryptoPrices(ids, { signal } = {}) {
  const priceData = await fetchCryptoQuotes(ids, { signal })
  if (!priceData) return null
  return priceData
}
