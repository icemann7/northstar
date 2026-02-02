/**
 * Feed Balancer Utility
 *
 * Creates a balanced, interleaved feed from items grouped by a specified key.
 * Prevents too many consecutive items from the same group while maintaining
 * freshness by prioritizing newer items.
 *
 * Used by:
 * - feedService.js (For You page) - groups by item type
 * - news/index.js (News page) - groups by article source
 */

/**
 * Default options for feed balancing
 */
const DEFAULT_OPTIONS = {
  maxConsecutive: 2, // Max items from same group in a row
  switchBias: 0.8, // Probability of switching groups (0-1)
  balanceBias: 0.6, // Probability of picking from largest group
  timestampKey: 'timestamp', // Key for sorting by time
  groupKey: 'type', // Key for grouping items
  debug: false, // Enable debug logging
}

/**
 * Create a balanced, interleaved feed from items
 *
 * @param {Array} items - All items to balance
 * @param {number} limit - Maximum number of items to return
 * @param {Object} options - Configuration options
 * @param {number} options.maxConsecutive - Max consecutive items from same group (default: 2)
 * @param {number} options.switchBias - Probability of switching groups, 0-1 (default: 0.8)
 * @param {number} options.balanceBias - Probability of picking from largest group, 0-1 (default: 0.6)
 * @param {string} options.timestampKey - Key for timestamp field (default: 'timestamp')
 * @param {string} options.groupKey - Key for grouping items (default: 'type')
 * @param {Function} options.getGroup - Custom function to get group from item (overrides groupKey)
 * @param {Function} options.getTimestamp - Custom function to get timestamp from item (overrides timestampKey)
 * @param {boolean} options.debug - Enable debug logging (default: false)
 * @returns {Array} Balanced, interleaved items
 */
export function createBalancedFeed(items, limit, options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options }

  if (!items || items.length === 0) return []

  // Get group identifier for an item
  const getGroup = opts.getGroup || (item => item[opts.groupKey] || 'unknown')

  // Get timestamp for an item
  const getTimestamp = opts.getTimestamp || (item => new Date(item[opts.timestampKey]))

  // Group items
  const byGroup = {}
  items.forEach(item => {
    const group = getGroup(item)
    if (!byGroup[group]) byGroup[group] = []
    byGroup[group].push(item)
  })

  const groups = Object.keys(byGroup)
  const numGroups = groups.length

  if (numGroups === 0) return []
  if (numGroups === 1) {
    // Only one group, sort by timestamp and return
    return items.sort((a, b) => getTimestamp(b) - getTimestamp(a)).slice(0, limit)
  }

  // Sort each group's items by timestamp (newest first)
  groups.forEach(group => {
    byGroup[group].sort((a, b) => getTimestamp(b) - getTimestamp(a))
  })

  // Calculate balanced quota per group
  const perGroup = Math.ceil(limit / numGroups)

  // Create queues for each group (limited to perGroup)
  const queues = {}
  groups.forEach(group => {
    queues[group] = byGroup[group].slice(0, perGroup)
  })

  // Interleave items with randomization and consecutive constraint
  const interleaved = []
  let lastGroup = null
  let consecutiveCount = 0

  while (interleaved.length < limit) {
    // Find groups that still have items
    const availableGroups = groups.filter(g => queues[g].length > 0)
    if (availableGroups.length === 0) break

    let selectedGroup

    if (availableGroups.length === 1) {
      // Only one group left, use it
      selectedGroup = availableGroups[0]
    } else if (lastGroup && consecutiveCount >= opts.maxConsecutive) {
      // Must switch groups - hit max consecutive
      const otherGroups = availableGroups.filter(g => g !== lastGroup)
      selectedGroup = otherGroups[Math.floor(Math.random() * otherGroups.length)]
    } else {
      // Randomize with bias toward switching groups
      const shouldSwitch = lastGroup && consecutiveCount > 0 && Math.random() < opts.switchBias

      if (shouldSwitch) {
        const otherGroups = availableGroups.filter(g => g !== lastGroup)
        if (otherGroups.length > 0) {
          selectedGroup = otherGroups[Math.floor(Math.random() * otherGroups.length)]
        } else {
          selectedGroup = lastGroup
        }
      } else {
        // Pick from group with most remaining items (balance bias)
        if (Math.random() < 1 - opts.balanceBias) {
          // Pure random
          selectedGroup = availableGroups[Math.floor(Math.random() * availableGroups.length)]
        } else {
          // Pick from group with more remaining
          selectedGroup = availableGroups.reduce((a, b) =>
            queues[a].length >= queues[b].length ? a : b
          )
        }
      }
    }

    // Take the next item from selected group
    const item = queues[selectedGroup].shift()
    interleaved.push(item)

    // Track consecutive count
    if (selectedGroup === lastGroup) {
      consecutiveCount++
    } else {
      consecutiveCount = 1
      lastGroup = selectedGroup
    }
  }

  // Debug logging
  if (opts.debug) {
    const finalCounts = {}
    interleaved.forEach(item => {
      const group = getGroup(item)
      finalCounts[group] = (finalCounts[group] || 0) + 1
    })

    // Show first 15 items pattern
    const pattern = interleaved
      .slice(0, 15)
      .map(item => {
        const group = getGroup(item)
        return group[0]?.toUpperCase() || '?'
      })
      .join('')

    console.warn(
      '[FeedBalancer] Balanced feed:',
      finalCounts,
      'Total:',
      interleaved.length,
      'Pattern:',
      pattern + '...'
    )
  }

  return interleaved
}

/**
 * Preset configurations for common use cases
 */
export const FEED_PRESETS = {
  // For You page - groups by item type (chart, news, alert, strategy)
  forYouFeed: {
    groupKey: 'type',
    timestampKey: 'timestamp',
    maxConsecutive: 2,
    switchBias: 0.8,
    balanceBias: 0.6,
  },

  // News page - groups by article source (NewsAPI, Finnhub, etc)
  newsFeed: {
    getGroup: article => article.apiSource || 'Unknown',
    getTimestamp: article => new Date(article.publishedAt),
    maxConsecutive: 3,
    switchBias: 0.7,
    balanceBias: 0.5,
  },
}

export default createBalancedFeed
