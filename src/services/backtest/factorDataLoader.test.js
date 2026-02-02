/**
 * Factor Data Loader Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  loadFactorData,
  getFactorReturnsForDateRange,
  alignFactorDataWithReturns,
  getFactorMetadata,
  clearFactorCache
} from './factorDataLoader'

// Mock fetch
const mockFactorData = {
  metadata: {
    source: 'Kenneth French Data Library',
    frequency: 'daily',
    factors: ['Mkt-RF', 'SMB', 'HML', 'RMW', 'CMA', 'MOM', 'RF'],
    dateRange: { start: '2020-01-02', end: '2020-01-10' },
    recordCount: 7,
    downloadedAt: '2024-01-01T00:00:00.000Z'
  },
  data: [
    { date: '2020-01-02', 'Mkt-RF': 0.001, SMB: 0.002, HML: -0.001, RF: 0.00005 },
    { date: '2020-01-03', 'Mkt-RF': -0.002, SMB: 0.001, HML: 0.002, RF: 0.00005 },
    { date: '2020-01-06', 'Mkt-RF': 0.003, SMB: -0.001, HML: 0.001, RF: 0.00005 },
    { date: '2020-01-07', 'Mkt-RF': 0.001, SMB: 0.003, HML: -0.002, RF: 0.00005 },
    { date: '2020-01-08', 'Mkt-RF': -0.001, SMB: 0.002, HML: 0.001, RF: 0.00005 },
    { date: '2020-01-09', 'Mkt-RF': 0.002, SMB: -0.002, HML: 0.003, RF: 0.00005 },
    { date: '2020-01-10', 'Mkt-RF': 0.001, SMB: 0.001, HML: -0.001, RF: 0.00005 }
  ]
}

// ============================================================================
// Setup
// ============================================================================

beforeEach(() => {
  clearFactorCache()
  global.fetch = vi.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve(mockFactorData)
    })
  )
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ============================================================================
// loadFactorData Tests
// ============================================================================

describe('loadFactorData', () => {
  it('loads factor data from JSON file', async () => {
    const data = await loadFactorData()

    expect(data).not.toBeNull()
    expect(data.metadata).toBeDefined()
    expect(data.data).toHaveLength(7)
    expect(fetch).toHaveBeenCalledWith('/data/factors/fama-french-daily.json')
  })

  it('caches data after first load', async () => {
    await loadFactorData()
    await loadFactorData()

    // Should only fetch once due to caching
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('returns null on fetch error', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))

    const data = await loadFactorData()

    expect(data).toBeNull()
  })

  it('returns null on non-ok response', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 404
      })
    )

    const data = await loadFactorData()

    expect(data).toBeNull()
  })
})

// ============================================================================
// getFactorReturnsForDateRange Tests
// ============================================================================

describe('getFactorReturnsForDateRange', () => {
  it('returns factor returns within date range', async () => {
    const returns = await getFactorReturnsForDateRange('2020-01-03', '2020-01-08')

    expect(returns).not.toBeNull()
    expect(returns['Mkt-RF']).toHaveLength(4) // Jan 3, 6, 7, 8
    expect(returns.SMB).toHaveLength(4)
    expect(returns.dates).toHaveLength(4)
  })

  it('returns all factors', async () => {
    const returns = await getFactorReturnsForDateRange('2020-01-02', '2020-01-10')

    expect(returns).toHaveProperty('Mkt-RF')
    expect(returns).toHaveProperty('SMB')
    expect(returns).toHaveProperty('HML')
    expect(returns).toHaveProperty('RF')
  })

  it('handles date range outside available data', async () => {
    const returns = await getFactorReturnsForDateRange('2019-01-01', '2019-12-31')

    expect(returns).not.toBeNull()
    expect(returns['Mkt-RF']).toHaveLength(0)
  })

  it('returns null when data unavailable', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))
    clearFactorCache()

    const returns = await getFactorReturnsForDateRange('2020-01-02', '2020-01-10')

    expect(returns).toBeNull()
  })

  it('returns partial range when dates overlap', async () => {
    const returns = await getFactorReturnsForDateRange('2020-01-05', '2020-01-08')

    // Only Jan 6, 7, 8 should be included (Jan 5 is not in data)
    expect(returns['Mkt-RF']).toHaveLength(3)
  })
})

// ============================================================================
// alignFactorDataWithReturns Tests
// ============================================================================

describe('alignFactorDataWithReturns', () => {
  it('aligns factor data with strategy returns by date', async () => {
    const strategyReturns = [
      { date: '2020-01-03', return: 0.01 },
      { date: '2020-01-06', return: -0.02 },
      { date: '2020-01-07', return: 0.015 }
    ]

    const aligned = await alignFactorDataWithReturns(strategyReturns)

    expect(aligned).not.toBeNull()
    expect(aligned.strategyReturns).toHaveLength(3)
    expect(aligned.factorReturns['Mkt-RF']).toHaveLength(3)
    expect(aligned.dates).toHaveLength(3)
  })

  it('excludes dates not in factor data', async () => {
    const strategyReturns = [
      { date: '2020-01-03', return: 0.01 },
      { date: '2020-01-04', return: 0.02 }, // Weekend - not in factor data
      { date: '2020-01-05', return: 0.03 }, // Weekend - not in factor data
      { date: '2020-01-06', return: -0.02 }
    ]

    const aligned = await alignFactorDataWithReturns(strategyReturns)

    // Only Jan 3 and Jan 6 should be aligned
    expect(aligned.strategyReturns).toHaveLength(2)
    expect(aligned.dates).toEqual(['2020-01-03', '2020-01-06'])
  })

  it('returns null for empty returns', async () => {
    const aligned = await alignFactorDataWithReturns([])

    expect(aligned).toBeNull()
  })

  it('returns null for null returns', async () => {
    const aligned = await alignFactorDataWithReturns(null)

    expect(aligned).toBeNull()
  })

  it('includes all available factors', async () => {
    const strategyReturns = [
      { date: '2020-01-03', return: 0.01 }
    ]

    const aligned = await alignFactorDataWithReturns(strategyReturns)

    expect(aligned.factorReturns).toHaveProperty('Mkt-RF')
    expect(aligned.factorReturns).toHaveProperty('SMB')
    expect(aligned.factorReturns).toHaveProperty('HML')
    expect(aligned.factorReturns).toHaveProperty('RF')
  })
})

// ============================================================================
// getFactorMetadata Tests
// ============================================================================

describe('getFactorMetadata', () => {
  it('returns metadata about factor data', async () => {
    const metadata = await getFactorMetadata()

    expect(metadata).not.toBeNull()
    expect(metadata.source).toBe('Kenneth French Data Library')
    expect(metadata.factors).toContain('Mkt-RF')
    expect(metadata.dateRange).toBeDefined()
  })

  it('returns null when data unavailable', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))
    clearFactorCache()

    const metadata = await getFactorMetadata()

    expect(metadata).toBeNull()
  })
})

// ============================================================================
// clearFactorCache Tests
// ============================================================================

describe('clearFactorCache', () => {
  it('clears cached data', async () => {
    // Load data first
    await loadFactorData()
    expect(fetch).toHaveBeenCalledTimes(1)

    // Clear cache
    clearFactorCache()

    // Load again - should fetch again
    await loadFactorData()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
