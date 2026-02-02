/**
 * News Service
 *
 * Factory for aggregating news from multiple providers.
 * Handles provider selection, caching, deduplication, and fallback.
 */

import { NewsAPIProvider } from './providers/NewsAPIProvider'
import { FinnhubNewsProvider } from './providers/FinnhubNewsProvider'
import { NEWS_PROVIDER_TYPES, NEWS_CACHE_CONFIG, getConfiguredNewsProviders } from './config'
import { deduplicateNews } from './deduplicator'
import { createBalancedFeed, FEED_PRESETS } from '../../utils/feedBalancer'

// NOTE: createBalancedFeed is now imported from shared utility

// Provider singletons
const providers = {
  [NEWS_PROVIDER_TYPES.NEWSAPI]: null,
  [NEWS_PROVIDER_TYPES.FINNHUB]: null,
}

/**
 * Get or create a provider instance
 */
function getProvider(providerName) {
  if (!providers[providerName]) {
    switch (providerName) {
      case NEWS_PROVIDER_TYPES.NEWSAPI:
        providers[providerName] = new NewsAPIProvider()
        break
      case NEWS_PROVIDER_TYPES.FINNHUB:
        providers[providerName] = new FinnhubNewsProvider()
        break
      default:
        console.warn(`Unknown news provider: ${providerName}`)
        return null
    }
  }
  return providers[providerName]
}

/**
 * Load cached news from localStorage
 */
function loadCache() {
  try {
    const cached = localStorage.getItem(NEWS_CACHE_CONFIG.key)
    if (!cached) return null

    const { data, timestamp, category } = JSON.parse(cached)

    // Check if cache is expired
    if (Date.now() - timestamp > NEWS_CACHE_CONFIG.ttl) {
      return null
    }

    return { data, timestamp, category }
  } catch {
    return null
  }
}

/**
 * Save news to localStorage cache
 */
function saveCache(data, category = 'all') {
  try {
    localStorage.setItem(
      NEWS_CACHE_CONFIG.key,
      JSON.stringify({
        data: data.slice(0, NEWS_CACHE_CONFIG.maxItems),
        timestamp: Date.now(),
        category,
      })
    )
  } catch (err) {
    console.warn('[News] Failed to save cache:', err.message)
  }
}

/**
 * Clear the news cache
 */
export function clearNewsCache() {
  try {
    localStorage.removeItem(NEWS_CACHE_CONFIG.key)
  } catch {
    // Ignore errors
  }
}

/**
 * Fetch news from all configured providers and aggregate
 *
 * @param {Object} options - Fetch options
 * @param {string} options.category - 'all' | 'stocks' | 'crypto' | 'economy'
 * @param {number} options.limit - Max articles to return
 * @param {boolean} options.forceRefresh - Skip cache and fetch fresh data
 * @returns {Promise<Array>} Deduplicated news articles
 */
export async function fetchNews(options = {}) {
  const { category = 'all', limit = 30, forceRefresh = false } = options

  // Check cache first
  if (!forceRefresh) {
    const cached = loadCache()
    if (cached && (cached.category === category || cached.category === 'all')) {
      console.log('[News] Returning cached news')
      return cached.data.slice(0, limit)
    }
  }

  const configuredProviders = getConfiguredNewsProviders()

  if (configuredProviders.length === 0) {
    console.warn(
      '[News] No news providers configured. Add VITE_NEWSAPI_KEY or VITE_FINNHUB_API_KEY to .env'
    )
    return []
  }

  console.log(`[News] Fetching from providers: ${configuredProviders.join(', ')}`)

  // Fetch from all providers in parallel
  const fetchPromises = configuredProviders.map(async providerName => {
    const provider = getProvider(providerName)
    console.log(`[News] Provider ${providerName}:`, {
      exists: !!provider,
      available: provider?.isAvailable?.(),
    })

    if (!provider || !provider.isAvailable()) {
      console.log(`[News] Skipping ${providerName} - not available`)
      return []
    }

    try {
      const articles = await provider.fetchNews({ category, limit: Math.ceil(limit * 1.5) })
      console.log(`[News] ${providerName} returned ${articles.length} articles`)
      return articles
    } catch (error) {
      console.warn(`[News] ${providerName} failed:`, error.message)
      return []
    }
  })

  const results = await Promise.allSettled(fetchPromises)
  const allArticles = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value)

  // Deduplicate articles from multiple sources
  const deduplicated = deduplicateNews(allArticles)

  // Create balanced feed with roughly equal representation from each source
  const finalNews = createBalancedFeed(deduplicated, limit, {
    ...FEED_PRESETS.newsFeed,
    debug: true,
  })

  // Cache the results
  saveCache(finalNews, category)

  return finalNews
}

/**
 * Fetch news for a specific symbol
 *
 * @param {string} symbol - Stock or crypto symbol
 * @param {Object} options - Fetch options
 * @returns {Promise<Array>} News articles for the symbol
 */
export async function fetchSymbolNews(symbol, options = {}) {
  const { limit = 10 } = options

  const configuredProviders = getConfiguredNewsProviders()

  if (configuredProviders.length === 0) {
    return []
  }

  // Fetch from all providers in parallel
  const fetchPromises = configuredProviders.map(async providerName => {
    const provider = getProvider(providerName)
    if (!provider || !provider.isAvailable()) {
      return []
    }

    try {
      return await provider.fetchSymbolNews(symbol, { limit })
    } catch (error) {
      console.warn(`[News] ${providerName} symbol fetch failed:`, error.message)
      return []
    }
  })

  const results = await Promise.allSettled(fetchPromises)
  const allArticles = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value)

  // Deduplicate and sort
  const deduplicated = deduplicateNews(allArticles)
  deduplicated.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))

  return deduplicated.slice(0, limit)
}

/**
 * Force refresh news (bypass cache)
 */
export async function refreshNews(options = {}) {
  return fetchNews({ ...options, forceRefresh: true })
}

/**
 * Get information about active news providers
 */
export function getActiveNewsProviders() {
  return getConfiguredNewsProviders().map(name => {
    const provider = getProvider(name)
    return {
      name,
      available: provider?.isAvailable() || false,
    }
  })
}

export { NEWS_PROVIDER_TYPES, NEWS_CACHE_CONFIG }
