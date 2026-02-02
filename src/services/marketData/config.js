/**
 * Market Data Provider Configuration
 *
 * Reads environment variables and determines active providers
 * for stock and crypto market data
 */

export const PROVIDER_TYPES = {
  POLYGON: 'polygon',
  YAHOO: 'yahoo',
  COINGECKO: 'coingecko',
  ALPACA: 'alpaca',
  TRADIER: 'tradier',
}

export const ASSET_TYPES = {
  STOCK: 'stock',
  CRYPTO: 'crypto',
}

// Provider configuration from environment
export const POLYGON_CONFIG = {
  apiKey: import.meta.env.VITE_POLYGON_API_KEY || '',
  baseUrl: '/api/polygon', // Use Vite proxy
  // Free tier: 5 req/min, paid: much higher
  minRequestInterval: import.meta.env.VITE_POLYGON_API_KEY ? 1200 : 12000,
  get isConfigured() {
    return !!import.meta.env.VITE_POLYGON_API_KEY
  },
}

export const YAHOO_CONFIG = {
  baseUrl: '/api/yahoo',
  minRequestInterval: 500,
  isConfigured: true, // Always available
}

export const COINGECKO_CONFIG = {
  baseUrl: '/api/coingecko',
  apiKey: import.meta.env.VITE_COINGECKO_API_KEY || '',
  minRequestInterval: import.meta.env.VITE_COINGECKO_API_KEY ? 500 : 1200,
  isConfigured: true, // Always available
}

export const ALPACA_CONFIG = {
  apiKey: import.meta.env.VITE_ALPACA_API_KEY || '',
  // NOTE: Secret key should NOT be in client code - it's entered via UI at runtime
  // See BrokerConnectionModal for credential entry
  isPaper: import.meta.env.VITE_ALPACA_PAPER !== 'false',
  dataUrl: 'https://data.alpaca.markets',
  get isConfigured() {
    // Only check API key - secret key is entered at runtime for broker connection
    return !!import.meta.env.VITE_ALPACA_API_KEY
  },
}

export const TRADIER_CONFIG = {
  apiKey: import.meta.env.VITE_TRADIER_API_KEY || '',
  accountNumber: import.meta.env.VITE_TRADIER_ACCOUNT_NUMBER || '',
  baseUrl: '/api/tradier',
  // Free tier: 60 req/min, paid higher
  minRequestInterval: 200,
  get isConfigured() {
    return !!import.meta.env.VITE_TRADIER_API_KEY
  },
}

// Options provider configuration
export const OPTIONS_PROVIDER_CONFIG = {
  provider: import.meta.env.VITE_OPTIONS_PROVIDER || 'mock',
  get isConfigured() {
    const provider = this.provider
    if (provider === 'mock') return true
    if (provider === 'tradier') return TRADIER_CONFIG.isConfigured
    if (provider === 'polygon') return POLYGON_CONFIG.isConfigured
    return false
  },
}

/**
 * Get the configured options data provider
 * @returns {string} Provider name ('tradier', 'polygon', 'mock')
 */
export function getOptionsProvider() {
  return OPTIONS_PROVIDER_CONFIG.provider
}

// Default provider selection
export const PROVIDER_CONFIG = {
  stock: {
    // Read from env, default to 'yahoo' for backward compatibility
    primary: import.meta.env.VITE_STOCK_MARKET_PROVIDER || PROVIDER_TYPES.YAHOO,
    fallback: PROVIDER_TYPES.YAHOO,
  },
  crypto: {
    // CoinGecko for crypto data
    primary: PROVIDER_TYPES.COINGECKO,
    fallback: PROVIDER_TYPES.COINGECKO,
  },
}

/**
 * Determine which provider to use for a given asset type
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {string} Provider name
 */
export function getProviderForAsset(assetType) {
  if (assetType === ASSET_TYPES.CRYPTO) {
    return PROVIDER_CONFIG.crypto.primary
  }

  // For stocks, check if configured provider is available
  const primaryProvider = PROVIDER_CONFIG.stock.primary

  if (primaryProvider === PROVIDER_TYPES.POLYGON && POLYGON_CONFIG.isConfigured) {
    return PROVIDER_TYPES.POLYGON
  }

  if (primaryProvider === PROVIDER_TYPES.ALPACA && ALPACA_CONFIG.isConfigured) {
    return PROVIDER_TYPES.ALPACA
  }

  // Default fallback
  return PROVIDER_TYPES.YAHOO
}

/**
 * Get fallback provider for an asset type
 * @param {string} assetType - 'stock' or 'crypto'
 * @returns {string} Fallback provider name
 */
export function getFallbackProvider(assetType) {
  if (assetType === ASSET_TYPES.CRYPTO) {
    return PROVIDER_CONFIG.crypto.fallback
  }
  return PROVIDER_CONFIG.stock.fallback
}

/**
 * Log current provider configuration (for debugging)
 */
export function logProviderConfig() {
  console.log('[MarketData] Provider Configuration:')
  console.log(`  Stock Provider: ${getProviderForAsset(ASSET_TYPES.STOCK)}`)
  console.log(`  Crypto Provider: ${getProviderForAsset(ASSET_TYPES.CRYPTO)}`)
  console.log(`  Polygon configured: ${POLYGON_CONFIG.isConfigured}`)
  console.log(`  Alpaca configured: ${ALPACA_CONFIG.isConfigured}`)
  console.log(`  CoinGecko API key: ${!!COINGECKO_CONFIG.apiKey}`)
}
