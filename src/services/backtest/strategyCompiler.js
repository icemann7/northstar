/**
 * Strategy Compiler Module
 * Converts visual strategy definitions to executable strategy objects
 */

/**
 * Available condition types for strategy rules
 */
export const CONDITION_TYPES = {
  PRICE_ABOVE: 'price_above',
  PRICE_BELOW: 'price_below',
  INDICATOR_ABOVE: 'indicator_above',
  INDICATOR_BELOW: 'indicator_below',
  INDICATOR_CROSS_ABOVE: 'indicator_cross_above',
  INDICATOR_CROSS_BELOW: 'indicator_cross_below',
  INDICATOR_VALUE_GT: 'indicator_value_gt',
  INDICATOR_VALUE_LT: 'indicator_value_lt',
  PRICE_CHANGE_GT: 'price_change_gt',
  PRICE_CHANGE_LT: 'price_change_lt',
}

/**
 * Available indicators for conditions
 */
export const INDICATORS = {
  CLOSE: {
    id: 'close',
    label: 'Close Price',
    category: 'price',
    getValue: (bar, _indicators) => bar.close,
  },
  OPEN: {
    id: 'open',
    label: 'Open Price',
    category: 'price',
    getValue: (bar, _indicators) => bar.open,
  },
  HIGH: {
    id: 'high',
    label: 'High Price',
    category: 'price',
    getValue: (bar, _indicators) => bar.high,
  },
  LOW: {
    id: 'low',
    label: 'Low Price',
    category: 'price',
    getValue: (bar, _indicators) => bar.low,
  },
  SMA_20: {
    id: 'sma20',
    label: 'SMA(20)',
    category: 'moving_average',
    getValue: (bar, indicators) => indicators.sma20,
  },
  SMA_50: {
    id: 'sma50',
    label: 'SMA(50)',
    category: 'moving_average',
    getValue: (bar, indicators) => indicators.sma50,
  },
  SMA_200: {
    id: 'sma200',
    label: 'SMA(200)',
    category: 'moving_average',
    getValue: (bar, indicators) => indicators.sma200,
  },
  EMA_12: {
    id: 'ema12',
    label: 'EMA(12)',
    category: 'moving_average',
    getValue: (bar, indicators) => indicators.ema12,
  },
  EMA_26: {
    id: 'ema26',
    label: 'EMA(26)',
    category: 'moving_average',
    getValue: (bar, indicators) => indicators.ema26,
  },
  RSI_14: {
    id: 'rsi14',
    label: 'RSI(14)',
    category: 'oscillator',
    getValue: (bar, indicators) => indicators.rsi14,
  },
  MACD: {
    id: 'macd',
    label: 'MACD Line',
    category: 'momentum',
    getValue: (bar, indicators) => indicators.macd?.macd,
  },
  MACD_SIGNAL: {
    id: 'macdSignal',
    label: 'MACD Signal',
    category: 'momentum',
    getValue: (bar, indicators) => indicators.macd?.signal,
  },
  MACD_HISTOGRAM: {
    id: 'macdHistogram',
    label: 'MACD Histogram',
    category: 'momentum',
    getValue: (bar, indicators) => indicators.macd?.histogram,
  },
  BB_UPPER: {
    id: 'bbUpper',
    label: 'Bollinger Upper',
    category: 'volatility',
    getValue: (bar, indicators) => indicators.bollingerBands?.upper,
  },
  BB_MIDDLE: {
    id: 'bbMiddle',
    label: 'Bollinger Middle',
    category: 'volatility',
    getValue: (bar, indicators) => indicators.bollingerBands?.middle,
  },
  BB_LOWER: {
    id: 'bbLower',
    label: 'Bollinger Lower',
    category: 'volatility',
    getValue: (bar, indicators) => indicators.bollingerBands?.lower,
  },
  ATR_14: {
    id: 'atr14',
    label: 'ATR(14)',
    category: 'volatility',
    getValue: (bar, indicators) => indicators.atr14,
  },
  HIGHEST_52: {
    id: 'highest52Week',
    label: '52-Week High',
    category: 'price',
    getValue: (bar, indicators) => indicators.highest52Week,
  },
  LOWEST_52: {
    id: 'lowest52Week',
    label: '52-Week Low',
    category: 'price',
    getValue: (bar, indicators) => indicators.lowest52Week,
  },
  // Trend Indicators
  ADX_14: {
    id: 'adx14',
    label: 'ADX(14)',
    category: 'trend',
    getValue: (bar, indicators) => indicators.adx14,
  },
  PLUS_DI_14: {
    id: 'plusDI14',
    label: '+DI(14)',
    category: 'trend',
    getValue: (bar, indicators) => indicators.plusDI14,
  },
  MINUS_DI_14: {
    id: 'minusDI14',
    label: '-DI(14)',
    category: 'trend',
    getValue: (bar, indicators) => indicators.minusDI14,
  },
  // Oscillators
  STOCH_K: {
    id: 'stochK',
    label: 'Stochastic %K',
    category: 'oscillator',
    getValue: (bar, indicators) => indicators.stochK,
  },
  STOCH_D: {
    id: 'stochD',
    label: 'Stochastic %D',
    category: 'oscillator',
    getValue: (bar, indicators) => indicators.stochD,
  },
  CCI_20: {
    id: 'cci20',
    label: 'CCI(20)',
    category: 'oscillator',
    getValue: (bar, indicators) => indicators.cci20,
  },
  WILLIAMS_R: {
    id: 'williamsR14',
    label: 'Williams %R(14)',
    category: 'oscillator',
    getValue: (bar, indicators) => indicators.williamsR14,
  },
  // Volume Indicators
  OBV: {
    id: 'obv',
    label: 'On Balance Volume',
    category: 'volume',
    getValue: (bar, indicators) => indicators.obv,
  },
  VWAP: {
    id: 'vwap',
    label: 'VWAP',
    category: 'volume',
    getValue: (bar, indicators) => indicators.vwap,
  },
  // Multi-Timeframe Indicators (Weekly)
  RSI_14_WEEKLY: {
    id: 'rsi14_weekly',
    label: 'RSI(14) Weekly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.rsi14_weekly,
  },
  SMA_20_WEEKLY: {
    id: 'sma20_weekly',
    label: 'SMA(20) Weekly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.sma20_weekly,
  },
  EMA_12_WEEKLY: {
    id: 'ema12_weekly',
    label: 'EMA(12) Weekly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.ema12_weekly,
  },
  ADX_14_WEEKLY: {
    id: 'adx14_weekly',
    label: 'ADX(14) Weekly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.adx14_weekly,
  },
  // Multi-Timeframe Indicators (Monthly)
  RSI_14_MONTHLY: {
    id: 'rsi14_monthly',
    label: 'RSI(14) Monthly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.rsi14_monthly,
  },
  SMA_12_MONTHLY: {
    id: 'sma12_monthly',
    label: 'SMA(12) Monthly',
    category: 'multi_timeframe',
    getValue: (bar, indicators) => indicators.sma12_monthly,
  },
  MONTHLY_TREND: {
    id: 'monthlyTrend',
    label: 'Monthly Trend',
    category: 'multi_timeframe',
    description: '1 = above monthly SMA, -1 = below',
    getValue: (bar, indicators) => indicators.monthlyTrend,
  },
}

