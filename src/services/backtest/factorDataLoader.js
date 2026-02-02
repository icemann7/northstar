/**
 * Factor Data Loader
 *
 * Loads and manages Fama-French factor data from pre-downloaded JSON files.
 * Factor data is sourced from Kenneth French's Data Library:
 * https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html
 *
 * Available factors:
 * - Mkt-RF: Market excess return (market return minus risk-free rate)
 * - SMB: Small Minus Big (size factor)
 * - HML: High Minus Low (value factor)
 * - RMW: Robust Minus Weak (profitability factor)
 * - CMA: Conservative Minus Aggressive (investment factor)
 * - MOM: Momentum factor
 * - RF: Risk-free rate
 */

// Cache for loaded factor data
let cachedFactorData = null

/**
 * Load factor data from JSON file
 *
 * @param {string} frequency - 'daily' or 'monthly' (default: 'daily')
 * @returns {Promise<Object|null>} Factor data object or null on error
 */
export async function loadFactorData(frequency = 'daily') {
  // Return cached data if available
  if (cachedFactorData) {
    return cachedFactorData
  }

  try {
    const response = await fetch(`/data/factors/fama-french-${frequency}.json`)

    if (!response.ok) {
      console.error(`Failed to load factor data: HTTP ${response.status}`)
      return null
    }

    const data = await response.json()
    cachedFactorData = data
    return data
  } catch (error) {
    console.error('Error loading factor data:', error)
    return null
  }
}

/**
 * Get factor returns for a specific date range
 *
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {string[]} factors - Optional list of specific factors to include
 * @returns {Promise<Object|null>} Object with factor arrays and dates, or null on error
 */
export async function getFactorReturnsForDateRange(startDate, endDate, factors = null) {
  const data = await loadFactorData()

  if (!data || !data.data) {
    return null
  }

  // Filter by date range
  const filteredData = data.data.filter(row =>
    row.date >= startDate && row.date <= endDate
  )

  // Determine which factors to include
  const availableFactors = data.metadata.factors
  const requestedFactors = factors || availableFactors

  // Build result object
  const result = {
    dates: []
  }

  // Initialize arrays for each factor
  requestedFactors.forEach(factor => {
    result[factor] = []
  })

  // Populate arrays
  filteredData.forEach(row => {
    result.dates.push(row.date)
    requestedFactors.forEach(factor => {
      result[factor].push(row[factor] ?? null)
    })
  })

  return result
}

/**
 * Align factor data with strategy returns by date
 *
 * Only includes dates present in both the strategy returns and factor data.
 * This is crucial for accurate factor analysis regression.
 *
 * @param {Array<{date: string, return: number}>} strategyReturns - Strategy daily returns with dates
 * @param {string[]} factors - Optional list of specific factors to include
 * @returns {Promise<Object|null>} Aligned data object or null on error
 */
export async function alignFactorDataWithReturns(strategyReturns, factors = null) {
  if (!strategyReturns || strategyReturns.length === 0) {
    return null
  }

  const data = await loadFactorData()

  if (!data || !data.data) {
    return null
  }

  // Create a map of factor data by date for O(1) lookup
  const factorDataByDate = new Map()
  data.data.forEach(row => {
    factorDataByDate.set(row.date, row)
  })

  // Determine which factors to include
  const availableFactors = data.metadata.factors
  const requestedFactors = factors || availableFactors

  // Build aligned result
  const result = {
    dates: [],
    strategyReturns: [],
    factorReturns: {}
  }

  // Initialize factor arrays
  requestedFactors.forEach(factor => {
    result.factorReturns[factor] = []
  })

  // Align by date
  strategyReturns.forEach(strategyRow => {
    const factorRow = factorDataByDate.get(strategyRow.date)

    if (factorRow) {
      result.dates.push(strategyRow.date)
      result.strategyReturns.push(strategyRow.return)

      requestedFactors.forEach(factor => {
        result.factorReturns[factor].push(factorRow[factor] ?? null)
      })
    }
  })

  if (result.dates.length === 0) {
    return null
  }

  return result
}

/**
 * Get metadata about the factor data
 *
 * @returns {Promise<Object|null>} Metadata object or null on error
 */
export async function getFactorMetadata() {
  const data = await loadFactorData()

  if (!data || !data.metadata) {
    return null
  }

  return data.metadata
}

/**
 * Clear the factor data cache
 * Useful for forcing a reload or testing
 */
export function clearFactorCache() {
  cachedFactorData = null
}

/**
 * Check if factor data is available for a date range
 *
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @returns {Promise<Object>} Availability info
 */
export async function checkFactorDataAvailability(startDate, endDate) {
  const data = await loadFactorData()

  if (!data || !data.metadata) {
    return {
      available: false,
      reason: 'Factor data not loaded'
    }
  }

  const { dateRange } = data.metadata

  if (startDate < dateRange.start) {
    return {
      available: false,
      reason: `Start date ${startDate} is before factor data start ${dateRange.start}`,
      partialOverlap: endDate >= dateRange.start
    }
  }

  if (endDate > dateRange.end) {
    return {
      available: true,
      warning: `End date ${endDate} is after factor data end ${dateRange.end}`,
      partialCoverage: true
    }
  }

  return {
    available: true,
    fullCoverage: true
  }
}

/**
 * Get factor descriptions for UI display
 *
 * @returns {Object} Factor name to description mapping
 */
export function getFactorDescriptions() {
  return {
    'Mkt-RF': {
      name: 'Market',
      fullName: 'Market Excess Return',
      description: 'Return of the market portfolio minus the risk-free rate',
      interpretation: 'Beta > 1 means more volatile than market'
    },
    'SMB': {
      name: 'Size',
      fullName: 'Small Minus Big',
      description: 'Return of small-cap stocks minus large-cap stocks',
      interpretation: 'Positive loading indicates small-cap tilt'
    },
    'HML': {
      name: 'Value',
      fullName: 'High Minus Low',
      description: 'Return of value stocks minus growth stocks',
      interpretation: 'Positive loading indicates value tilt'
    },
    'RMW': {
      name: 'Profitability',
      fullName: 'Robust Minus Weak',
      description: 'Return of high profitability stocks minus low profitability',
      interpretation: 'Positive loading indicates quality tilt'
    },
    'CMA': {
      name: 'Investment',
      fullName: 'Conservative Minus Aggressive',
      description: 'Return of low investment stocks minus high investment',
      interpretation: 'Positive loading indicates conservative investment style'
    },
    'MOM': {
      name: 'Momentum',
      fullName: 'Momentum',
      description: 'Return of past winners minus past losers',
      interpretation: 'Positive loading indicates momentum strategy'
    },
    'RF': {
      name: 'Risk-Free',
      fullName: 'Risk-Free Rate',
      description: 'Treasury bill rate',
      interpretation: 'Used as benchmark for excess returns'
    }
  }
}
