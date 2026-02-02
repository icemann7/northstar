/**
 * News Data Transformers
 * Normalizes news articles from different providers to a unified format
 */

import { extractTags, detectCategory, detectNewsType } from './tagExtractor'

/**
 * Generate unique ID from article data
 */
function generateArticleId(title, source, publishedAt) {
  const str = `${title}-${source}-${publishedAt}`
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return `news-${Math.abs(hash).toString(36)}`
}

/**
 * Format publish date for display
 */
function formatTimestamp(dateStr) {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/**
 * Normalize NewsAPI.org article
 *
 * NewsAPI format:
 * {
 *   source: { id, name },
 *   author: string,
 *   title: string,
 *   description: string,
 *   url: string,
 *   urlToImage: string,
 *   publishedAt: string,
 *   content: string
 * }
 */
export function normalizeNewsAPIArticle(article, categoryHint = 'all', symbolHints = []) {
  const title = article.title || ''
  const description = article.description || article.content || ''
  const sourceName = article.source?.name || 'Unknown Source'
  const publishedAt = article.publishedAt || new Date().toISOString()

  // Extract tags from title and description
  const extractedTags = extractTags(title + ' ' + description)
  const tags = [...new Set([...symbolHints, ...extractedTags])]

  // Detect category from content if not specified
  const category = categoryHint !== 'all'
    ? categoryHint
    : detectCategory(title + ' ' + description)

  return {
    id: generateArticleId(title, sourceName, publishedAt),
    title: title,
    source: sourceName,
    apiSource: 'NewsAPI',
    summary: description.slice(0, 300) + (description.length > 300 ? '...' : ''),
    url: article.url || '#',
    publishedAt: publishedAt,
    timestamp: formatTimestamp(publishedAt),
    tags: tags,
    category: category,
    type: detectNewsType(title),
    image: article.urlToImage || null
  }
}

/**
 * Normalize Finnhub article
 *
 * Finnhub format:
 * {
 *   category: string,
 *   datetime: number (unix timestamp),
 *   headline: string,
 *   id: number,
 *   image: string,
 *   related: string (comma-separated symbols),
 *   source: string,
 *   summary: string,
 *   url: string
 * }
 */
export function normalizeFinnhubArticle(article, categoryHint = 'all', symbolHints = []) {
  const headline = article.headline || ''
  const summary = article.summary || ''
  const sourceName = article.source || 'Finnhub'
  const datetime = article.datetime
    ? new Date(article.datetime * 1000).toISOString()
    : new Date().toISOString()

  // Parse related symbols from Finnhub's comma-separated format
  const relatedSymbols = article.related
    ? article.related.split(',').map(s => s.trim()).filter(Boolean)
    : []

  // Combine with hints and extracted tags
  const extractedTags = extractTags(headline + ' ' + summary)
  const tags = [...new Set([...symbolHints, ...relatedSymbols, ...extractedTags])]

  // Map Finnhub category to our categories
  let category = categoryHint
  if (article.category === 'crypto') category = 'crypto'
  else if (categoryHint === 'all') category = detectCategory(headline + ' ' + summary)

  return {
    id: `finnhub-${article.id || generateArticleId(headline, sourceName, datetime)}`,
    title: headline,
    source: sourceName,
    apiSource: 'Finnhub',
    summary: summary.slice(0, 300) + (summary.length > 300 ? '...' : ''),
    url: article.url || '#',
    publishedAt: datetime,
    timestamp: formatTimestamp(datetime),
    tags: tags.slice(0, 5),
    category: category,
    type: detectNewsType(headline),
    image: article.image || null
  }
}