/**
 * Condition type configurations
 */
export const CONDITION_CONFIGS = {
  [CONDITION_TYPES.PRICE_ABOVE]: {
    label: 'Price Above',
    description: 'Close price is above indicator',
    params: ['indicator'],
    evaluate: (bar, indicators, params) => {
      const indicatorValue = getIndicatorValue(params.indicator, bar, indicators)
      return bar.close > indicatorValue
    },
  },
  [CONDITION_TYPES.PRICE_BELOW]: {
    label: 'Price Below',
    description: 'Close price is below indicator',
    params: ['indicator'],
    evaluate: (bar, indicators, params) => {
      const indicatorValue = getIndicatorValue(params.indicator, bar, indicators)
      return bar.close < indicatorValue
    },
  },
  [CONDITION_TYPES.INDICATOR_ABOVE]: {
    label: 'Indicator Above',
    description: 'First indicator is above second indicator',
    params: ['indicator1', 'indicator2'],
    evaluate: (bar, indicators, params) => {
      const value1 = getIndicatorValue(params.indicator1, bar, indicators)
      const value2 = getIndicatorValue(params.indicator2, bar, indicators)
      return value1 > value2
    },
  },
  [CONDITION_TYPES.INDICATOR_BELOW]: {
    label: 'Indicator Below',
    description: 'First indicator is below second indicator',
    params: ['indicator1', 'indicator2'],
    evaluate: (bar, indicators, params) => {
      const value1 = getIndicatorValue(params.indicator1, bar, indicators)
      const value2 = getIndicatorValue(params.indicator2, bar, indicators)
      return value1 < value2
    },
  },
  [CONDITION_TYPES.INDICATOR_VALUE_GT]: {
    label: 'Indicator Greater Than',
    description: 'Indicator value is greater than threshold',
    params: ['indicator', 'value'],
    evaluate: (bar, indicators, params) => {
      const indicatorValue = getIndicatorValue(params.indicator, bar, indicators)
      return indicatorValue > params.value
    },
  },
  [CONDITION_TYPES.INDICATOR_VALUE_LT]: {
    label: 'Indicator Less Than',
    description: 'Indicator value is less than threshold',
    params: ['indicator', 'value'],
    evaluate: (bar, indicators, params) => {
      const indicatorValue = getIndicatorValue(params.indicator, bar, indicators)
      return indicatorValue < params.value
    },
  },
  [CONDITION_TYPES.INDICATOR_CROSS_ABOVE]: {
    label: 'Crosses Above',
    description: 'First indicator crosses above second indicator',
    params: ['indicator1', 'indicator2'],
    requiresPrevious: true,
    evaluate: (bar, indicators, params, prevBar, prevIndicators) => {
      if (!prevBar || !prevIndicators) return false
      const curr1 = getIndicatorValue(params.indicator1, bar, indicators)
      const curr2 = getIndicatorValue(params.indicator2, bar, indicators)
      const prev1 = getIndicatorValue(params.indicator1, prevBar, prevIndicators)
      const prev2 = getIndicatorValue(params.indicator2, prevBar, prevIndicators)
      if (curr1 === null || curr2 === null || prev1 === null || prev2 === null) return false
      // Cross above: was at or below, now above
      return prev1 <= prev2 && curr1 > curr2
    },
  },
  [CONDITION_TYPES.INDICATOR_CROSS_BELOW]: {
    label: 'Crosses Below',
    description: 'First indicator crosses below second indicator',
    params: ['indicator1', 'indicator2'],
    requiresPrevious: true,
    evaluate: (bar, indicators, params, prevBar, prevIndicators) => {
      if (!prevBar || !prevIndicators) return false
      const curr1 = getIndicatorValue(params.indicator1, bar, indicators)
      const curr2 = getIndicatorValue(params.indicator2, bar, indicators)
      const prev1 = getIndicatorValue(params.indicator1, prevBar, prevIndicators)
      const prev2 = getIndicatorValue(params.indicator2, prevBar, prevIndicators)
      if (curr1 === null || curr2 === null || prev1 === null || prev2 === null) return false
      // Cross below: was at or above, now below
      return prev1 >= prev2 && curr1 < curr2
    },
  },
}

