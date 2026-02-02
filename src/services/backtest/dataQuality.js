/**
 * Data Quality Analysis Module
 * Analyzes historical data quality and generates warnings
 */

/**
 * Detect data resolution (tick, minute, hourly, daily)
 * @param {Array} data - Array of price data points
 * @returns {string} Resolution type
 */
export function detectResolution(data) {
  if (!data || data.length < 2) return 'unknown'

  // Calculate time differences between consecutive points
  const timeDiffs = []
  for (let i = 1; i < Math.min(data.length, 100); i++) {
    const date1 = new Date(data[i - 1].date || data[i - 1].timestamp)
    const date2 = new Date(data[i].date || data[i].timestamp)
    const diffMinutes = (date2 - date1) / (1000 * 60)
    if (diffMinutes > 0) timeDiffs.push(diffMinutes)
  }

  if (timeDiffs.length === 0) return 'unknown'

  const avgDiff = timeDiffs.reduce((a, b) => a + b, 0) / timeDiffs.length

  if (avgDiff < 1) return 'tick'
  if (avgDiff <= 5) return 'minute'
  if (avgDiff <= 60) return 'hourly'
  if (avgDiff <= 1440) return 'daily'
  return 'weekly'
}

/**
 * Calculate date range coverage percentage
 * @param {Array} data - Price data
 * @param {Object} expectedRange - { startDate, endDate }
 * @returns {number} Coverage percentage 0-1
 */
export function calculateCoverage(data, expectedRange) {
  if (!data || data.length === 0) return 0
  if (!expectedRange) return 1

  const start = new Date(expectedRange.startDate)
  const end = new Date(expectedRange.endDate)
  const expectedDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24))

  // Count trading days (exclude weekends for stocks)
  const expectedTradingDays = Math.floor(expectedDays * (5 / 7))

  const actualDays = data.length

  return Math.min(actualDays / expectedTradingDays, 1)
}

/**
 * Find missing trading days in data
 * @param {Array} data - Price data with dates
 * @param {Object} expectedRange - { startDate, endDate }
 * @returns {Array} Array of missing date strings
 */
export function findMissingDays(data, expectedRange) {
  if (!data || data.length === 0) return []

  const dataDateSet = new Set(
    data.map(d => {
      const date = new Date(d.date || d.timestamp)
      return date.toISOString().split('T')[0]
    })
  )

  const missingDays = []
  const start = new Date(expectedRange?.startDate || data[0].date)
  const end = new Date(expectedRange?.endDate || data[data.length - 1].date)

  const current = new Date(start)
  while (current <= end) {
    const dayOfWeek = current.getDay()
    // Skip weekends
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      const dateStr = current.toISOString().split('T')[0]
      if (!dataDateSet.has(dateStr)) {
        missingDays.push(dateStr)
      }
    }
    current.setDate(current.getDate() + 1)
  }

  return missingDays
}

/**
 * Detect significant gaps in data (more than 5 trading days)
 * @param {Array} data - Price data
 * @returns {Array} Array of gap objects { startDate, endDate, days }
 */
export function detectGaps(data) {
  if (!data || data.length < 2) return []

  const gaps = []

  for (let i = 1; i < data.length; i++) {
    const prevDate = new Date(data[i - 1].date || data[i - 1].timestamp)
    const currDate = new Date(data[i].date || data[i].timestamp)
    const diffDays = (currDate - prevDate) / (1000 * 60 * 60 * 24)

    // Account for weekends (3 days is normal for Friday to Monday)
    if (diffDays > 5) {
      gaps.push({
        startDate: prevDate.toISOString().split('T')[0],
        endDate: currDate.toISOString().split('T')[0],
        days: Math.round(diffDays),
      })
    }
  }

  return gaps
}

/**
 * Detect price anomalies (extreme moves, zeros, negatives)
 * @param {Array} data - Price data with OHLCV
 * @returns {Array} Array of anomaly objects
 */
export function detectPriceAnomalies(data) {
  if (!data || data.length < 2) return []

  const anomalies = []

  for (let i = 1; i < data.length; i++) {
    const prev = data[i - 1]
    const curr = data[i]

    const prevClose = prev.close || prev.price
    const currClose = curr.close || curr.price
    const currHigh = curr.high || currClose
    const currLow = curr.low || currClose

    // Check for zeros or negatives
    if (currClose <= 0 || currHigh <= 0 || currLow <= 0) {
      anomalies.push({
        date: curr.date || curr.timestamp,
        type: 'invalid_price',
        severity: 'critical',
        message: 'Zero or negative price detected',
      })
      continue
    }

    // Check for extreme daily moves (> 50%)
    const dailyReturn = Math.abs((currClose - prevClose) / prevClose)
    if (dailyReturn > 0.5) {
      anomalies.push({
        date: curr.date || curr.timestamp,
        type: 'extreme_move',
        severity: 'warning',
        message: `Extreme daily move: ${(dailyReturn * 100).toFixed(1)}%`,
        value: dailyReturn,
      })
    }

    // Check for OHLC consistency
    if (currHigh < currLow) {
      anomalies.push({
        date: curr.date || curr.timestamp,
        type: 'ohlc_error',
        severity: 'critical',
        message: 'High price is lower than low price',
      })
    }

    if (currClose > currHigh || currClose < currLow) {
      anomalies.push({
        date: curr.date || curr.timestamp,
        type: 'ohlc_error',
        severity: 'warning',
        message: 'Close price outside high-low range',
      })
    }
  }

  return anomalies
}

