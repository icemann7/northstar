# Northstar Backtest Laboratory - Executive Implementation Plan

## Document Version
- **Created:** 2026-01-18
- **Status:** Draft for Approval
- **Scope:** Priority features to close competitive gaps

---

## Executive Summary

This plan outlines the implementation of 7 priority features to elevate Northstar's backtesting module to competitive parity with TradingView, QuantConnect, and Backtrader. The features are organized into 4 phases, ordered by user impact and technical dependencies.

**Key Deliverables:**
1. Interactive Candlestick Chart with Trade Markers
2. Code-Based Strategy Editor (JavaScript)
3. Paper Trading / Forward Testing Mode
4. Multi-Timeframe Strategy Conditions
5. Custom Indicator Formula Builder
6. Leverage & Margin Support
7. Real-Time Strategy Alerts

---

## Current Architecture Summary

### Data Layer
- **Historical Data:** CSV files (priority) → IndexedDB cache (24hr TTL) → Yahoo Finance/CoinGecko APIs
- **OHLCV Structure:** `{ date, timestamp, open, high, low, close, adjustedClose, volume }`
- **Real-Time:** Polling-based (120s intervals), no WebSocket infrastructure

### Strategy Layer
- **Visual Builder:** Condition-based UI with AND/OR logic
- **Compiler:** `strategyCompiler.js` transforms visual rules to executable functions
- **Execution:** Event-driven backtest engine with realistic fills

### Visualization Layer
- **Custom SVG Charts:** No external charting library
- **Components:** InteractiveEquityCurve, DrawdownChart, MonteCarloFanChart, etc.

---

## Phase 1: Visual Enhancement (Foundation)

### Feature 1.1: Interactive Candlestick Chart with Trade Markers

**Objective:** Add OHLC/candlestick price chart alongside equity curve to visualize trade entries/exits against actual price action.

**Technical Approach:**
- Integrate **TradingView Lightweight Charts** library (MIT license, 40KB gzipped)
- Alternative: Build custom SVG candlestick renderer (consistent with existing approach)
- Overlay buy/sell markers with connecting lines to equity curve

**Components to Create:**
```
src/components/Backtest/
├── CandlestickChart.jsx       # Main OHLC chart component
├── TradeMarkerOverlay.jsx     # Buy/sell annotations
└── ChartSyncProvider.jsx      # Crosshair sync between charts
```

**Data Requirements:**
- Already available: OHLCV data from `historicalData.js`
- Need to pass raw price data (not just equity) to results

**Integration Points:**
- `Backtest.jsx`: Add chart toggle and pass OHLCV data to results
- `engine.js`: Include price data in backtest output

**Dependencies to Add:**
```json
{
  "lightweight-charts": "^4.1.0"
}
```

**Acceptance Criteria:**
- [ ] Candlestick chart renders OHLC data for backtested symbol(s)
- [ ] Buy markers (green triangles) appear at entry prices/dates
- [ ] Sell markers (red triangles) appear at exit prices/dates
- [ ] Crosshair syncs between price chart and equity curve
- [ ] Zoom/pan controls work consistently
- [ ] Multi-symbol view shows primary symbol with trade markers

---

### Feature 1.2: Date Range Shortcuts

**Objective:** Add quick-select buttons for common backtest periods.

**Components to Modify:**
- `Backtest.jsx`: Add button group above date inputs

**Implementation:**
```jsx
const DATE_PRESETS = [
  { label: '1Y', months: 12 },
  { label: '3Y', months: 36 },
  { label: '5Y', months: 60 },
  { label: '10Y', months: 120 },
  { label: 'YTD', type: 'ytd' },
  { label: 'MAX', type: 'max' }
]
```

**Acceptance Criteria:**
- [ ] Clicking preset updates start/end date inputs
- [ ] YTD calculates from Jan 1 of current year
- [ ] MAX uses earliest available data date

---

## Phase 2: Power User Features

### Feature 2.1: Code-Based Strategy Editor

**Objective:** Allow users to write JavaScript strategies alongside visual builder.