/**
 * Get indicator value from bar and indicators
 *
 * @param {string} indicatorId - Indicator identifier
 * @param {Object} bar - OHLCV bar
 * @param {Object} indicators - Calculated indicators
 * @returns {number|null} Indicator value
 */
function getIndicatorValue(indicatorId, bar, indicators) {
  const indicator = Object.values(INDICATORS).find(i => i.id === indicatorId)
  if (!indicator) return null
  return indicator.getValue(bar, indicators)
}

/**
 * Evaluate a single condition
 *
 * @param {Object} condition - Condition definition
 * @param {Object} bar - Current OHLCV bar
 * @param {Object} indicators - Calculated indicators
 * @param {Object} prevBar - Previous bar (for crossover detection)
 * @param {Object} prevIndicators - Previous indicators
 * @returns {boolean} Condition result
 */
function evaluateCondition(condition, bar, indicators, prevBar = null, prevIndicators = null) {
  const config = CONDITION_CONFIGS[condition.type]
  if (!config) return false

  try {
    // Pass previous bar/indicators if condition requires them (e.g., crossover conditions)
    if (config.requiresPrevious) {
      return config.evaluate(bar, indicators, condition.params, prevBar, prevIndicators)
    }
    return config.evaluate(bar, indicators, condition.params)
  } catch (error) {
    console.warn('Condition evaluation error:', error)
    return false
  }
}

