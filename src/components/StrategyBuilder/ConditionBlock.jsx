import { Trash2 } from 'lucide-react'
import {
  CONDITION_TYPES,
  CONDITION_CONFIGS,
  getIndicatorsByCategory,
} from '../../services/backtest/strategyCompiler'

/**
 * ConditionBlock Component
 * Represents a single condition in the strategy builder
 */
export default function ConditionBlock({ condition, onChange, onRemove }) {
  const indicatorsByCategory = getIndicatorsByCategory()

  const updateParams = updates => {
    onChange({
      ...condition,
      params: { ...condition.params, ...updates },
    })
  }

  const renderIndicatorSelect = (paramName, label) => {
    const value = condition.params?.[paramName] || ''

    return (
      <div className="condition-param">
        <label>{label}</label>
        <select value={value} onChange={e => updateParams({ [paramName]: e.target.value })}>
          <option value="">Select...</option>
          {Object.entries(indicatorsByCategory).map(([category, indicators]) => (
            <optgroup key={category} label={categoryLabel(category)}>
              {indicators.map(ind => (
                <option key={ind.id} value={ind.id}>
                  {ind.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
    )
  }

  const renderValueInput = (paramName, label, min, max) => {
    const value = condition.params?.[paramName] ?? ''

    return (
      <div className="condition-param">
        <label>{label}</label>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          onChange={e => updateParams({ [paramName]: Number(e.target.value) })}
        />
      </div>
    )
  }

  const renderConditionInputs = () => {
    switch (condition.type) {
      case CONDITION_TYPES.PRICE_ABOVE:
      case CONDITION_TYPES.PRICE_BELOW:
        return (
          <>
            <span className="condition-label">Close Price</span>
            <span className="condition-operator">
              {condition.type === CONDITION_TYPES.PRICE_ABOVE ? '>' : '<'}
            </span>
            {renderIndicatorSelect('indicator', 'Indicator')}
          </>
        )

      case CONDITION_TYPES.INDICATOR_ABOVE:
      case CONDITION_TYPES.INDICATOR_BELOW:
        return (
          <>
            {renderIndicatorSelect('indicator1', 'First')}
            <span className="condition-operator">
              {condition.type === CONDITION_TYPES.INDICATOR_ABOVE ? '>' : '<'}
            </span>
            {renderIndicatorSelect('indicator2', 'Second')}
          </>
        )

      case CONDITION_TYPES.INDICATOR_VALUE_GT:
      case CONDITION_TYPES.INDICATOR_VALUE_LT:
        return (
          <>
            {renderIndicatorSelect('indicator', 'Indicator')}
            <span className="condition-operator">
              {condition.type === CONDITION_TYPES.INDICATOR_VALUE_GT ? '>' : '<'}
            </span>
            {renderValueInput('value', 'Value', -1000, 1000)}
          </>
        )

      case CONDITION_TYPES.INDICATOR_CROSS_ABOVE:
      case CONDITION_TYPES.INDICATOR_CROSS_BELOW:
        return (
          <>
            {renderIndicatorSelect('indicator1', 'First')}
            <span className="condition-operator cross-operator">
              {condition.type === CONDITION_TYPES.INDICATOR_CROSS_ABOVE
                ? '↗ crosses above'
                : '↘ crosses below'}
            </span>
            {renderIndicatorSelect('indicator2', 'Second')}
          </>
        )

      default:
        return <span className="text-muted">Select a condition type</span>
    }
  }

  return (
    <div className="condition-block">
      <div className="condition-type">
        <label htmlFor={`condition-${condition.id}`}>Condition</label>
        <select
          id={`condition-${condition.id}`}
          value={condition.type}
          onChange={e =>
            onChange({
              ...condition,
              type: e.target.value,
              params: getDefaultParams(e.target.value),
            })
          }
        >
          <option value="">Select condition...</option>
          {Object.entries(CONDITION_CONFIGS).map(([type, cfg]) => (
            <option key={type} value={type}>
              {cfg.label}
            </option>
          ))}
        </select>
      </div>

      <div className="condition-params">{condition.type && renderConditionInputs()}</div>

      <button className="condition-remove" onClick={onRemove} title="Remove condition">
        <Trash2 size={14} />
      </button>
    </div>
  )
}

/**
 * Get category display label
 */
function categoryLabel(category) {
  const labels = {
    price: 'Price',
    moving_average: 'Moving Averages',
    oscillator: 'Oscillators',
    momentum: 'Momentum',
    volatility: 'Volatility',
    trend: 'Trend',
    volume: 'Volume',
  }
  return labels[category] || category
}

/**
 * Get default params for a condition type
 */
function getDefaultParams(type) {
  switch (type) {
    case CONDITION_TYPES.PRICE_ABOVE:
    case CONDITION_TYPES.PRICE_BELOW:
      return { indicator: 'sma50' }
    case CONDITION_TYPES.INDICATOR_ABOVE:
    case CONDITION_TYPES.INDICATOR_BELOW:
      return { indicator1: 'sma50', indicator2: 'sma200' }
    case CONDITION_TYPES.INDICATOR_CROSS_ABOVE:
    case CONDITION_TYPES.INDICATOR_CROSS_BELOW:
      return { indicator1: 'sma50', indicator2: 'sma200' }
    case CONDITION_TYPES.INDICATOR_VALUE_GT:
      return { indicator: 'rsi14', value: 70 }
    case CONDITION_TYPES.INDICATOR_VALUE_LT:
      return { indicator: 'rsi14', value: 30 }
    default:
      return {}
  }
}
