# Backtest Pipeline Architecture

## Overview

The backtesting system simulates trading strategies against historical market data to evaluate performance before risking real capital.

## Pipeline Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        BACKTEST PIPELINE                                │
└─────────────────────────────────────────────────────────────────────────┘

1. CONFIGURATION                    2. DATA FETCHING
┌─────────────────┐                ┌─────────────────┐
│ - Symbols       │                │ - Alpha Vantage │
│ - Date Range    │ ────────────▶  │ - Yahoo Finance │
│ - Strategy      │                │ - Polygon.io    │
│ - Position Size │                │ - Cache Layer   │
│ - Risk Params   │                └────────┬────────┘
└─────────────────┘                         │
                                            ▼
3. DATA QUALITY                    4. STRATEGY EXECUTION
┌─────────────────┐                ┌─────────────────┐
│ - Gap Detection │                │ - Signal Gen    │
│ - Outlier Check │ ◀──────────── │ - Order Routing │
│ - Volume Valid  │                │ - Fill Sim      │
│ - Quality Score │                │ - Position Mgmt │
└────────┬────────┘                └────────┬────────┘
         │                                  │
         ▼                                  ▼
5. ADVANCED ANALYSIS               6. RESULTS
┌─────────────────┐                ┌─────────────────┐
│ - Walk-Forward  │                │ - Metrics       │
│ - Monte Carlo   │ ────────────▶  │ - Equity Curve  │
│ - Optimization  │                │ - Trade Log     │
│ - Regime Detect │                │ - Reports       │
└─────────────────┘                └─────────────────┘
```

## Components

### 1. Configuration (`src/pages/Backtest/`)

The Backtest page collects configuration through a state reducer:

```javascript
// State structure
{
  config: {
    assetClass: 'stocks',
    selectedSymbols: ['AAPL', 'MSFT'],
    strategy: 'rsi_momentum',
    startDate: '2023-01-01',
    endDate: '2024-01-01',
    capital: '10000'
  },
  positionSizing: { method, percent, riskPerTrade },
  riskManagement: { enableStopLoss, stopLossPercent, ... },
  features: { enableWalkForward, enableMonteCarlo, ... }
}
```

### 2. Backtest Engine (`src/services/backtest/engine.js`)

The main engine orchestrates the simulation:

```javascript
export async function runBacktest(config) {
  // 1. Fetch historical data
  const priceData = await fetchHistoricalData(config.symbols, config.startDate, config.endDate)

  // 2. Initialize portfolio
  const portfolio = {
    cash: config.initialCapital,
    positions: new Map(),
    equity: config.initialCapital
  }

  // 3. Run simulation
  for (const bar of priceData) {
    // Generate signal
    const signal = strategy.evaluate(bar, portfolio)

    // Execute trade
    if (signal.action !== 'hold') {
      executeTrade(portfolio, signal, bar, config)
    }

    // Update equity curve
    equityCurve.push(calculateEquity(portfolio, bar))
  }

  // 4. Calculate metrics
  return {
    metrics: calculateMetrics(trades, equityCurve),
    trades,
    equityCurve
  }
}
```

### 3. Strategies (`src/services/backtest/strategies/`)

Each strategy implements a common interface:

```javascript
// Strategy interface
{
  id: 'rsi_momentum',
  name: 'RSI Momentum',
  evaluate(bar, portfolio, context) {
    // Returns: { action: 'buy'|'sell'|'hold', size: number }
  },
  getIndicators(priceData) {
    // Returns pre-calculated indicators
  }
}
```

**Built-in Strategies:**
- RSI Momentum (buy oversold, sell overbought)
- MA Crossover (50/200 day moving averages)
- Breakout (52-week high breakouts)
- Mean Reversion (buy dips, sell rallies)
- Trend Following (follow trend with stops)

### 4. Position Sizing (`src/services/backtest/positionSizing.js`)

```javascript
export const POSITION_SIZING_METHODS = {
  FIXED_PERCENT: 'fixed_percent',      // % of portfolio
  KELLY_CRITERION: 'kelly',            // Optimal fraction
  FIXED_FRACTIONAL: 'fixed_fractional', // % risk per trade
  VOLATILITY_BASED: 'volatility',      // ATR-based sizing
  EQUAL_WEIGHT: 'equal_weight'         // Equal allocation
}

export function calculatePositionSize(method, params, context) {
  // Returns number of shares to trade
}
```

### 5. Risk Management

```javascript
// Trade execution with risk management
{
  riskManagement: {
    stopLoss: {
      type: 'percent',  // or 'atr'
      value: 0.05       // 5% stop loss
    },
    takeProfit: 0.10,   // 10% take profit
    trailingStop: 0.05  // 5% trailing stop
  }
}
```

### 6. Transaction Costs

```javascript
{
  transactionCosts: {
    commission: 0.001,        // 0.1% commission
    bidAskSpreadBps: 10,      // 10 basis points spread
    marketImpactCoeff: 0.1,   // Market impact coefficient
    enablePartialFills: false
  }
}
```

## Advanced Features

### Walk-Forward Validation (`src/services/backtest/validation.js`)

Prevents overfitting by testing on out-of-sample data:

```
Total Period: |------- In-Sample -------|----- Out-of-Sample -----|
                    (Optimize)                  (Validate)