/**
 * Evaluate a rule group (conditions with AND/OR logic)
 *
 * @param {Object} ruleGroup - Rule group with conditions and logic
 * @param {Object} bar - Current bar
 * @param {Object} indicators - Indicators
 * @param {Object} prevBar - Previous bar (for crossover conditions)
 * @param {Object} prevIndicators - Previous indicators
 * @returns {boolean} Rule group result
 */
function evaluateRuleGroup(ruleGroup, bar, indicators, prevBar = null, prevIndicators = null) {
  const { conditions, logic = 'AND' } = ruleGroup

  if (!conditions || conditions.length === 0) return false

  if (logic === 'AND') {
    return conditions.every(cond =>
      evaluateCondition(cond, bar, indicators, prevBar, prevIndicators)
    )
  } else {
    return conditions.some(cond =>
      evaluateCondition(cond, bar, indicators, prevBar, prevIndicators)
    )
  }
}

/**
 * Strategy definition schema
 *
 * @typedef {Object} StrategyDefinition
 * @property {string} id - Unique strategy ID
 * @property {string} name - Display name
 * @property {string} description - Strategy description
 * @property {Object} entryRules - Entry condition rules
 * @property {Object} exitRules - Exit condition rules
 * @property {Object} positionSizing - Position sizing configuration
 */

/**
 * Compile a visual strategy definition into an executable strategy object
 *
 * @param {StrategyDefinition} definition - Visual strategy definition
 * @returns {Object} Executable strategy object compatible with backtest engine
 */
export function compileStrategy(definition) {
  const {
    id,
    name,
    description,
    entryRules,
    exitRules,
    positionSizing = { type: 'fixed_percent', params: { percentage: 95 } },
  } = definition

  // Validate definition
  const validation = validateStrategyDefinition(definition)
  if (!validation.valid) {
    throw new Error(`Invalid strategy definition: ${validation.errors.join(', ')}`)
  }

  return {
    id: id || `custom_${Date.now()}`,
    name: name || 'Custom Strategy',
    description: description || 'User-defined custom strategy',
    isCustom: true,

    // Track previous bar/indicators for crossover detection
    _prevBar: null,
    _prevIndicators: null,

    generateSignal({
      symbol: _symbol,
      bar,
      indicators,
      index: _index,
      position,
      cash: _cash,
      portfolioValue,
    }) {
      // Check if indicators are available
      if (!indicators) {
        return { action: 'hold' }
      }

      const hasPosition = position && position.shares > 0
      const prevBar = this._prevBar
      const prevIndicators = this._prevIndicators

      // Update tracking for next iteration
      this._prevBar = bar
      this._prevIndicators = indicators

      // Check exit conditions first (if we have a position)
      if (hasPosition) {
        const shouldExit = evaluateRuleGroup(exitRules, bar, indicators, prevBar, prevIndicators)
        if (shouldExit) {
          return { action: 'sell', quantity: position.shares }
        }
      }

      // Check entry conditions (if we don't have a position)
      if (!hasPosition) {
        const shouldEnter = evaluateRuleGroup(entryRules, bar, indicators, prevBar, prevIndicators)
        if (shouldEnter) {
          // Calculate position size
          const { type, params } = positionSizing
          let quantity

          if (type === 'fixed_percent') {
            const allocation = portfolioValue * ((params.percentage || 95) / 100)
            quantity = Math.floor(allocation / bar.close)
          } else {
            // Use position sizing from engine
            return { action: 'buy', usePositionSizing: true }
          }

          if (quantity > 0) {
            return { action: 'buy', quantity }
          }
        }
      }

      return { action: 'hold' }
    },
  }
}