/**
 * Detect volume anomalies
 * @param {Array} data - Price data with volume
 * @returns {Array} Array of volume anomaly objects
 */
export function detectVolumeAnomalies(data) {
  if (!data || data.length < 20) return []

  const anomalies = []

  // Calculate average volume
  const volumes = data.map(d => d.volume || 0).filter(v => v > 0)
  if (volumes.length === 0) return []

  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length
  const stdVolume = Math.sqrt(
    volumes.reduce((sum, v) => sum + Math.pow(v - avgVolume, 2), 0) / volumes.length
  )

  for (const bar of data) {
    const volume = bar.volume || 0

    // Check for zero volume
    if (volume === 0) {
      anomalies.push({
        date: bar.date || bar.timestamp,
        type: 'zero_volume',
        severity: 'info',
        message: 'Zero trading volume',
      })
    }
    // Check for extreme volume (> 5 standard deviations)
    else if (volume > avgVolume + 5 * stdVolume) {
      anomalies.push({
        date: bar.date || bar.timestamp,
        type: 'extreme_volume',
        severity: 'info',
        message: `Extreme volume: ${(volume / avgVolume).toFixed(1)}x average`,
        value: volume / avgVolume,
      })
    }
  }

  return anomalies
}

/**
 * Check if data appears to be adjusted for stock splits
 * @param {Array} data - Price data
 * @returns {boolean}
 */
export function checkSplitAdjustment(data) {
  if (!data || data.length < 100) return true // Assume adjusted if not enough data

  // Look for sudden 50% drops that might indicate unadjusted split
  for (let i = 1; i < data.length; i++) {
    const prevClose = data[i - 1].close || data[i - 1].price
    const currClose = data[i].close || data[i].price
    const change = (currClose - prevClose) / prevClose

    // Exact 50% or 33% drops might be unadjusted splits
    if (Math.abs(change + 0.5) < 0.01 || Math.abs(change + 0.333) < 0.01) {
      return false // Likely unadjusted
    }
  }

  return true
}

/**
 * Check if data appears to be adjusted for dividends
 * @param {Array} data - Price data
 * @returns {boolean}
 */
export function checkDividendAdjustment(_data) {
  // Hard to detect without dividend data
  // Return true as default assumption
  return true
}

/**
 * Assess survivorship bias risk
 * @param {string} symbol - Stock symbol
 * @param {Array} data - Price data
 * @returns {string} Risk level: 'low', 'medium', 'high'
 */
export function assessSurvivorshipRisk(symbol, data) {
  if (!data || data.length === 0) return 'unknown'

  // Check if data goes back far enough
  const firstDate = new Date(data[0].date || data[0].timestamp)
  const yearsOfData = (Date.now() - firstDate.getTime()) / (1000 * 60 * 60 * 24 * 365)

  if (yearsOfData < 3) return 'high' // Short history = high survivorship bias risk
  if (yearsOfData < 10) return 'medium'
  return 'low'
}

/**
 * Comprehensive data quality analysis
 * @param {Array} data - Array of price data
 * @param {string} symbol - Symbol being analyzed
 * @param {Object} expectedRange - { startDate, endDate }
 * @returns {Object} Quality report
 */
export function analyzeDataQuality(data, symbol, expectedRange) {
  const resolution = detectResolution(data)
  const coverage = calculateCoverage(data, expectedRange)
  const missingDays = findMissingDays(data, expectedRange)
  const gaps = detectGaps(data)
  const priceAnomalies = detectPriceAnomalies(data)
  const volumeAnomalies = detectVolumeAnomalies(data)
  const splitAdjusted = checkSplitAdjustment(data)
  const dividendAdjusted = checkDividendAdjustment(data)
  const survivorshipRisk = assessSurvivorshipRisk(symbol, data)

  return {
    symbol,
    resolution,
    dateRangeCoverage: coverage,
    missingDays: missingDays.slice(0, 10), // Limit to first 10
    missingDaysCount: missingDays.length,
    gapsDetected: gaps,
    priceAnomalies: priceAnomalies.slice(0, 10),
    priceAnomaliesCount: priceAnomalies.length,
    volumeAnomalies: volumeAnomalies.slice(0, 10),
    volumeAnomaliesCount: volumeAnomalies.length,
    adjustedForSplits: splitAdjusted,
    adjustedForDividends: dividendAdjusted,
    survivorshipBiasRisk: survivorshipRisk,
    dataPoints: data?.length || 0,
    firstDate: data?.[0]?.date || data?.[0]?.timestamp || null,
    lastDate: data?.[data?.length - 1]?.date || data?.[data?.length - 1]?.timestamp || null,
  }
}