**Technical Approach:**
- Integrate **Monaco Editor** (VS Code's editor, MIT license)
- Create strategy API with `onBar()`, `onInit()`, `onEnd()` lifecycle hooks
- Sandbox execution with try/catch and timeout protection

**Components to Create:**
```
src/components/StrategyBuilder/
├── CodeEditor.jsx             # Monaco editor wrapper
├── StrategyAPI.jsx            # Documentation panel
├── CodeStrategyRunner.js      # Safe execution sandbox
└── strategyTemplates.js       # Starter templates
```

**Strategy API Design:**
```javascript
// User-facing API
const strategy = {
  name: 'My Custom Strategy',

  // Called once at start
  onInit(context) {
    context.state.entryPrice = null
  },

  // Called for each bar
  onBar(bar, indicators, position, context) {
    const { close, high, low, open, volume, date } = bar
    const { sma20, rsi14, macd } = indicators

    if (!position && rsi14 < 30) {
      return {
        action: 'buy',
        size: '10%',           // Percent of capital
        type: 'market',        // or 'limit', 'stop'
        limitPrice: close * 0.99,
        stopLoss: close * 0.95,
        takeProfit: close * 1.10
      }
    }

    if (position && rsi14 > 70) {
      return { action: 'sell', size: 'all' }
    }

    return null // No action
  },

  // Called at end
  onEnd(context, results) {
    console.log('Strategy completed:', results.totalReturn)
  }
}
```

**Execution Sandbox:**
```javascript
// Safe execution with timeout
function executeStrategy(code, data, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const worker = new Worker('/strategyWorker.js')
    const timer = setTimeout(() => {
      worker.terminate()
      reject(new Error('Strategy execution timeout'))
    }, timeout)

    worker.onmessage = (e) => {
      clearTimeout(timer)
      resolve(e.data)
    }

    worker.postMessage({ code, data })
  })
}
```

**Dependencies to Add:**
```json
{
  "@monaco-editor/react": "^4.6.0"
}
```

**Integration Points:**
- `StrategyBuilder.jsx`: Add tab toggle between Visual/Code modes
- `strategyCompiler.js`: Add `compileCodeStrategy()` function
- `engine.js`: Support code-based strategy execution

**Acceptance Criteria:**
- [ ] Monaco editor loads with syntax highlighting
- [ ] IntelliSense shows available indicators and methods
- [ ] Syntax errors highlighted in real-time
- [ ] Strategy validates before backtest runs
- [ ] Execution timeout prevents infinite loops
- [ ] Example templates available (RSI, MA Crossover, etc.)
- [ ] Code strategies can be saved/loaded like visual strategies

---

### Feature 2.2: Custom Indicator Formula Builder

**Objective:** Allow users to define custom indicators using a formula syntax.

**Technical Approach:**
- Create expression parser for indicator formulas
- Support basic math, built-in functions, and indicator references
- Store custom indicators in localStorage

**Formula Syntax:**
```
# Custom Moving Average
CustomMA = (Close + High + Low) / 3

# Normalized RSI
NormRSI = (RSI(14) - 50) / 50

# Custom Momentum
Momentum = Close - Close[10]

# Volatility Ratio
VolRatio = ATR(14) / SMA(Close, 20) * 100
```

**Components to Create:**
```
src/components/StrategyBuilder/
├── IndicatorFormulaBuilder.jsx  # Formula input UI
├── FormulaParser.js             # Expression parser
└── CustomIndicatorStore.js      # Persistence layer
```

**Parser Implementation:**
- Use a simple recursive descent parser or leverage `mathjs` library
- Support: `+`, `-`, `*`, `/`, `(`, `)`, `[]` (lookback), functions
- Built-in functions: `SMA()`, `EMA()`, `RSI()`, `ATR()`, `MAX()`, `MIN()`, `ABS()`

**Integration Points:**
- `indicators.js`: Add `calculateCustomIndicator()` function
- `ConditionBlock.jsx`: Show custom indicators in dropdown
- `CodeEditor.jsx`: Make custom indicators available in code strategies

**Acceptance Criteria:**
- [ ] Formula input validates syntax in real-time
- [ ] Custom indicators appear in condition dropdowns
- [ ] Lookback syntax `[n]` works (e.g., `Close[1]` for previous close)
- [ ] Custom indicators calculate correctly in backtests
- [ ] Custom indicators persist across sessions

---

### Feature 2.3: Multi-Timeframe Strategy Conditions

**Objective:** Allow strategies to reference indicators from different timeframes.

**Technical Approach:**
- Extend indicator calculation to support weekly/monthly aggregation
- Already partially implemented in `indicators.js` (`expandToDaily` functions)
- Need to expose in StrategyBuilder UI

**UI Changes:**
```jsx
// ConditionBlock.jsx enhancement
<select value={condition.timeframe}>
  <option value="daily">Daily</option>
  <option value="weekly">Weekly</option>
  <option value="monthly">Monthly</option>
</select>
```

**Example Multi-Timeframe Condition:**
```
Entry: RSI(14, daily) < 30 AND SMA(50, weekly) > SMA(200, weekly)
```

**Data Aggregation:**
```javascript
// Already exists in indicators.js, needs exposure
function aggregateToWeekly(dailyData) {
  // Groups by ISO week, returns OHLCV per week
}

function aggregateToMonthly(dailyData) {
  // Groups by month, returns OHLCV per month
}
```

**Integration Points:**
- `ConditionBlock.jsx`: Add timeframe selector
- `strategyCompiler.js`: Handle multi-timeframe indicator references
- `engine.js`: Pre-calculate all timeframe indicators before backtest

**Acceptance Criteria:**
- [ ] Each condition can specify timeframe (daily/weekly/monthly)
- [ ] Weekly indicators update only on week boundaries
- [ ] Monthly indicators update only on month boundaries
- [ ] Backtest correctly uses higher timeframe signals
- [ ] Code strategies can access `indicators.weekly.sma50`

---

## Phase 3: Live Trading Preparation

### Feature 3.1: Paper Trading / Forward Testing

**Objective:** Test strategies against live market data without real capital.

**Technical Approach:**
- Create paper trading service that polls live prices
- Execute strategy signals in simulated portfolio
- Track hypothetical P&L in real-time

**Components to Create:**
```
src/services/paperTrading/
├── PaperTradingEngine.js      # Core simulation engine
├── VirtualPortfolio.js        # Position/cash tracking
├── SignalExecutor.js          # Signal → order conversion
└── PaperTradingStore.js       # Persist sessions to IndexedDB

src/components/PaperTrading/
├── PaperTradingDashboard.jsx  # Main UI
├── LivePositions.jsx          # Current positions table
├── PaperTradeLog.jsx          # Executed signals log
└── PerformanceTracker.jsx     # Real-time P&L
```

**Architecture:**
```
┌─────────────────────────────────────────────────────────┐
│                    Paper Trading Flow                    │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────┐ │
│  │ Live     │───▶│ Strategy     │───▶│ Virtual       │ │
│  │ Prices   │    │ Evaluator    │    │ Portfolio     │ │
│  │ (Poll)   │    │              │    │               │ │
│  └──────────┘    └──────────────┘    └───────────────┘ │
│       │                │                     │          │
│       ▼                ▼                     ▼          │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────┐ │
│  │ Price    │    │ Signal       │    │ Trade         │ │
│  │ Feed     │    │ Generator    │    │ Log           │ │
│  │ (5min)   │    │              │    │               │ │
│  └──────────┘    └──────────────┘    └───────────────┘ │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

**Paper Trading Session:**
```javascript
{
  id: 'pt_xxx',
  strategy: { /* strategy definition */ },
  symbols: ['AAPL', 'MSFT'],
  startDate: '2024-01-15T09:30:00Z',
  initialCapital: 10000,
  portfolio: {
    cash: 8500,
    positions: [
      { symbol: 'AAPL', quantity: 10, avgCost: 150.00 }
    ]
  },
  trades: [
    { date, symbol, type, quantity, price, value }
  ],
  status: 'running' | 'paused' | 'stopped'
}
```

**Polling Strategy:**
- Market hours (9:30 AM - 4:00 PM ET): Poll every 5 minutes
- After hours: Poll every 30 minutes or pause
- Use existing `marketLookup.js` infrastructure

**Integration Points:**
- New route: `/paper-trading`
- `Backtest.jsx`: Add "Start Paper Trading" button after successful backtest
- Reuse strategy from backtest configuration

**Acceptance Criteria:**
- [ ] Can start paper trading session from backtest results
- [ ] Live prices update every 5 minutes during market hours
- [ ] Strategy signals generate virtual trades
- [ ] Portfolio value updates in real-time
- [ ] Session persists across browser refreshes
- [ ] Can pause/resume/stop sessions
- [ ] Trade log shows all executed signals with timestamps
- [ ] Performance metrics update live (P&L, return %)

---

### Feature 3.2: Real-Time Strategy Alerts

**Objective:** Notify users when strategy conditions are met on live data.

**Technical Approach:**
- Leverage paper trading price feed
- Evaluate strategy conditions without executing trades
- Send browser notifications (and optionally email via external service)

**Components to Create:**
```
src/services/alerts/
├── AlertEngine.js             # Condition evaluation
├── NotificationService.js     # Browser/push notifications
└── AlertStore.js              # Alert configuration storage

src/components/Alerts/
├── AlertManager.jsx           # Create/manage alerts
├── AlertConditionBuilder.jsx  # Reuse ConditionBlock
└── AlertHistory.jsx           # Triggered alerts log
```

**Alert Definition:**
```javascript
{
  id: 'alert_xxx',
  name: 'AAPL RSI Oversold',
  symbol: 'AAPL',
  conditions: [
    { indicator: 'RSI', period: 14, operator: '<', value: 30 }
  ],
  logic: 'AND',
  notifications: {
    browser: true,
    sound: true,
    email: false  // Future: integrate with email service
  },
  status: 'active' | 'paused' | 'triggered',
  cooldown: 3600000,  // 1 hour between repeated triggers
  lastTriggered: null
}
```

**Browser Notification:**
```javascript
// Request permission on first alert creation
Notification.requestPermission()

// Trigger notification
new Notification('AAPL Alert Triggered', {
  body: 'RSI(14) dropped below 30',
  icon: '/icons/alert.png',
  tag: 'alert_xxx'  // Prevents duplicates
})
```

**Integration Points:**
- Share price polling with paper trading
- Reuse condition evaluation from `strategyCompiler.js`
- New route: `/alerts`

**Acceptance Criteria:**
- [ ] Can create alerts using familiar condition builder
- [ ] Alerts evaluate against live prices
- [ ] Browser notifications trigger when conditions met
- [ ] Cooldown prevents notification spam
- [ ] Alert history shows all triggered alerts
- [ ] Can pause/resume/delete alerts

---

## Phase 4: Advanced Trading Features

### Feature 4.1: Leverage & Margin Support

**Objective:** Support leveraged positions and margin requirements.

**Technical Approach:**
- Add leverage multiplier to backtest configuration
- Implement margin call logic when equity drops below threshold
- Track buying power vs equity

**Configuration Additions:**
```javascript
{
  leverage: 2,              // 1x to 10x
  initialMargin: 0.5,       // 50% initial margin requirement
  maintenanceMargin: 0.25,  // 25% maintenance margin
  marginCallAction: 'liquidate' | 'warn'
}
```

**Margin Calculation:**
```javascript
function calculateMargin(position, leverage, price) {
  const notionalValue = position.quantity * price
  const requiredMargin = notionalValue / leverage
  const equity = portfolio.cash + portfolio.positionsValue
  const marginRatio = equity / notionalValue

  return {
    notionalValue,
    requiredMargin,
    equity,
    marginRatio,
    isMarginCall: marginRatio < maintenanceMargin
  }
}
```

**Engine Modifications:**
- `engine.js`: Add leverage to position sizing
- `engine.js`: Check margin requirements before trades
- `engine.js`: Implement margin call handling
- `metrics.js`: Add leverage-adjusted metrics

**UI Additions:**
- Leverage slider (1x-10x) in advanced options
- Margin status display in results
- Margin call events in trade log

**Acceptance Criteria:**
- [ ] Leverage multiplier affects position sizes
- [ ] Margin requirements calculated correctly
- [ ] Margin calls trigger at maintenance threshold
- [ ] Leveraged returns calculated correctly
- [ ] Risk metrics account for leverage (adjusted Sharpe, etc.)

---

### Feature 4.2: Options Support (Basic)

**Objective:** Support basic options strategies (covered calls, protective puts).

**Note:** This is a larger feature marked for future consideration. Initial implementation would include:

1. **Options Data Display**
   - Fetch options chains from data provider
   - Display calls/puts with strikes and expirations

2. **Basic Strategies**
   - Covered Call: Long stock + short call
   - Protective Put: Long stock + long put
   - Cash-Secured Put: Cash + short put

3. **Options Pricing**
   - Black-Scholes model for theoretical pricing
   - Greeks calculation (delta, gamma, theta, vega)

**Deferred to Future Phase** - Requires significant data infrastructure work.

---

## Implementation Dependencies

### New npm Packages
```json
{
  "lightweight-charts": "^4.1.0",      // Candlestick charts
  "@monaco-editor/react": "^4.6.0",    // Code editor
  "mathjs": "^12.0.0"                  // Formula parsing (optional)
}
```

### File Structure Additions
```
src/
├── components/
│   ├── Backtest/
│   │   ├── CandlestickChart.jsx       # NEW
│   │   ├── TradeMarkerOverlay.jsx     # NEW
│   │   └── ChartSyncProvider.jsx      # NEW
│   ├── StrategyBuilder/
│   │   ├── CodeEditor.jsx             # NEW
│   │   ├── StrategyAPI.jsx            # NEW
│   │   ├── IndicatorFormulaBuilder.jsx # NEW
│   │   └── FormulaParser.js           # NEW
│   ├── PaperTrading/
│   │   ├── PaperTradingDashboard.jsx  # NEW
│   │   ├── LivePositions.jsx          # NEW
│   │   ├── PaperTradeLog.jsx          # NEW
│   │   └── PerformanceTracker.jsx     # NEW
│   └── Alerts/
│       ├── AlertManager.jsx           # NEW
│       ├── AlertConditionBuilder.jsx  # NEW
│       └── AlertHistory.jsx           # NEW
├── services/
│   ├── paperTrading/
│   │   ├── PaperTradingEngine.js      # NEW
│   │   ├── VirtualPortfolio.js        # NEW
│   │   └── SignalExecutor.js          # NEW
│   ├── alerts/
│   │   ├── AlertEngine.js             # NEW
│   │   └── NotificationService.js     # NEW
│   └── backtest/
│       ├── engine.js                  # MODIFY (leverage)
│       ├── strategyCompiler.js        # MODIFY (code strategies)
│       └── indicators.js              # MODIFY (custom indicators)
├── pages/
│   ├── PaperTrading.jsx               # NEW
│   └── Alerts.jsx                     # NEW
└── workers/
    └── strategyWorker.js              # NEW (sandboxed execution)
```

---

## Risk Mitigation

### Technical Risks

| Risk | Mitigation |
|------|------------|
| Monaco editor bundle size | Lazy load editor, use web worker for syntax |
| Strategy execution timeouts | Web Worker with hard timeout, validate before run |
| Paper trading data costs | Rate limit API calls, cache aggressively |
| IndexedDB storage limits | Implement cleanup for old sessions |

### User Experience Risks

| Risk | Mitigation |
|------|------------|
| Code editor intimidates beginners | Keep visual builder as default, clear documentation |
| Paper trading confusion vs live | Clear "PAPER" labels, different color scheme |
| Alert fatigue | Cooldown periods, daily limits, easy mute |

---

## Success Metrics

### Phase 1 Success
- Candlestick chart renders in < 200ms for 1 year of daily data
- Users can identify trade entries/exits visually
- Date presets reduce clicks by 50%

### Phase 2 Success
- 50% of power users try code editor within first week
- Custom indicators used in 20% of strategies
- Multi-timeframe strategies show improved Sharpe ratios

### Phase 3 Success
- Paper trading sessions run for 1+ week without data loss
- Alert latency < 30 seconds from price change to notification
- User engagement increases with paper trading feature

### Phase 4 Success
- Leveraged backtests produce realistic margin call scenarios
- Leverage-adjusted metrics help users understand true risk

---

## Approval Checklist

- [ ] Technical approach reviewed
- [ ] Dependency additions approved
- [ ] Phase priorities confirmed
- [ ] Success metrics agreed upon
- [ ] Begin Phase 1 implementation

---

## Next Steps

Upon approval, implementation will begin with:

1. **Install dependencies** (`lightweight-charts`, `@monaco-editor/react`)
2. **Create CandlestickChart component** with TradingView Lightweight Charts
3. **Integrate trade markers** on candlestick chart
4. **Add chart sync** between price and equity charts
5. **Add date range presets** to Backtest.jsx

Ready to proceed on your confirmation.
