# Backtest.jsx Migration Guide

## Overview

This guide explains how to migrate the Backtest.jsx component from 71+ individual `useState` calls to the centralized `useReducer` pattern using `BacktestContext`.

## Before Migration

The original Backtest.jsx had:
- **71 `useState` calls** (config, results, UI state, features)
- **2943 lines** of code
- Difficult to maintain state relationships
- Hard to debug state changes

## After Migration

The new pattern provides:
- **Single `useReducer`** with organized state slices
- **Type-safe actions** with action creators
- **Testable reducer** (86 tests covering all actions)
- **Context-based** state sharing for child components

## Migration Steps

### Step 1: Wrap with BacktestProvider

In your router or parent component:

```jsx
import { BacktestProvider } from './Backtest'
import BacktestPage from './Backtest/BacktestPage'

function App() {
  return (
    <BacktestProvider>
      <BacktestPage />
    </BacktestProvider>
  )
}
```

### Step 2: Replace useState with useBacktest

**Before:**
```jsx
function Backtest() {
  const [assetClass, setAssetClass] = useState('stocks')
  const [selectedSymbols, setSelectedSymbols] = useState(['AAPL', 'MSFT'])
  const [strategy, setStrategy] = useState('rsi_momentum')
  const [capital, setCapital] = useState('10000')
  const [isRunning, setIsRunning] = useState(false)
  const [results, setResults] = useState(null)
  // ... 65 more useState calls
}
```

**After:**
```jsx
import { useBacktest } from './index'

function Backtest() {
  const {
    // Config (destructured from state.config)
    assetClass,
    selectedSymbols,
    strategy,
    capital,

    // Results (destructured from state.results)
    results,
    rawResults,

    // UI state
    isRunning,

    // Action dispatchers
    setAssetClass,
    toggleSymbol,
    setStrategy,
    setCapital,
    setIsRunning,
    setResults,

    // Direct dispatch for less common actions
    dispatch,
    actions,
  } = useBacktest()
}
```

### Step 3: Replace setState calls with dispatch

**Before:**
```jsx
const handleRunBacktest = async () => {
  setIsRunning(true)
  setError(null)
  setResults(null)
  setRawResults(null)
  setValidationResults(null)
  setBenchmarkResults(null)
  // ... many more setState calls
}
```

**After:**
```jsx
const handleRunBacktest = async () => {
  dispatch(actions.setIsRunning(true))
  dispatch(actions.setError(null))
  dispatch(actions.clearAllResults())  // Single action clears all results!
}
```

### Step 4: Use bulk actions for related state updates

**Before:**
```jsx
const handleReset = () => {
  setResults(null)
  setRawResults(null)
  setError(null)
  setValidationResults(null)
  setBenchmarkResults(null)
  setMonteCarloResults(null)
  setSelectedSymbols(['AAPL', 'MSFT'])
  setStrategy('rsi_momentum')
  setStartDate('2023-01-01')
  // ... etc
}
```

**After:**
```jsx
const handleReset = () => {
  dispatch(actions.resetConfig())  // One action does it all!
}
```

## State Structure Reference

```javascript
{
  config: {
    assetClass, selectedSymbols, strategy,
    startDate, endDate, capital, commission
  },
  positionSizing: {
    method, percent, riskPerTrade
  },
  transactionCosts: {
    slippagePercent, slippageModel, model,
    bidAskSpread, marketImpactCoeff, enablePartialFills
  },
  riskManagement: {
    enableStopLoss, stopLossPercent, stopLossType,
    enableTakeProfit, takeProfitPercent,
    enableTrailingStop, trailingStopPercent,
    enableShortSelling
  },
  orderSettings: {
    orderType, limitOffsetPercent, stopTriggerPercent,
    maxOpenPositions, enableMaxPositions
  },
  rebalancing: {
    enabled, frequency, threshold
  },
  features: {
    enableWalkForward, inSampleRatio,
    enableBenchmark, benchmark,
    enableMonteCarlo, monteCarloSimulations,
    enableOptimization, optimizationObjective, paramRanges,
    enableComparison, comparisonStrategies
  },
  filters: {
    sectorFilter
  },
  results: {
    main, raw, validation, benchmark, monteCarlo,
    optimization, comparison, extendedMetrics,
    regimeAnalysis, dataQuality, portfolioAnalysis, rollingMetrics
  },
  ui: {
    isRunning, isRunningMonteCarlo, isRunningOptimization,
    progress, error, resultsTab, showAdvanced,
    showStrategyBuilder, showExportMenu, showCandlestickChart,
    selectedPriceChartSymbol, selectedRollingMetric
  },
  strategies: {
    custom, currentDefinition
  }
}
```

## Benefits

1. **Centralized State**: All backtest state in one place
2. **Predictable Updates**: Reducer ensures consistent state transitions
3. **Easier Debugging**: Log actions to track state changes
4. **Better Testing**: Reducer is pure function, easy to test
5. **Performance**: Can use React.memo with stable dispatch
6. **Type Safety**: Action types prevent typos

## Files Created

- `backtestReducer.js` - Reducer, actions, initial state
- `BacktestContext.jsx` - React context provider and hooks
- `index.js` - Clean exports
- `backtestReducer.test.js` - 86 tests for all actions
- `MIGRATION_GUIDE.md` - This guide