Walk-Forward Windows:
Window 1: |--Train--|-Test-|
Window 2:      |--Train--|-Test-|
Window 3:           |--Train--|-Test-|
                              ...
```

```javascript
const results = await runWalkForwardValidation(config, {
  inSampleRatio: 0.7,  // 70% train, 30% test
  windows: 5           // 5 rolling windows
})
```

### Monte Carlo Simulation (`src/services/backtest/monteCarlo.js`)

Assesses strategy robustness through randomization:

```javascript
const mcResults = await runMonteCarloSimulation(backtestResults, {
  simulations: 1000,
  methods: ['shuffle_trades', 'bootstrap', 'random_start']
})

// Returns:
{
  percentiles: { p5, p25, p50, p75, p95 },
  confidenceInterval: { lower, upper },
  probabilityOfProfit: 0.72
}
```

### Parameter Optimization (`src/services/backtest/optimizer.js`)

Grid search for optimal parameters:

```javascript
const optResults = await runGridSearch(config, {
  rsiPeriod: { min: 10, max: 20, step: 2 },
  rsiOversold: { min: 25, max: 35, step: 5 },
  rsiOverbought: { min: 65, max: 75, step: 5 }
}, {
  objective: 'sharpe_ratio',  // or 'total_return', 'sortino_ratio'
  maxCombinations: 500
})
```

### Regime Detection (`src/services/backtest/regimeDetection.js`)

Analyzes strategy performance across market conditions:

```javascript
const regimeAnalysis = runRegimeAnalysis(priceData, trades)

// Returns performance by regime:
{
  bull: { trades: 45, winRate: 0.68, avgReturn: 0.023 },
  bear: { trades: 28, winRate: 0.42, avgReturn: -0.015 },
  sideways: { trades: 37, winRate: 0.54, avgReturn: 0.008 }
}
```

## Metrics Calculation (`src/services/backtest/metrics.js`)

### Core Metrics
- **Total Return**: `(final - initial) / initial`
- **CAGR**: Compound annual growth rate
- **Sharpe Ratio**: Risk-adjusted return (vs risk-free rate)
- **Sortino Ratio**: Downside risk-adjusted return
- **Max Drawdown**: Largest peak-to-trough decline

### Trade Metrics
- **Win Rate**: Profitable trades / Total trades
- **Profit Factor**: Gross profit / Gross loss
- **Average Win/Loss**: Mean P&L of winning/losing trades
- **Consecutive Losses**: Longest losing streak

### Extended Metrics
- **Calmar Ratio**: CAGR / Max Drawdown
- **Omega Ratio**: Probability-weighted gains vs losses
- **Tail Ratio**: Right tail / Left tail distribution
- **Ulcer Index**: Drawdown stress measure
- **Recovery Factor**: Net profit / Max drawdown

## Data Quality (`src/services/backtest/dataQuality.js`)

```javascript
const quality = analyzeDataQuality(priceData, symbol, options)

// Returns:
{
  gaps: [...],           // Missing data periods
  outliers: [...],       // Anomalous price points
  volumeIssues: [...],   // Low/zero volume days
  score: 87,             // 0-100 quality score
  grade: 'A'             // A/B/C/D/F grade
}
```

## Output Formats

### Trade Log
```javascript
{
  trades: [
    {
      id: 1,
      symbol: 'AAPL',
      type: 'buy',
      date: '2023-03-15',
      price: 155.23,
      shares: 64,
      pnl: 512.32,
      pnlPercent: 5.12,
      exitReason: 'take_profit'
    }
  ]
}
```

### Equity Curve
```javascript
{
  equityCurve: [10000, 10234, 10156, ...],
  equityWithDates: [
    { date: '2023-01-02', value: 10000 },
    { date: '2023-01-03', value: 10234 },
    ...
  ]
}
```

### Export Options
- CSV: Trades, Equity Curve, Metrics
- PDF: Full report with charts
- JSON: Raw data for analysis

## Performance Considerations

1. **Web Workers**: Monte Carlo and optimization run in workers
2. **Streaming**: Large datasets processed in chunks
3. **Caching**: Historical data cached in localStorage
4. **Progress Callbacks**: UI updates during long operations

```javascript
const results = await runBacktest(config, {
  onProgress: ({ phase, progress, message }) => {
    updateProgressBar(progress)
    updateStatusMessage(message)
  }
})
```