/**
 * Validate a strategy definition
 *
 * @param {StrategyDefinition} definition - Strategy definition to validate
 * @returns {Object} Validation result { valid: boolean, errors: string[] }
 */
export function validateStrategyDefinition(definition) {
  const errors = []

  if (!definition.name || definition.name.trim() === '') {
    errors.push('Strategy name is required')
  }

  if (
    !definition.entryRules ||
    !definition.entryRules.conditions ||
    definition.entryRules.conditions.length === 0
  ) {
    errors.push('At least one entry condition is required')
  }

  if (
    !definition.exitRules ||
    !definition.exitRules.conditions ||
    definition.exitRules.conditions.length === 0
  ) {
    errors.push('At least one exit condition is required')
  }

  // Validate individual conditions
  if (definition.entryRules?.conditions) {
    definition.entryRules.conditions.forEach((cond, i) => {
      const condErrors = validateCondition(cond)
      condErrors.forEach(e => errors.push(`Entry condition ${i + 1}: ${e}`))
    })
  }

  if (definition.exitRules?.conditions) {
    definition.exitRules.conditions.forEach((cond, i) => {
      const condErrors = validateCondition(cond)
      condErrors.forEach(e => errors.push(`Exit condition ${i + 1}: ${e}`))
    })
  }

  return { valid: errors.length === 0, errors }
}

/**
 * Validate a single condition
 *
 * @param {Object} condition - Condition to validate
 * @returns {string[]} Array of error messages
 */
function validateCondition(condition) {
  const errors = []

  if (!condition.type) {
    errors.push('Condition type is required')
    return errors
  }

  const config = CONDITION_CONFIGS[condition.type]
  if (!config) {
    errors.push(`Unknown condition type: ${condition.type}`)
    return errors
  }

  // Check required params
  for (const param of config.params) {
    if (condition.params?.[param] === undefined || condition.params?.[param] === null) {
      errors.push(`Missing required parameter: ${param}`)
    }
  }

  // Validate indicator references
  if (condition.params?.indicator) {
    const ind = Object.values(INDICATORS).find(i => i.id === condition.params.indicator)
    if (!ind) {
      errors.push(`Unknown indicator: ${condition.params.indicator}`)
    }
  }

  if (condition.params?.indicator1) {
    const ind = Object.values(INDICATORS).find(i => i.id === condition.params.indicator1)
    if (!ind) {
      errors.push(`Unknown indicator: ${condition.params.indicator1}`)
    }
  }

  if (condition.params?.indicator2) {
    const ind = Object.values(INDICATORS).find(i => i.id === condition.params.indicator2)
    if (!ind) {
      errors.push(`Unknown indicator: ${condition.params.indicator2}`)
    }
  }

  return errors
}

/**
 * Serialize a strategy definition to JSON
 *
 * @param {StrategyDefinition} definition - Strategy definition
 * @returns {string} JSON string
 */
export function serializeStrategy(definition) {
  return JSON.stringify(definition, null, 2)
}

/**
 * Deserialize a strategy definition from JSON
 *
 * @param {string} json - JSON string
 * @returns {StrategyDefinition} Strategy definition
 */
export function deserializeStrategy(json) {
  try {
    const definition = JSON.parse(json)
    const validation = validateStrategyDefinition(definition)
    if (!validation.valid) {
      throw new Error(`Invalid strategy: ${validation.errors.join(', ')}`)
    }
    return definition
  } catch (error) {
    throw new Error(`Failed to parse strategy: ${error.message}`)
  }
}

