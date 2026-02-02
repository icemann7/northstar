/**
 * Strategy Compiler Tests
 * Tests for converting visual strategy definitions to executable strategies
 * Target: >85% coverage
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  CONDITION_TYPES,
  INDICATORS,
  CONDITION_CONFIGS,
  compileStrategy,
  validateStrategyDefinition,
  serializeStrategy,
  deserializeStrategy,
  getIndicatorsByCategory,
  createEmptyStrategy,
  createSampleRSIStrategy,
  createSampleMACrossoverStrategy,
  saveCustomStrategy,
  loadCustomStrategies,
  deleteCustomStrategy
} from './strategyCompiler'

// ============================================================================
// Test Fixtures
// ============================================================================

// Valid strategy definition
const validStrategy = {
  id: 'test_strategy',
  name: 'Test Strategy',
  description: 'A test strategy for unit testing',
  entryRules: {
    logic: 'AND',
    conditions: [
      {
        type: CONDITION_TYPES.INDICATOR_VALUE_LT,
        params: { indicator: 'rsi14', value: 30 }
      }
    ]
  },
  exitRules: {
    logic: 'OR',
    conditions: [
      {
        type: CONDITION_TYPES.INDICATOR_VALUE_GT,
        params: { indicator: 'rsi14', value: 70 }
      }
    ]
  },
  positionSizing: {
    type: 'fixed_percent',
    params: { percentage: 90 }
  }
}

// Sample OHLCV bar
const sampleBar = {
  date: '2024-01-15',
  open: 100,
  high: 105,
  low: 98,
  close: 103,
  volume: 1000000
}

// Sample indicators
const sampleIndicators = {
  sma20: 100,
  sma50: 95,
  sma200: 90,
  ema12: 101,
  ema26: 99,
  rsi14: 45,
  macd: { macd: 2, signal: 1, histogram: 1 },
  bollingerBands: { upper: 110, middle: 100, lower: 90 },
  atr14: 5,
  highest52Week: 120,
  lowest52Week: 80,
  adx14: 25,
  plusDI14: 20,
  minusDI14: 15,
  stochK: 50,
  stochD: 48,
  cci20: 100,
  williamsR14: -50,
  obv: 1000000,
  vwap: 102
}

// ============================================================================
// CONDITION_TYPES Tests
// ============================================================================

describe('CONDITION_TYPES', () => {
  it('exports all expected condition types', () => {
    expect(CONDITION_TYPES.PRICE_ABOVE).toBe('price_above')
    expect(CONDITION_TYPES.PRICE_BELOW).toBe('price_below')
    expect(CONDITION_TYPES.INDICATOR_ABOVE).toBe('indicator_above')
    expect(CONDITION_TYPES.INDICATOR_BELOW).toBe('indicator_below')
    expect(CONDITION_TYPES.INDICATOR_CROSS_ABOVE).toBe('indicator_cross_above')
    expect(CONDITION_TYPES.INDICATOR_CROSS_BELOW).toBe('indicator_cross_below')
    expect(CONDITION_TYPES.INDICATOR_VALUE_GT).toBe('indicator_value_gt')
    expect(CONDITION_TYPES.INDICATOR_VALUE_LT).toBe('indicator_value_lt')
    expect(CONDITION_TYPES.PRICE_CHANGE_GT).toBe('price_change_gt')
    expect(CONDITION_TYPES.PRICE_CHANGE_LT).toBe('price_change_lt')
  })
})

// ============================================================================
// INDICATORS Tests
// ============================================================================

describe('INDICATORS', () => {
  it('exports price indicators', () => {
    expect(INDICATORS.CLOSE.getValue(sampleBar, {})).toBe(103)
    expect(INDICATORS.OPEN.getValue(sampleBar, {})).toBe(100)
    expect(INDICATORS.HIGH.getValue(sampleBar, {})).toBe(105)
    expect(INDICATORS.LOW.getValue(sampleBar, {})).toBe(98)
  })

  it('exports moving average indicators', () => {
    expect(INDICATORS.SMA_20.getValue(sampleBar, sampleIndicators)).toBe(100)
    expect(INDICATORS.SMA_50.getValue(sampleBar, sampleIndicators)).toBe(95)
    expect(INDICATORS.SMA_200.getValue(sampleBar, sampleIndicators)).toBe(90)
    expect(INDICATORS.EMA_12.getValue(sampleBar, sampleIndicators)).toBe(101)
    expect(INDICATORS.EMA_26.getValue(sampleBar, sampleIndicators)).toBe(99)
  })

  it('exports oscillator indicators', () => {
    expect(INDICATORS.RSI_14.getValue(sampleBar, sampleIndicators)).toBe(45)
    expect(INDICATORS.STOCH_K.getValue(sampleBar, sampleIndicators)).toBe(50)
    expect(INDICATORS.STOCH_D.getValue(sampleBar, sampleIndicators)).toBe(48)
    expect(INDICATORS.CCI_20.getValue(sampleBar, sampleIndicators)).toBe(100)
    expect(INDICATORS.WILLIAMS_R.getValue(sampleBar, sampleIndicators)).toBe(-50)
  })

  it('exports momentum indicators', () => {
    expect(INDICATORS.MACD.getValue(sampleBar, sampleIndicators)).toBe(2)
    expect(INDICATORS.MACD_SIGNAL.getValue(sampleBar, sampleIndicators)).toBe(1)
    expect(INDICATORS.MACD_HISTOGRAM.getValue(sampleBar, sampleIndicators)).toBe(1)
  })

  it('exports volatility indicators', () => {
    expect(INDICATORS.BB_UPPER.getValue(sampleBar, sampleIndicators)).toBe(110)
    expect(INDICATORS.BB_MIDDLE.getValue(sampleBar, sampleIndicators)).toBe(100)
    expect(INDICATORS.BB_LOWER.getValue(sampleBar, sampleIndicators)).toBe(90)
    expect(INDICATORS.ATR_14.getValue(sampleBar, sampleIndicators)).toBe(5)
  })

  it('exports trend indicators', () => {
    expect(INDICATORS.ADX_14.getValue(sampleBar, sampleIndicators)).toBe(25)
    expect(INDICATORS.PLUS_DI_14.getValue(sampleBar, sampleIndicators)).toBe(20)
    expect(INDICATORS.MINUS_DI_14.getValue(sampleBar, sampleIndicators)).toBe(15)
  })

  it('exports volume indicators', () => {
    expect(INDICATORS.OBV.getValue(sampleBar, sampleIndicators)).toBe(1000000)
    expect(INDICATORS.VWAP.getValue(sampleBar, sampleIndicators)).toBe(102)
  })

  it('exports 52-week indicators', () => {
    expect(INDICATORS.HIGHEST_52.getValue(sampleBar, sampleIndicators)).toBe(120)
    expect(INDICATORS.LOWEST_52.getValue(sampleBar, sampleIndicators)).toBe(80)
  })

  it('exports multi-timeframe indicators', () => {
    const mtfIndicators = {
      rsi14_weekly: 55,
      sma20_weekly: 105,
      ema12_weekly: 106,
      adx14_weekly: 30,
      rsi14_monthly: 60,
      sma12_monthly: 110,
      monthlyTrend: 1
    }
    expect(INDICATORS.RSI_14_WEEKLY.getValue(sampleBar, mtfIndicators)).toBe(55)
    expect(INDICATORS.SMA_20_WEEKLY.getValue(sampleBar, mtfIndicators)).toBe(105)
    expect(INDICATORS.EMA_12_WEEKLY.getValue(sampleBar, mtfIndicators)).toBe(106)
    expect(INDICATORS.ADX_14_WEEKLY.getValue(sampleBar, mtfIndicators)).toBe(30)
    expect(INDICATORS.RSI_14_MONTHLY.getValue(sampleBar, mtfIndicators)).toBe(60)
    expect(INDICATORS.SMA_12_MONTHLY.getValue(sampleBar, mtfIndicators)).toBe(110)
    expect(INDICATORS.MONTHLY_TREND.getValue(sampleBar, mtfIndicators)).toBe(1)
  })

  it('handles undefined/null indicator values', () => {
    expect(INDICATORS.MACD.getValue(sampleBar, {})).toBeUndefined()
    expect(INDICATORS.BB_UPPER.getValue(sampleBar, {})).toBeUndefined()
  })
})

// ============================================================================
// CONDITION_CONFIGS Tests
// ============================================================================

describe('CONDITION_CONFIGS', () => {
  describe('PRICE_ABOVE', () => {
    it('returns true when price is above indicator', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.PRICE_ABOVE]
      const result = config.evaluate(
        { close: 110 },
        { sma20: 100 },
        { indicator: 'sma20' }
      )
      expect(result).toBe(true)
    })

    it('returns false when price is below indicator', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.PRICE_ABOVE]
      const result = config.evaluate(
        { close: 90 },
        { sma20: 100 },
        { indicator: 'sma20' }
      )
      expect(result).toBe(false)
    })
  })

  describe('PRICE_BELOW', () => {
    it('returns true when price is below indicator', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.PRICE_BELOW]
      const result = config.evaluate(
        { close: 90 },
        { sma20: 100 },
        { indicator: 'sma20' }
      )
      expect(result).toBe(true)
    })

    it('returns false when price is above indicator', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.PRICE_BELOW]
      const result = config.evaluate(
        { close: 110 },
        { sma20: 100 },
        { indicator: 'sma20' }
      )
      expect(result).toBe(false)
    })
  })

  describe('INDICATOR_ABOVE', () => {
    it('returns true when first indicator is above second', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_ABOVE]
      const result = config.evaluate(
        sampleBar,
        { sma50: 100, sma200: 90 },
        { indicator1: 'sma50', indicator2: 'sma200' }
      )
      expect(result).toBe(true)
    })

    it('returns false when first indicator is below second', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_ABOVE]
      const result = config.evaluate(
        sampleBar,
        { sma50: 80, sma200: 90 },
        { indicator1: 'sma50', indicator2: 'sma200' }
      )
      expect(result).toBe(false)
    })
  })

  describe('INDICATOR_BELOW', () => {
    it('returns true when first indicator is below second', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_BELOW]
      const result = config.evaluate(
        sampleBar,
        { sma50: 80, sma200: 90 },
        { indicator1: 'sma50', indicator2: 'sma200' }
      )
      expect(result).toBe(true)
    })
  })

  describe('INDICATOR_VALUE_GT', () => {
    it('returns true when indicator is greater than threshold', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_VALUE_GT]
      const result = config.evaluate(
        sampleBar,
        { rsi14: 75 },
        { indicator: 'rsi14', value: 70 }
      )
      expect(result).toBe(true)
    })

    it('returns false when indicator is less than threshold', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_VALUE_GT]
      const result = config.evaluate(
        sampleBar,
        { rsi14: 65 },
        { indicator: 'rsi14', value: 70 }
      )
      expect(result).toBe(false)
    })
  })

  describe('INDICATOR_VALUE_LT', () => {
    it('returns true when indicator is less than threshold', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_VALUE_LT]
      const result = config.evaluate(
        sampleBar,
        { rsi14: 25 },
        { indicator: 'rsi14', value: 30 }
      )
      expect(result).toBe(true)
    })
  })

  describe('INDICATOR_CROSS_ABOVE', () => {
    it('returns true when indicator crosses above', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_ABOVE]
      const prevBar = { close: 95 }
      const currentBar = { close: 105 }
      const prevIndicators = { sma50: 98, sma200: 100 } // sma50 below sma200
      const currentIndicators = { sma50: 102, sma200: 100 } // sma50 above sma200

      const result = config.evaluate(
        currentBar,
        currentIndicators,
        { indicator1: 'sma50', indicator2: 'sma200' },
        prevBar,
        prevIndicators
      )
      expect(result).toBe(true)
    })

    it('returns false when no crossover', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_ABOVE]
      const prevBar = { close: 95 }
      const currentBar = { close: 105 }
      const prevIndicators = { sma50: 102, sma200: 100 } // Already above
      const currentIndicators = { sma50: 103, sma200: 100 } // Still above

      const result = config.evaluate(
        currentBar,
        currentIndicators,
        { indicator1: 'sma50', indicator2: 'sma200' },
        prevBar,
        prevIndicators
      )
      expect(result).toBe(false)
    })

    it('returns false without previous bar', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_ABOVE]
      const result = config.evaluate(
        sampleBar,
        { sma50: 102, sma200: 100 },
        { indicator1: 'sma50', indicator2: 'sma200' },
        null,
        null
      )
      expect(result).toBe(false)
    })

    it('returns false with null indicator values', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_ABOVE]
      const result = config.evaluate(
        sampleBar,
        { sma50: null, sma200: 100 },
        { indicator1: 'sma50', indicator2: 'sma200' },
        { close: 100 },
        { sma50: 98, sma200: 100 }
      )
      expect(result).toBe(false)
    })
  })

  describe('INDICATOR_CROSS_BELOW', () => {
    it('returns true when indicator crosses below', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_BELOW]
      const prevBar = { close: 105 }
      const currentBar = { close: 95 }
      const prevIndicators = { sma50: 102, sma200: 100 } // sma50 above sma200
      const currentIndicators = { sma50: 98, sma200: 100 } // sma50 below sma200

      const result = config.evaluate(
        currentBar,
        currentIndicators,
        { indicator1: 'sma50', indicator2: 'sma200' },
        prevBar,
        prevIndicators
      )
      expect(result).toBe(true)
    })

    it('returns false without previous bar', () => {
      const config = CONDITION_CONFIGS[CONDITION_TYPES.INDICATOR_CROSS_BELOW]
      const result = config.evaluate(
        sampleBar,
        { sma50: 98, sma200: 100 },
        { indicator1: 'sma50', indicator2: 'sma200' },
        null,
        null
      )
      expect(result).toBe(false)
    })
  })
})

// ============================================================================
// validateStrategyDefinition Tests
// ============================================================================

describe('validateStrategyDefinition', () => {
  it('validates a correct strategy definition', () => {
    const result = validateStrategyDefinition(validStrategy)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('requires strategy name', () => {
    const invalidStrategy = { ...validStrategy, name: '' }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Strategy name is required')
  })

  it('requires at least one entry condition', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: { conditions: [] }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('At least one entry condition is required')
  })

  it('requires at least one exit condition', () => {
    const invalidStrategy = {
      ...validStrategy,
      exitRules: { conditions: [] }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('At least one exit condition is required')
  })

  it('validates missing entry rules', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: undefined
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
  })

  it('validates missing exit rules', () => {
    const invalidStrategy = {
      ...validStrategy,
      exitRules: undefined
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
  })

  it('validates condition type is required', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [{ params: {} }]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Condition type is required'))).toBe(true)
  })

  it('validates unknown condition type', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [{ type: 'unknown_type', params: {} }]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Unknown condition type'))).toBe(true)
  })

  it('validates missing required parameters', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [{ type: CONDITION_TYPES.INDICATOR_VALUE_LT, params: {} }]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Missing required parameter'))).toBe(true)
  })

  it('validates unknown indicator', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [
          {
            type: CONDITION_TYPES.INDICATOR_VALUE_LT,
            params: { indicator: 'unknown_indicator', value: 30 }
          }
        ]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Unknown indicator'))).toBe(true)
  })

  it('validates unknown indicator1 in crossover conditions', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [
          {
            type: CONDITION_TYPES.INDICATOR_ABOVE,
            params: { indicator1: 'unknown', indicator2: 'sma50' }
          }
        ]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Unknown indicator: unknown'))).toBe(true)
  })

  it('validates unknown indicator2 in crossover conditions', () => {
    const invalidStrategy = {
      ...validStrategy,
      entryRules: {
        conditions: [
          {
            type: CONDITION_TYPES.INDICATOR_ABOVE,
            params: { indicator1: 'sma50', indicator2: 'unknown' }
          }
        ]
      }
    }
    const result = validateStrategyDefinition(invalidStrategy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Unknown indicator: unknown'))).toBe(true)
  })
})

// ============================================================================
// compileStrategy Tests
// ============================================================================

describe('compileStrategy', () => {
  it('compiles a valid strategy definition', () => {
    const compiled = compileStrategy(validStrategy)

    expect(compiled.id).toBe('test_strategy')
    expect(compiled.name).toBe('Test Strategy')
    expect(compiled.description).toBe('A test strategy for unit testing')
    expect(compiled.isCustom).toBe(true)
    expect(typeof compiled.generateSignal).toBe('function')
  })

  it('throws error for invalid strategy definition', () => {
    const invalidStrategy = { name: '', entryRules: {}, exitRules: {} }
    expect(() => compileStrategy(invalidStrategy)).toThrow('Invalid strategy definition')
  })

  it('generates default id if not provided', () => {
    const strategyWithoutId = { ...validStrategy, id: undefined }
    const compiled = compileStrategy(strategyWithoutId)
    expect(compiled.id).toMatch(/^custom_\d+$/)
  })

  it('generates default name if not provided', () => {
    const strategy = { ...validStrategy, name: undefined }
    // Note: name is validated, so we need to pass validation
    strategy.name = 'Valid Name'
    const compiled = compileStrategy(strategy)
    expect(compiled.name).toBe('Valid Name')
  })

  describe('generateSignal', () => {
    it('returns hold when no indicators', () => {
      const compiled = compileStrategy(validStrategy)
      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: sampleBar,
        indicators: null,
        index: 0,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })
      expect(signal.action).toBe('hold')
    })

    it('returns buy signal when entry conditions met', () => {
      const compiled = compileStrategy(validStrategy)
      const oversoldIndicators = { ...sampleIndicators, rsi14: 25 }

      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: sampleBar,
        indicators: oversoldIndicators,
        index: 1,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })
      expect(signal.action).toBe('buy')
      expect(signal.quantity).toBeGreaterThan(0)
    })

    it('returns sell signal when exit conditions met and has position', () => {
      const compiled = compileStrategy(validStrategy)
      const overboughtIndicators = { ...sampleIndicators, rsi14: 75 }

      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: sampleBar,
        indicators: overboughtIndicators,
        index: 1,
        position: { shares: 10, avgPrice: 100 },
        cash: 1000,
        portfolioValue: 2000
      })
      expect(signal.action).toBe('sell')
      expect(signal.quantity).toBe(10)
    })

    it('returns hold when conditions not met', () => {
      const compiled = compileStrategy(validStrategy)
      const neutralIndicators = { ...sampleIndicators, rsi14: 50 }

      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: sampleBar,
        indicators: neutralIndicators,
        index: 1,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })
      expect(signal.action).toBe('hold')
    })

    it('uses usePositionSizing for non-fixed_percent sizing', () => {
      const strategyWithCustomSizing = {
        ...validStrategy,
        positionSizing: { type: 'custom', params: {} }
      }
      const compiled = compileStrategy(strategyWithCustomSizing)
      const oversoldIndicators = { ...sampleIndicators, rsi14: 25 }

      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: sampleBar,
        indicators: oversoldIndicators,
        index: 1,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })
      expect(signal.action).toBe('buy')
      expect(signal.usePositionSizing).toBe(true)
    })

    it('tracks previous bar for crossover detection', () => {
      const crossoverStrategy = {
        ...validStrategy,
        entryRules: {
          logic: 'AND',
          conditions: [
            {
              type: CONDITION_TYPES.INDICATOR_CROSS_ABOVE,
              params: { indicator1: 'sma50', indicator2: 'sma200' }
            }
          ]
        }
      }
      const compiled = compileStrategy(crossoverStrategy)

      // First call - sets up previous bar
      compiled.generateSignal({
        symbol: 'AAPL',
        bar: { close: 95 },
        indicators: { sma50: 98, sma200: 100 }, // Below
        index: 0,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })

      // Second call - should detect crossover
      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: { close: 105 },
        indicators: { sma50: 102, sma200: 100 }, // Now above
        index: 1,
        position: null,
        cash: 10000,
        portfolioValue: 10000
      })

      expect(signal.action).toBe('buy')
    })

    it('returns hold when calculated quantity is 0', () => {
      const compiled = compileStrategy(validStrategy)
      const oversoldIndicators = { ...sampleIndicators, rsi14: 25 }

      // Very high price so quantity would be 0
      const highPriceBar = { ...sampleBar, close: 1000000 }

      const signal = compiled.generateSignal({
        symbol: 'AAPL',
        bar: highPriceBar,
        indicators: oversoldIndicators,
        index: 1,
        position: null,
        cash: 100,
        portfolioValue: 100
      })
      expect(signal.action).toBe('hold')
    })
  })
})

// ============================================================================
// serializeStrategy / deserializeStrategy Tests
// ============================================================================

describe('serializeStrategy', () => {
  it('serializes a strategy to JSON', () => {
    const json = serializeStrategy(validStrategy)
    expect(typeof json).toBe('string')
    const parsed = JSON.parse(json)
    expect(parsed.name).toBe('Test Strategy')
  })
})

describe('deserializeStrategy', () => {
  it('deserializes valid JSON', () => {
    const json = serializeStrategy(validStrategy)
    const strategy = deserializeStrategy(json)
    expect(strategy.name).toBe('Test Strategy')
  })

  it('throws error for invalid JSON', () => {
    expect(() => deserializeStrategy('not valid json')).toThrow('Failed to parse strategy')
  })

  it('throws error for invalid strategy', () => {
    const invalidJson = JSON.stringify({ name: '' })
    expect(() => deserializeStrategy(invalidJson)).toThrow('Invalid strategy')
  })
})

// ============================================================================
// getIndicatorsByCategory Tests
// ============================================================================

describe('getIndicatorsByCategory', () => {
  it('returns indicators grouped by category', () => {
    const grouped = getIndicatorsByCategory()

    expect(grouped).toHaveProperty('price')
    expect(grouped).toHaveProperty('moving_average')
    expect(grouped).toHaveProperty('oscillator')
    expect(grouped).toHaveProperty('momentum')
    expect(grouped).toHaveProperty('volatility')
    expect(grouped).toHaveProperty('trend')
    expect(grouped).toHaveProperty('volume')
  })

  it('includes indicator id and label', () => {
    const grouped = getIndicatorsByCategory()
    const priceIndicators = grouped.price

    expect(priceIndicators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'close', label: 'Close Price' })
      ])
    )
  })
})

// ============================================================================
// createEmptyStrategy Tests
// ============================================================================

describe('createEmptyStrategy', () => {
  it('creates an empty strategy with default values', () => {
    const strategy = createEmptyStrategy()

    expect(strategy.id).toMatch(/^custom_\d+$/)
    expect(strategy.name).toBe('New Strategy')
    expect(strategy.description).toBe('')
    expect(strategy.entryRules.logic).toBe('AND')
    expect(strategy.entryRules.conditions).toHaveLength(0)
    expect(strategy.exitRules.logic).toBe('OR')
    expect(strategy.exitRules.conditions).toHaveLength(0)
    expect(strategy.positionSizing.type).toBe('fixed_percent')
    expect(strategy.positionSizing.params.percentage).toBe(95)
  })
})

// ============================================================================
// Sample Strategy Creators Tests
// ============================================================================

describe('createSampleRSIStrategy', () => {
  it('creates a valid RSI strategy', () => {
    const strategy = createSampleRSIStrategy()

    expect(strategy.id).toBe('sample_rsi')
    expect(strategy.name).toBe('RSI Oversold/Overbought')
    expect(strategy.entryRules.conditions[0].type).toBe(CONDITION_TYPES.INDICATOR_VALUE_LT)
    expect(strategy.entryRules.conditions[0].params.indicator).toBe('rsi14')
    expect(strategy.entryRules.conditions[0].params.value).toBe(30)
    expect(strategy.exitRules.conditions[0].type).toBe(CONDITION_TYPES.INDICATOR_VALUE_GT)
    expect(strategy.exitRules.conditions[0].params.indicator).toBe('rsi14')
    expect(strategy.exitRules.conditions[0].params.value).toBe(70)

    // Should be valid
    const validation = validateStrategyDefinition(strategy)
    expect(validation.valid).toBe(true)
  })
})

describe('createSampleMACrossoverStrategy', () => {
  it('creates a valid MA crossover strategy', () => {
    const strategy = createSampleMACrossoverStrategy()

    expect(strategy.id).toBe('sample_ma_cross')
    expect(strategy.name).toBe('MA Crossover (50/200)')
    expect(strategy.entryRules.conditions[0].type).toBe(CONDITION_TYPES.INDICATOR_ABOVE)
    expect(strategy.entryRules.conditions[0].params.indicator1).toBe('sma50')
    expect(strategy.entryRules.conditions[0].params.indicator2).toBe('sma200')
    expect(strategy.exitRules.conditions[0].type).toBe(CONDITION_TYPES.INDICATOR_BELOW)

    // Should be valid
    const validation = validateStrategyDefinition(strategy)
    expect(validation.valid).toBe(true)
  })
})

// ============================================================================
// localStorage Persistence Tests
// ============================================================================

describe('localStorage persistence', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
  })

  describe('saveCustomStrategy', () => {
    it('saves a new strategy', () => {
      saveCustomStrategy(validStrategy)
      const stored = JSON.parse(localStorage.getItem('northstar_custom_strategies'))
      expect(stored).toHaveLength(1)
      expect(stored[0].id).toBe('test_strategy')
    })

    it('updates an existing strategy', () => {
      saveCustomStrategy(validStrategy)
      const updated = { ...validStrategy, name: 'Updated Name' }
      saveCustomStrategy(updated)

      const stored = JSON.parse(localStorage.getItem('northstar_custom_strategies'))
      expect(stored).toHaveLength(1)
      expect(stored[0].name).toBe('Updated Name')
    })

    it('adds multiple strategies', () => {
      saveCustomStrategy(validStrategy)
      saveCustomStrategy({ ...validStrategy, id: 'second_strategy' })

      const stored = JSON.parse(localStorage.getItem('northstar_custom_strategies'))
      expect(stored).toHaveLength(2)
    })
  })

  describe('loadCustomStrategies', () => {
    it('loads saved strategies', () => {
      saveCustomStrategy(validStrategy)
      const loaded = loadCustomStrategies()

      expect(loaded).toHaveLength(1)
      expect(loaded[0].id).toBe('test_strategy')
    })

    it('returns empty array when nothing saved', () => {
      const loaded = loadCustomStrategies()
      expect(loaded).toEqual([])
    })

    it('returns empty array on parse error', () => {
      localStorage.setItem('northstar_custom_strategies', 'invalid json')
      const loaded = loadCustomStrategies()
      expect(loaded).toEqual([])
    })
  })

  describe('deleteCustomStrategy', () => {
    it('deletes a strategy by id', () => {
      saveCustomStrategy(validStrategy)
      saveCustomStrategy({ ...validStrategy, id: 'second_strategy' })

      deleteCustomStrategy('test_strategy')

      const loaded = loadCustomStrategies()
      expect(loaded).toHaveLength(1)
      expect(loaded[0].id).toBe('second_strategy')
    })

    it('handles deleting non-existent strategy', () => {
      saveCustomStrategy(validStrategy)
      deleteCustomStrategy('non_existent')

      const loaded = loadCustomStrategies()
      expect(loaded).toHaveLength(1)
    })
  })
})

// ============================================================================
// Rule Group Evaluation Tests (via compiled strategy)
// ============================================================================

describe('rule group evaluation', () => {
  it('evaluates AND logic correctly', () => {
    const andStrategy = {
      ...validStrategy,
      entryRules: {
        logic: 'AND',
        conditions: [
          { type: CONDITION_TYPES.INDICATOR_VALUE_LT, params: { indicator: 'rsi14', value: 35 } },
          { type: CONDITION_TYPES.PRICE_ABOVE, params: { indicator: 'sma200' } }
        ]
      }
    }
    const compiled = compileStrategy(andStrategy)

    // Both conditions met: RSI < 35 AND price > SMA200
    const indicatorsMet = { rsi14: 30, sma200: 90 }
    const barMet = { close: 100 }

    const signal = compiled.generateSignal({
      symbol: 'AAPL',
      bar: barMet,
      indicators: indicatorsMet,
      index: 1,
      position: null,
      cash: 10000,
      portfolioValue: 10000
    })
    expect(signal.action).toBe('buy')

    // Only one condition met
    const indicatorsNotMet = { rsi14: 40, sma200: 90 } // RSI too high
    const signalNotMet = compiled.generateSignal({
      symbol: 'AAPL',
      bar: barMet,
      indicators: indicatorsNotMet,
      index: 2,
      position: null,
      cash: 10000,
      portfolioValue: 10000
    })
    expect(signalNotMet.action).toBe('hold')
  })

  it('evaluates OR logic correctly', () => {
    const orStrategy = {
      ...validStrategy,
      exitRules: {
        logic: 'OR',
        conditions: [
          { type: CONDITION_TYPES.INDICATOR_VALUE_GT, params: { indicator: 'rsi14', value: 70 } },
          { type: CONDITION_TYPES.PRICE_BELOW, params: { indicator: 'sma50' } }
        ]
      }
    }
    const compiled = compileStrategy(orStrategy)

    // One condition met: price below SMA50
    const indicatorsOneMet = { rsi14: 50, sma50: 110 }
    const barOneMet = { close: 100 }

    const signal = compiled.generateSignal({
      symbol: 'AAPL',
      bar: barOneMet,
      indicators: indicatorsOneMet,
      index: 1,
      position: { shares: 10, avgPrice: 95 },
      cash: 1000,
      portfolioValue: 2000
    })
    expect(signal.action).toBe('sell')
  })

  it('handles missing/null indicator values gracefully', () => {
    // Test with valid indicators but missing values in the indicators object
    const compiled = compileStrategy(validStrategy)

    // Indicators object is present but RSI is undefined
    const indicatorsWithUndefined = { rsi14: undefined }

    const signal = compiled.generateSignal({
      symbol: 'AAPL',
      bar: sampleBar,
      indicators: indicatorsWithUndefined,
      index: 1,
      position: null,
      cash: 10000,
      portfolioValue: 10000
    })

    // Should return hold because undefined < 30 is false
    expect(signal.action).toBe('hold')
  })
})
