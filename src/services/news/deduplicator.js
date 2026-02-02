/**
 * News Deduplicator
 * Removes duplicate articles from aggregated news feeds
 */

/**
 * Normalize title for comparison
 */
function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Calculate similarity between two strings (Jaccard similarity)
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {number} Similarity score 0-1
 */
function calculateSimilarity(a, b) {
  const wordsA = new Set(normalizeTitle(a).split(' '))
  const wordsB = new Set(normalizeTitle(b).split(' '))

  const intersection = new Set([...wordsA].filter(x => wordsB.has(x)))
  const union = new Set([...wordsA, ...wordsB])

  return intersection.size / union.size
}

/**
 * Check if two articles are duplicates
 * @param {Object} a - First article
 * @param {Object} b - Second article
 * @param {number} threshold - Similarity threshold (default 0.7)
 * @returns {boolean}
 */
function isDuplicate(a, b, threshold = 0.7) {
  // Same URL is definitely a duplicate
  if (a.url && b.url && a.url === b.url) {
    return true
  }

  // Check title similarity
  const titleSimilarity = calculateSimilarity(a.title, b.title)
  if (titleSimilarity >= threshold) {
    return true
  }

  return false
}

/**
 * Deduplicate news articles from multiple sources
 * Keeps the article from the preferred source when duplicates are found
 *
 * @param {Array} articles - Array of news articles
 * @param {Object} options - Deduplication options
 * @returns {Array} Deduplicated articles
 */
export function deduplicateNews(articles, options = {}) {
  const {
    threshold = 0.85, // Increased from 0.7 to reduce false positives
    preferredSources = ['NewsAPI', 'Finnhub'] // Changed order to prefer NewsAPI
  } = options

  if (!articles || articles.length === 0) return []

  // Count by source before dedup
  const beforeCounts = {}
  articles.forEach(a => {
    beforeCounts[a.apiSource] = (beforeCounts[a.apiSource] || 0) + 1
  })
  console.log('[Dedup] Before:', beforeCounts, 'Total:', articles.length)

  // Sort by source preference, then by publish date
  const sorted = [...articles].sort((a, b) => {
    const aIdx = preferredSources.indexOf(a.apiSource)
    const bIdx = preferredSources.indexOf(b.apiSource)

    // Prefer listed sources over unlisted
    if (aIdx !== -1 && bIdx === -1) return -1
    if (bIdx !== -1 && aIdx === -1) return 1

    // If both listed, prefer earlier in list
    if (aIdx !== bIdx) return aIdx - bIdx

    // Same source or both unlisted: prefer newer
    return new Date(b.publishedAt) - new Date(a.publishedAt)
  })

  const unique = []
  const seen = new Map()
  let dupeCount = 0

  for (const article of sorted) {
    const normalizedTitle = normalizeTitle(article.title)
    let isDupe = false

    // Check against all seen articles
    for (const [, seenArticle] of seen) {
      if (isDuplicate(article, seenArticle, threshold)) {
        isDupe = true
        dupeCount++
        break
      }
    }

    if (!isDupe) {
      unique.push(article)
      seen.set(normalizedTitle, article)
    }
  }

  // Count by source after dedup
  const afterCounts = {}
  unique.forEach(a => {
    afterCounts[a.apiSource] = (afterCounts[a.apiSource] || 0) + 1
  })
  console.log('[Dedup] After:', afterCounts, 'Total:', unique.length, 'Removed:', dupeCount)

  return unique
}
