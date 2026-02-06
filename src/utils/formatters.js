// Utility functions for formatting data

/**
 * Format a number as currency
 */
export function formatCurrency(value, options = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  const {
    currency = 'USD',
    minimumFractionDigits: minDigits = 2,
    maximumFractionDigits: maxDigits = 2,
    compact = false,
  } = options

  // Ensure min is never greater than max
  const maximumFractionDigits = maxDigits
  const minimumFractionDigits = Math.min(minDigits, maxDigits)

  if (compact && Math.abs(value) >= 1e9) {
    return `$${(value / 1e9).toFixed(2)}B`
  }
  if (compact && Math.abs(value) >= 1e6) {
    return `$${(value / 1e6).toFixed(2)}M`
  }
  if (compact && Math.abs(value) >= 1e3) {
    return `$${(value / 1e3).toFixed(2)}K`
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value)
}

/**
 * Format a number as a percentage
 */
export function formatPercent(value, options = {}) {
  const { minimumFractionDigits = 2, maximumFractionDigits = 2, showSign = true } = options

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value / 100)

  if (showSign && value > 0) {
    return `+${formatted}`
  }

  return formatted
}

/**
 * Format a number with commas
 */
export function formatNumber(value, options = {}) {
  const { minimumFractionDigits = 0, maximumFractionDigits = 2 } = options

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value)
}

/**
 * Format a price change with sign
 */
export function formatPriceChange(value, options = {}) {
  const { minimumFractionDigits = 2, maximumFractionDigits = 2 } = options

  const formatted = formatNumber(Math.abs(value), { minimumFractionDigits, maximumFractionDigits })

  if (value > 0) {
    return `+$${formatted}`
  } else if (value < 0) {
    return `-$${formatted}`
  }

  return `$${formatted}`
}

/**
 * Format large numbers in compact notation
 * @param {number} value - The number to format
 * @param {number} [decimals=2] - Number of decimal places
 * @returns {string} Formatted string (e.g. "1.50M", "3.2K")
 */
export function formatCompact(value, decimals = 2) {
  if (Math.abs(value) >= 1e12) {
    return `${(value / 1e12).toFixed(decimals)}T`
  }
  if (Math.abs(value) >= 1e9) {
    return `${(value / 1e9).toFixed(decimals)}B`
  }
  if (Math.abs(value) >= 1e6) {
    return `${(value / 1e6).toFixed(decimals)}M`
  }
  if (Math.abs(value) >= 1e3) {
    return `${(value / 1e3).toFixed(decimals)}K`
  }
  return value.toFixed(decimals)
}

/**
 * Format a date relative to now
 */
export function formatRelativeTime(date) {
  const now = new Date()
  const diff = now - new Date(date)

  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`

  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Get CSS class for price change direction
 */
export function getPriceChangeClass(value) {
  if (value > 0) return 'positive'
  if (value < 0) return 'negative'
  return ''
}

/**
 * Format slippage cost with appropriate precision
 * Uses more decimal places for small values to avoid showing $0.00
 */
export function formatSlippage(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  const absValue = Math.abs(value)

  // For very small values, show more decimal places
  if (absValue > 0 && absValue < 0.01) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    }).format(value)
  }

  // For small values between $0.01 and $1, show 3 decimals
  if (absValue >= 0.01 && absValue < 1) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(value)
  }

  // For larger values, use standard 2 decimal places
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}