/**
 * Get grouped indicators by category
 *
 * @returns {Object} Indicators grouped by category
 */
export function getIndicatorsByCategory() {
  const grouped = {}
  for (const indicator of Object.values(INDICATORS)) {
    if (!grouped[indicator.category]) {
      grouped[indicator.category] = []
    }
    grouped[indicator.category].push({
      id: indicator.id,
      label: indicator.label,
    })
  }
  return grouped
}

/**
 * Create a default empty strategy definition
 *
 * @returns {StrategyDefinition} Empty strategy definition
 */
export function createEmptyStrategy() {
  return {
    id: `custom_${Date.now()}`,
    name: 'New Strategy',
    description: '',
    entryRules: {
      logic: 'AND',
      conditions: [],
    },
    exitRules: {
      logic: 'OR',
      conditions: [],
    },
    positionSizing: {
      type: 'fixed_percent',
      params: { percentage: 95 },
    },
  }
}

/**
 * Create a sample RSI strategy for demonstration
 *
 * @returns {StrategyDefinition} Sample RSI strategy
 */
export function createSampleRSIStrategy() {
  return {
    id: 'sample_rsi',
    name: 'RSI Oversold/Overbought',
    description: 'Buy when RSI < 30, Sell when RSI > 70',
    entryRules: {
      logic: 'AND',
      conditions: [
        {
          type: CONDITION_TYPES.INDICATOR_VALUE_LT,
          params: { indicator: 'rsi14', value: 30 },
        },
      ],
    },
    exitRules: {
      logic: 'OR',
      conditions: [
        {
          type: CONDITION_TYPES.INDICATOR_VALUE_GT,
          params: { indicator: 'rsi14', value: 70 },
        },
      ],
    },
    positionSizing: {
      type: 'fixed_percent',
      params: { percentage: 95 },
    },
  }
}

/**
 * Create a sample MA crossover strategy
 *
 * @returns {StrategyDefinition} Sample MA crossover strategy
 */
export function createSampleMACrossoverStrategy() {
  return {
    id: 'sample_ma_cross',
    name: 'MA Crossover (50/200)',
    description: 'Buy when SMA50 > SMA200, Sell when SMA50 < SMA200',
    entryRules: {
      logic: 'AND',
      conditions: [
        {
          type: CONDITION_TYPES.INDICATOR_ABOVE,
          params: { indicator1: 'sma50', indicator2: 'sma200' },
        },
      ],
    },
    exitRules: {
      logic: 'OR',
      conditions: [
        {
          type: CONDITION_TYPES.INDICATOR_BELOW,
          params: { indicator1: 'sma50', indicator2: 'sma200' },
        },
      ],
    },
    positionSizing: {
      type: 'fixed_percent',
      params: { percentage: 95 },
    },
  }
}

/**
 * Save custom strategy to localStorage
 *
 * @param {StrategyDefinition} strategy - Strategy to save
 */
export function saveCustomStrategy(strategy) {
  const strategies = loadCustomStrategies()
  const existingIndex = strategies.findIndex(s => s.id === strategy.id)

  if (existingIndex >= 0) {
    strategies[existingIndex] = strategy
  } else {
    strategies.push(strategy)
  }

  localStorage.setItem('northstar_custom_strategies', JSON.stringify(strategies))
}

/**
 * Load custom strategies from localStorage
 *
 * @returns {StrategyDefinition[]} Array of custom strategies
 */
export function loadCustomStrategies() {
  try {
    const stored = localStorage.getItem('northstar_custom_strategies')
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

/**
 * Delete a custom strategy
 *
 * @param {string} strategyId - Strategy ID to delete
 */
export function deleteCustomStrategy(strategyId) {
  const strategies = loadCustomStrategies()
  const filtered = strategies.filter(s => s.id !== strategyId)
  localStorage.setItem('northstar_custom_strategies', JSON.stringify(filtered))
}
