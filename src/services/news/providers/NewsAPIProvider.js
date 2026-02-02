/**
 * NewsAPI.org Provider
 *
 * Provides general financial news from NewsAPI.org
 * API Docs: https://newsapi.org/docs/endpoints
 *
 * Free tier: 100 requests/day, 1 month history
 */

import { BaseNewsProvider } from './BaseNewsProvider'
import { NEWSAPI_CONFIG } from '../config'
import { normalizeNewsAPIArticle } from '../transformers'

export class NewsAPIProvider extends BaseNewsProvider {
  constructor() {
    super('newsapi', {
      minRequestInterval: NEWSAPI_CONFIG.minRequestInterval,
      dailyLimit: NEWSAPI_CONFIG.dailyLimit
    })
    this.apiKey = NEWSAPI_CONFIG.apiKey
    this.baseUrl = NEWSAPI_CONFIG.baseUrl
  }

  isAvailable() {
    return NEWSAPI_CONFIG.isConfigured && !this.hasReachedDailyLimit()
  }

  /**
   * Build search query for category
   */
  buildQuery(category) {
    const queries = {
      stocks: 'stocks OR "stock market" OR NYSE OR NASDAQ OR earnings',
      crypto: 'bitcoin OR ethereum OR cryptocurrency OR crypto OR blockchain',
      economy: 'economy OR "federal reserve" OR inflation OR GDP OR employment',
      all: 'stocks OR cryptocurrency OR economy OR "financial markets"'
    }
    return queries[category] || queries.all
  }

  /**
   * Fetch news by category
   */
  async fetchNews(options = {}) {
    const { category = 'all', limit = 20 } = options

    const query = this.buildQuery(category)
    const params = new URLSearchParams({
      q: query,
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: Math.min(limit, 100),
      apiKey: this.apiKey
    })

    const url = `${this.baseUrl}/v2/everything?${params}`

    try {
      console.log('[NewsAPI] Fetching from:', url.replace(this.apiKey, 'API_KEY_HIDDEN'))
      const response = await this.fetchWithRateLimit(url)

      console.log('[NewsAPI] Response status:', response.status, response.statusText)

      if (!response.ok) {
        const errorText = await response.text()
        console.error('[NewsAPI] Error response:', errorText)
        this.handleApiError(response)
      }

      const json = await response.json()

      console.log('[NewsAPI] Response:', { status: json.status, totalResults: json.totalResults, articlesCount: json.articles?.length, code: json.code, message: json.message })

      if (json.status !== 'ok') {
        throw new Error(`[NewsAPI] ${json.message || 'Unknown error'}`)
      }

      const articles = (json.articles || []).map(article =>
        normalizeNewsAPIArticle(article, category)
      )

      console.log('[NewsAPI] Transformed articles:', articles.length)
      return articles
    } catch (error) {
      console.error('[NewsAPI] Fetch error:', error.message)
      throw error
    }
  }

  /**
   * Fetch news for a specific symbol
   */
  async fetchSymbolNews(symbol, options = {}) {
    const { limit = 10 } = options
    const upperSymbol = symbol.toUpperCase()

    // Determine if crypto or stock
    const cryptoSymbols = ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DOGE', 'DOT', 'AVAX']
    const isCrypto = cryptoSymbols.includes(upperSymbol)

    const query = isCrypto
      ? `${upperSymbol} OR ${this.getCryptoName(upperSymbol)}`
      : `${upperSymbol} stock OR "${upperSymbol}"`

    const params = new URLSearchParams({
      q: query,
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: Math.min(limit, 100),
      apiKey: this.apiKey
    })

    const url = `${this.baseUrl}/v2/everything?${params}`

    try {
      const response = await this.fetchWithRateLimit(url)

      if (!response.ok) {
        this.handleApiError(response)
      }

      const json = await response.json()

      if (json.status !== 'ok') {
        throw new Error(`[NewsAPI] ${json.message || 'Unknown error'}`)
      }

      const category = isCrypto ? 'crypto' : 'stocks'
      return (json.articles || []).map(article =>
        normalizeNewsAPIArticle(article, category, [upperSymbol])
      )
    } catch (error) {
      console.error('[NewsAPI] Symbol fetch error:', error.message)
      throw error
    }
  }

  getCryptoName(symbol) {
    const names = {
      BTC: 'bitcoin',
      ETH: 'ethereum',
      SOL: 'solana',
      XRP: 'ripple',
      ADA: 'cardano',
      DOGE: 'dogecoin',
      DOT: 'polkadot',
      AVAX: 'avalanche'
    }
    return names[symbol] || symbol.toLowerCase()
  }
}

export default NewsAPIProvider