/**
 * Generate user-friendly warnings from quality report
 * @param {Object} qualityReport - Output from analyzeDataQuality
 * @returns {Array} Array of warning objects { level, message }
 */
export function generateDataQualityWarnings(qualityReport) {
  const warnings = []

  // Coverage warnings
  if (qualityReport.dateRangeCoverage < 0.8) {
    warnings.push({
      level: 'high',
      type: 'coverage',
      message: `Only ${(qualityReport.dateRangeCoverage * 100).toFixed(0)}% of expected trading days have data`,
    })
  } else if (qualityReport.dateRangeCoverage < 0.95) {
    warnings.push({
      level: 'medium',
      type: 'coverage',
      message: `${(qualityReport.dateRangeCoverage * 100).toFixed(0)}% date coverage (some days missing)`,
    })
  }

  // Gap warnings
  if (qualityReport.gapsDetected.length > 0) {
    const largestGap = Math.max(...qualityReport.gapsDetected.map(g => g.days))
    warnings.push({
      level: largestGap > 10 ? 'high' : 'medium',
      type: 'gaps',
      message: `${qualityReport.gapsDetected.length} data gap(s) detected (largest: ${largestGap} days)`,
    })
  }

  // Price anomaly warnings
  const criticalAnomalies = qualityReport.priceAnomalies.filter(a => a.severity === 'critical')
  if (criticalAnomalies.length > 0) {
    warnings.push({
      level: 'high',
      type: 'price_anomaly',
      message: `${criticalAnomalies.length} critical price anomaly detected (invalid data)`,
    })
  } else if (qualityReport.priceAnomaliesCount > 5) {
    warnings.push({
      level: 'medium',
      type: 'price_anomaly',
      message: `${qualityReport.priceAnomaliesCount} price anomalies detected (extreme moves)`,
    })
  }

  // Split adjustment warning
  if (!qualityReport.adjustedForSplits) {
    warnings.push({
      level: 'high',
      type: 'adjustment',
      message: 'Data may not be adjusted for stock splits',
    })
  }

  // Survivorship bias warning
  if (qualityReport.survivorshipBiasRisk === 'high') {
    warnings.push({
      level: 'medium',
      type: 'survivorship',
      message: 'Short data history - potential survivorship bias',
    })
  }

  // Resolution warning
  if (qualityReport.resolution === 'unknown') {
    warnings.push({
      level: 'low',
      type: 'resolution',
      message: 'Could not determine data resolution',
    })
  }

  // Data points warning
  if (qualityReport.dataPoints < 100) {
    warnings.push({
      level: 'medium',
      type: 'sample_size',
      message: `Limited data: only ${qualityReport.dataPoints} data points`,
    })
  }

  return warnings.sort((a, b) => {
    const levelOrder = { high: 0, medium: 1, low: 2 }
    return levelOrder[a.level] - levelOrder[b.level]
  })
}

/**
 * Calculate overall data quality score (0-100)
 * @param {Object} qualityReport - Output from analyzeDataQuality
 * @returns {number} Quality score
 */
export function calculateDataQualityScore(qualityReport) {
  let score = 100

  // Penalize for low coverage
  if (qualityReport.dateRangeCoverage < 1) {
    score -= (1 - qualityReport.dateRangeCoverage) * 30
  }

  // Penalize for gaps
  score -= Math.min(qualityReport.gapsDetected.length * 5, 20)

  // Penalize for price anomalies
  const criticalCount = qualityReport.priceAnomalies.filter(a => a.severity === 'critical').length
  score -= criticalCount * 10
  score -= Math.min(qualityReport.priceAnomaliesCount * 2, 15)

  // Penalize for unadjusted data
  if (!qualityReport.adjustedForSplits) score -= 15

  // Penalize for survivorship risk
  if (qualityReport.survivorshipBiasRisk === 'high') score -= 10
  if (qualityReport.survivorshipBiasRisk === 'medium') score -= 5

  // Penalize for small sample size
  if (qualityReport.dataPoints < 100) score -= 15
  else if (qualityReport.dataPoints < 252) score -= 5

  return Math.max(0, Math.min(100, Math.round(score)))
}

/**
 * Get quality grade from score
 * @param {number} score - Quality score 0-100
 * @returns {Object} { grade, color }
 */
export function getQualityGrade(score) {
  if (score >= 90) return { grade: 'A', color: 'var(--accent-green)', label: 'Excellent' }
  if (score >= 80) return { grade: 'B', color: 'var(--accent-primary)', label: 'Good' }
  if (score >= 70) return { grade: 'C', color: 'var(--accent-yellow)', label: 'Fair' }
  if (score >= 60) return { grade: 'D', color: 'var(--accent-orange)', label: 'Poor' }
  return { grade: 'F', color: 'var(--accent-red)', label: 'Unreliable' }
}
