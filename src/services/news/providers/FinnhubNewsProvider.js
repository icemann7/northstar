/**
 * Finnhub.io News Provider
 *
 * Provides market news and company-specific news from Finnhub.io
 * API Docs: https://finnhub.io/docs/api/market-news
 *
 * Free tier: 60 calls/minute
 */

import { BaseNewsProvider } from './BaseNewsProvider'
import { FINNHUB_CONFIG } from '../config'
import { normalizeFinnhubArticle } from '../transformers'

export class FinnhubNewsProvider extends BaseNewsProvider {
  constructor() {
    super('finnhub', {
      minRequestInterval: FINNHUB_CONFIG.minRequestInterval
    })
    this.apiKey = FINNHUB_CONFIG.apiKey
    this.baseUrl = FINNHUB_CONFIG.baseUrl
  }

  isAvailable() {
    return FINNHUB_CONFIG.isConfigured
  }

  /**
   * Map our categories to Finnhub categories
   * Finnhub categories: general, forex, crypto, merger
   */
  mapCategory(category) {
    const mapping = {
      stocks: 'general',
      crypto: 'crypto',
      economy: 'general',
      all: 'general'
    }
    return mapping[category] || 'general'
  }

  /**
   * Fetch general market news
   */
  async fetchNews(options = {}) {
    const { category = 'all', limit = 20 } = options

    const finnhubCategory = this.mapCategory(category)
    const url = `${this.baseUrl}/api/v1/news?category=${finnhubCategory}&token=${this.apiKey}`

    try {
      const response = await this.fetchWithRateLimit(url)

      if (!response.ok) {
        this.handleApiError(response)
      }

      const articles = await response.json()

      if (!Array.isArray(articles)) {
        throw new Error('[Finnhub] Unexpected response format')
      }

      return articles
        .slice(0, limit)
        .map(article => normalizeFinnhubArticle(article, category))
    } catch (error) {
      console.error('[Finnhub] Fetch error:', error.message)
      throw error
    }
  }

  /**
   * Fetch company-specific news
   */
  async fetchSymbolNews(symbol, options = {}) {
    const { limit = 10, days = 7 } = options
    const upperSymbol = symbol.toUpperCase()

    // Calculate date range
    const to = new Date()
    const from = new Date()
    from.setDate(from.getDate() - days)

    const fromStr = from.toISOString().split('T')[0]
    const toStr = to.toISOString().split('T')[0]

    const url = `${this.baseUrl}/api/v1/company-news?symbol=${upperSymbol}&from=${fromStr}&to=${toStr}&token=${this.apiKey}`

    try {
      const response = await this.fetchWithRateLimit(url)

      if (!response.ok) {
        this.handleApiError(response)
      }

      const articles = await response.json()

      if (!Array.isArray(articles)) {
        return []
      }

      return articles
        .slice(0, limit)
        .map(article => normalizeFinnhubArticle(article, 'stocks', [upperSymbol]))
    } catch (error) {
      console.error('[Finnhub] Symbol fetch error:', error.message)
      throw error
    }
  }
}

export default FinnhubNewsProvider
