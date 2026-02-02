/**
 * News Provider Configuration
 * Reads environment variables and configures news data providers
 */

export const NEWS_PROVIDER_TYPES = {
  NEWSAPI: 'newsapi',
  FINNHUB: 'finnhub'
}

export const NEWS_CATEGORIES = {
  ALL: 'all',
  STOCKS: 'stocks',
  CRYPTO: 'crypto',
  ECONOMY: 'economy'
}

export const NEWSAPI_CONFIG = {
  apiKey: import.meta.env.VITE_NEWSAPI_KEY || '',
  baseUrl: '/api/newsapi',
  // Free tier: 100 requests/day - be conservative
  minRequestInterval: 60000, // 1 minute between requests
  dailyLimit: 100,
  get isConfigured() {
    return !!import.meta.env.VITE_NEWSAPI_KEY
  }
}

export const FINNHUB_CONFIG = {
  apiKey: import.meta.env.VITE_FINNHUB_API_KEY || '',
  baseUrl: '/api/finnhub',
  // Free tier: 60 calls/minute
  minRequestInterval: 1000, // 1 second between requests
  get isConfigured() {
    return !!import.meta.env.VITE_FINNHUB_API_KEY
  }
}

// Cache configuration
export const NEWS_CACHE_CONFIG = {
  key: 'northstar_news_cache',
  ttl: 5 * 60 * 1000, // 5 minutes
  maxItems: 100
}

/**
 * Get list of configured news providers
 * @returns {string[]} Array of configured provider names
 */
export function getConfiguredNewsProviders() {
  const providers = []
  if (NEWSAPI_CONFIG.isConfigured) providers.push(NEWS_PROVIDER_TYPES.NEWSAPI)
  if (FINNHUB_CONFIG.isConfigured) providers.push(NEWS_PROVIDER_TYPES.FINNHUB)
  return providers
}
