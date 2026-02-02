/**
 * CSV Data Loader Service
 * Loads historical OHLCV data from local CSV files
 * Falls back to API if local data unavailable
 */

// Mapping from CoinGecko IDs to trading pair symbols (used in CSV filenames)
const CRYPTO_SYMBOL_MAP = {
  bitcoin: 'BTCUSDT',
  ethereum: 'ETHUSDT',
  solana: 'SOLUSDT',
  ripple: 'XRPUSDT',
  cardano: 'ADAUSDT',
  dogecoin: 'DOGEUSDT',
}

// Reverse mapping for display
const TRADING_PAIR_TO_COINGECKO = Object.fromEntries(
  Object.entries(CRYPTO_SYMBOL_MAP).map(([k, v]) => [v, k])
)

/**
 * Parse CSV text into array of OHLCV objects
 * @param {string} csvText - Raw CSV content
 * @returns {Array<Object>} Parsed OHLCV data
 */
function parseCSV(csvText) {
  const lines = csvText.trim().split('\n')
  if (lines.length < 2) {
    return []
  }

  // Parse header
  const header = lines[0]
    .toLowerCase()
    .split(',')
    .map(h => h.trim())

  // Find column indices
  const dateIdx = header.findIndex(h => h === 'date')
  const openIdx = header.findIndex(h => h === 'open')
  const highIdx = header.findIndex(h => h === 'high')
  const lowIdx = header.findIndex(h => h === 'low')
  const closeIdx = header.findIndex(h => h === 'close')
  const volumeIdx = header.findIndex(h => h === 'volume')

  if (dateIdx === -1 || closeIdx === -1) {
    console.warn('CSV missing required columns (date, close)')
    return []
  }

  const data = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const values = line.split(',')

    try {
      const date = values[dateIdx]?.trim()
      const open = parseFloat(values[openIdx]) || 0
      const high = parseFloat(values[highIdx]) || 0
      const low = parseFloat(values[lowIdx]) || 0
      const close = parseFloat(values[closeIdx]) || 0
      const volume = parseFloat(values[volumeIdx]) || 0

      if (!date || isNaN(close) || close === 0) {
        continue
      }

      data.push({
        date,
        timestamp: new Date(date).getTime(),
        open: open || close,
        high: high || close,
        low: low || close,
        close,
        adjustedClose: close,
        volume,
      })
    } catch (_e) {
      // Skip malformed rows
      continue
    }
  }

  // Sort by date (oldest first)
  return data.sort((a, b) => new Date(a.date) - new Date(b.date))
}

/**
 * Filter data to a specific date range
 * @param {Array<Object>} data - Full dataset
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @returns {Array<Object>} Filtered data
 */
function filterDateRange(data, startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)

  return data.filter(bar => {
    const barDate = new Date(bar.date)
    return barDate >= start && barDate <= end
  })
}

/**
 * Load historical data from local CSV file
 * @param {string} symbol - Symbol (e.g., 'AAPL' or 'bitcoin')
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Promise<Object|null>} Historical data or null if not found
 */
export async function loadFromCSV(symbol, assetType) {
  let filename
  let basePath

  if (assetType === 'crypto') {
    // Map CoinGecko ID to trading pair symbol for filename
    const tradingPairSymbol = CRYPTO_SYMBOL_MAP[symbol.toLowerCase()] || symbol.toUpperCase()
    filename = `${tradingPairSymbol}_daily.csv`
    basePath = '/data/historical/crypto'
  } else {
    filename = `${symbol.toUpperCase()}_daily.csv`
    basePath = '/data/historical/stocks'
  }

  const url = `${basePath}/${filename}`

  try {
    const response = await fetch(url)

    if (!response.ok) {
      // File not found - return null to trigger API fallback
      return null
    }

    const csvText = await response.text()
    const data = parseCSV(csvText)

    if (data.length === 0) {
      return null
    }

    return {
      symbol: symbol,
      assetType,
      dataSource: 'local_csv',
      granularity: '1d',
      data,
    }
  } catch (error) {
    console.warn(`Failed to load CSV for ${symbol}:`, error.message)
    return null
  }
}

/**
 * Load historical data with date range filtering
 * @param {string} symbol - Symbol
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Promise<Object|null>} Historical data or null
 */
export async function loadFromCSVWithRange(symbol, startDate, endDate, assetType) {
  const fullData = await loadFromCSV(symbol, assetType)

  if (!fullData || !fullData.data || fullData.data.length === 0) {
    return null
  }

  const filteredData = filterDateRange(fullData.data, startDate, endDate)

  if (filteredData.length === 0) {
    console.warn(`No data found for ${symbol} in range ${startDate} to ${endDate}`)
    return null
  }

  return {
    ...fullData,
    startDate,
    endDate,
    data: filteredData,
  }
}

/**
 * Check if local CSV data is available for a symbol
 * @param {string} symbol - Symbol
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {Promise<boolean>}
 */
export async function hasLocalData(symbol, assetType) {
  let filename
  let basePath

  if (assetType === 'crypto') {
    const tradingPairSymbol = CRYPTO_SYMBOL_MAP[symbol.toLowerCase()] || symbol.toUpperCase()
    filename = `${tradingPairSymbol}_daily.csv`
    basePath = '/data/historical/crypto'
  } else {
    filename = `${symbol.toUpperCase()}_daily.csv`
    basePath = '/data/historical/stocks'
  }

  const url = `${basePath}/${filename}`

  try {
    const response = await fetch(url, { method: 'HEAD' })
    return response.ok
  } catch {
    return false
  }
}

/**
 * Get the crypto symbol mapping
 */
export function getCryptoSymbolMap() {
  return { ...CRYPTO_SYMBOL_MAP }
}

/**
 * Convert CoinGecko ID to trading pair symbol
 */
export function toTradingPairSymbol(coinGeckoId) {
  return CRYPTO_SYMBOL_MAP[coinGeckoId.toLowerCase()] || coinGeckoId.toUpperCase()
}

/**
 * Convert trading pair symbol to CoinGecko ID
 */
export function toCoinGeckoId(tradingPairSymbol) {
  return (
    TRADING_PAIR_TO_COINGECKO[tradingPairSymbol.toUpperCase()] || tradingPairSymbol.toLowerCase()
  )
}
