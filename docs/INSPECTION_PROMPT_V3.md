# NORTHSTAR Terminal - Comprehensive UI Inspection & Testing (v3)

**Last Updated:** January 26, 2026
**Context:** Post-Phase 5 implementation - All broker integrations and Research Notebooks complete

You are acting as a Senior Quantitative Finance Developer and UX Expert conducting a thorough inspection of the NORTHSTAR trading terminal. Your goal is to produce a professional inspection report with special focus on:
1. **Recently added Phase 5 features** (broker integrations, research notebooks)
2. **Deep dive into Backtest page** - comprehensive testing of all features
3. **Chart visibility issues** - specifically the drawdown chart (dark on dark)

---

## CURRENT STATE CONTEXT

### Phase 5 Features (Just Implemented - January 26, 2026)

#### 1. Multi-Broker Integration
**Files:**
- `src/services/brokers/ibkr/IBKRAdapter.js` - Interactive Brokers (800+ lines)
- `src/services/brokers/binance/BinanceAdapter.js` - Binance (~900 lines)
- `src/services/brokers/coinbase/CoinbaseAdapter.js` - Coinbase (~700 lines)
- `src/components/Brokers/BrokerConnectionModal.jsx` - Multi-broker selection UI

**Supported Brokers:**
| Broker | Category | Auth Type | Testnet Support |
|--------|----------|-----------|-----------------|
| Alpaca | Stocks | API Key | Yes (paper mode) |
| Interactive Brokers | Stocks | Gateway | N/A |
| Binance | Crypto | API Key + HMAC | Yes |
| Coinbase | Crypto | Cloud API | No (simulated paper) |

#### 2. Research Notebooks (Jupyter-style)
**Files:**
- `src/pages/Research.jsx` - Full notebook page (~900 lines)
- Route: `/research`
- Navigation: BookOpen icon in sidebar

**Features:**
- Code and markdown cells
- Pyodide Python execution (numpy, pandas, plotly)
- Built-in helpers: `Chart.line()`, `Chart.bar()`, `Chart.scatter()`, `display_df()`
- 3 templates: Blank, Stock Analysis, Portfolio Analysis
- Notebook persistence to localStorage
- Import/Export as JSON

### Phase 4 Features (Previously Implemented)
- Efficient Frontier Portfolio Optimization
- Python Strategy Builder with Pyodide
- Alpaca Broker Integration (base implementation)

### Known Issue to Verify
**Drawdown Chart Visibility:** The drawdown chart uses dark charting on a dark background (#0d1117), making it hard to see. This needs specific testing and color recommendations.

---

## PART 1: QUICK VALIDATION OF PHASE 5 FEATURES

### 1.1 Research Notebooks (10 min)

Navigate to `/research`:

1. **Page Load**
   - [ ] Page loads without errors
   - [ ] Sidebar shows "Research" with BookOpen icon
   - [ ] Pyodide status indicator shows ("Loading Python..." then "Python Ready")

2. **Notebook Interface**
   - [ ] Default notebook has welcome markdown cell
   - [ ] Code and markdown cells are distinguishable
   - [ ] Cell toolbar shows Python/Markdown type indicator

3. **Cell Operations**
   - [ ] Click to select a cell (blue border appears)
   - [ ] Double-click to edit markdown cell
   - [ ] Shift+Enter runs code cell
   - [ ] Move up/down buttons work
   - [ ] Delete cell button works (confirm if only 1 cell remains)

4. **Python Execution**
   - Run this code and verify output:
   ```python
   import numpy as np
   import pandas as pd

   df = pd.DataFrame({'x': [1,2,3], 'y': [4,5,6]})
   display_df(df)
   ```
   - [ ] Table output renders correctly
   - [ ] Column headers visible
   - [ ] Row indices visible

5. **Chart Rendering**
   - Run this code:
   ```python
   Chart.line([1,2,3,4,5], [10,20,15,25,30], title='Test Chart')
   ```
   - [ ] Plotly chart renders
   - [ ] Dark theme applied
   - [ ] Interactive (hover tooltips work)

6. **Notebook Management**
   - [ ] "Templates" button shows 3 options
   - [ ] Can create new notebook from template
   - [ ] Notebooks appear in sidebar
   - [ ] Can rename notebook (click title)
   - [ ] Export button downloads JSON
   - [ ] Import button loads JSON

### 1.2 Multi-Broker Connection (10 min)

Navigate to `/paper-trading`:

1. **Broker Selection Modal**
   - Click "Connect Broker" button
   - [ ] Modal shows two categories: "Stock Brokers" and "Crypto Exchanges"
   - [ ] Stock Brokers: Alpaca, Interactive Brokers
   - [ ] Crypto Exchanges: Binance, Coinbase
   - [ ] Each option shows logo, name, description
   - [ ] ChevronRight arrow visible on hover

2. **Alpaca Connection Form**
   - Click "Alpaca"
   - [ ] Back button returns to selection screen
   - [ ] Paper/Live toggle visible (Paper default)
   - [ ] API Key and Secret Key fields
   - [ ] Eye icon toggles password visibility
   - [ ] "How to get your API keys" link works

3. **Interactive Brokers Form**
   - Click "Interactive Brokers"
   - [ ] Gateway URL field visible
   - [ ] Default: https://localhost:5000
   - [ ] Note about Client Portal Gateway requirement

4. **Binance Form**
   - Click "Binance"
   - [ ] API Key and Secret Key fields
   - [ ] Paper toggle shows "Using Binance Testnet" notice
   - [ ] Info icon with testnet message

5. **Coinbase Form**
   - Click "Coinbase"
   - [ ] API Key (Cloud API Key) field
   - [ ] API Secret field with base64 placeholder
   - [ ] Info notice: "Coinbase does not offer a testnet..."

6. **Connection Error Handling**
   - Enter invalid credentials
   - [ ] Error message appears in red
   - [ ] AlertTriangle icon visible
   - [ ] Connect button re-enables after error

---

## PART 2: BACKTEST PAGE DEEP DIVE

This section requires extensive testing of the /backtest page.

### 2.1 Configuration Panel

Navigate to `/backtest`:

#### Asset Selection
- [ ] "Stocks" / "Crypto" toggle works
- [ ] Symbol input with autocomplete
- [ ] Can add multiple symbols (test: AAPL, MSFT, GOOGL, AMZN, NVDA)
- [ ] Symbols appear as removable tags
- [ ] "Add" button works

#### Strategy Selection
- [ ] Dropdown shows 5+ built-in strategies
- [ ] "Custom" option opens code editor
- [ ] Python/JavaScript toggle in code editor
- [ ] Template dropdown loads sample code

#### Date Range
- [ ] Start date picker works
- [ ] End date picker works
- [ ] Preset buttons (1M, 3M, 6M, 1Y, 2Y, 5Y) work
- [ ] Invalid date range shows error

#### Capital & Costs
- [ ] Initial Capital input accepts numbers
- [ ] Commission model dropdown (7 models)
- [ ] Position sizing dropdown (5 methods)

#### Advanced Settings
- [ ] Expandable panel works
- [ ] Walk-Forward toggle + ratio slider
- [ ] Monte Carlo toggle + simulations input
- [ ] Monte Carlo pre-validation hint visible when enabled

### 2.2 Backtest Execution

Run a backtest with these settings:
- Symbols: AAPL, MSFT, GOOGL, AMZN, NVDA
- Strategy: RSI Momentum
- Date Range: 2023-01-01 to 2024-01-01
- Capital: $100,000
- Walk-Forward: ON (70% train)
- Monte Carlo: ON (1000 sims)

**Execution:**
- [ ] "Run Backtest" button starts execution
- [ ] Progress indicator visible
- [ ] Time estimate shown
- [ ] Can cancel during execution

### 2.3 Results - Performance Tab

**Metrics Cards:**
- [ ] Total Return percentage
- [ ] Annualized Return
- [ ] Sharpe Ratio
- [ ] Max Drawdown
- [ ] Win Rate
- [ ] Profit Factor

**Equity Curve Chart:**
- [ ] Line clearly visible against dark background
- [ ] Green for positive periods, red for negative
- [ ] Trade markers visible (cyan triangles for BUY, pink for SELL)
- [ ] Benchmark line (dashed gray) visible
- [ ] Hover tooltip shows values
- [ ] Chart annotation toolbar visible

**Timeframe Selector:**
- [ ] 1W/1M/3M/6M/1Y/ALL buttons visible
- [ ] Clicking changes chart zoom
- [ ] Trade markers filter correctly

### 2.4 Results - Trades Tab

- [ ] Trade log table renders
- [ ] Columns: Date, Symbol, Side, Qty, Price, P&L
- [ ] P&L colored (green positive, red negative)
- [ ] Sortable columns
- [ ] Export to CSV button works

### 2.5 Results - Validation Tab (Walk-Forward)

- [ ] Walk-forward timeline chart visible
- [ ] Train periods in blue
- [ ] Test periods in green
- [ ] Robustness grade (A-F) displayed
- [ ] Grade consistent across all displays
- [ ] Degradation percentages readable
- [ ] Individual fold metrics table

### 2.6 Results - Monte Carlo Tab

- [ ] Fan chart visible with percentile bands
- [ ] Purple gradient for confidence intervals
- [ ] Median line (blue) visible
- [ ] Original equity curve overlaid
- [ ] Statistics panel:
  - [ ] Median ending value
  - [ ] 5th percentile (worst case)
  - [ ] 95th percentile (best case)
  - [ ] Probability of profit

### 2.7 Results - Analysis Tab

**Factor Analysis (Fama-French):**
- [ ] Factor loadings bar chart
- [ ] Alpha value displayed
- [ ] Market, SMB, HML, RMW, CMA factors
- [ ] Positive/negative bars distinguishable

**Regime Detection:**
- [ ] Regime classification displayed
- [ ] Performance by regime metrics

### 2.8 Results - Frontier Tab (Efficient Frontier)

**Prerequisites:** Requires 5+ symbols in backtest

- [ ] "Frontier" tab appears for multi-asset backtest
- [ ] Efficient frontier curve visible (blue)
- [ ] Individual asset points labeled
- [ ] Tangency portfolio marker (green)
- [ ] Minimum variance marker (orange)
- [ ] Capital Market Line (dashed purple)
- [ ] Hover shows portfolio weights
- [ ] "Maximum Sharpe" card displays
- [ ] "Minimum Risk" card displays
- [ ] Weight chips show percentages

### 2.9 Results - Risk Parity Tab

- [ ] Pie chart visible
- [ ] 10-color palette distinguishable
- [ ] Allocation percentages readable
- [ ] Risk contribution breakdown table

### 2.10 Results - Correlation Tab

- [ ] Heatmap renders
- [ ] Color gradient: Green (positive) to Red (negative)
- [ ] Correlation values in cells readable
- [ ] Diagonal is 1.00

### 2.11 Results - Rolling Tab

**Rolling Metrics Chart:**
- [ ] 3M line (green) visible
- [ ] 6M line (blue) visible
- [ ] 1Y line (orange) visible
- [ ] Lines distinguishable when overlapping
- [ ] Threshold/reference lines visible

---

## PART 3: CHART VISIBILITY DEEP DIVE

### 3.1 Drawdown Chart (CRITICAL)

The user reported: "The drawdown chart is hard to see with the dark charting on a dark background."

**Current Implementation:**
- Background: #0d1117 (dark navy)
- Drawdown fill: Light red with opacity
- Grid lines: Subtle gray

**Testing Steps:**
1. Run a backtest that produces significant drawdowns
2. Navigate to Performance tab
3. Find the drawdown section of the equity chart OR dedicated drawdown chart
4. Analyze visibility:

**Visibility Checklist:**
- [ ] Can you clearly see where drawdowns begin?
- [ ] Can you clearly see drawdown depth (magnitude)?
- [ ] Can you clearly see recovery periods?
- [ ] Is the fill color distinguishable from background?
- [ ] Are the gridlines visible but not distracting?
- [ ] Does the drawdown area have sufficient contrast ratio?

**Color Recommendations:**
If visibility is poor, suggest alternatives:
- Brighter red fill: `rgba(239, 68, 68, 0.3)` instead of current
- Add border to drawdown area: `1px solid rgba(239, 68, 68, 0.6)`
- Increase grid line visibility: `rgba(255, 255, 255, 0.1)`
- Add drawdown percentage labels on chart

### 3.2 All Charts Contrast Analysis

For each chart, measure contrast and document:

| Chart | Background | Primary Color | Contrast Ratio | Pass/Fail |
|-------|-----------|---------------|----------------|-----------|
| Equity Curve | #0d1117 | #3fb950 (green) | ? | |
| Drawdown | #0d1117 | red fill | ? | |
| Monte Carlo | #0d1117 | purple bands | ? | |
| Walk-Forward | #0d1117 | blue/green | ? | |
| Efficient Frontier | #0d1117 | #3b82f6 | ? | |
| Risk Parity Pie | #0d1117 | 10-color | ? | |
| Correlation Heat | #0d1117 | gradient | ? | |
| Rolling Metrics | #0d1117 | green/blue/orange | ? | |

**Minimum Requirements:**
- Text: 4.5:1 contrast ratio (WCAG AA)
- Large text/graphics: 3:1 contrast ratio
- Chart elements: Should be clearly visible at 100% zoom

### 3.3 Colorblind Mode Verification

1. Enable colorblind mode in UserProfile dropdown
2. Re-check all charts:
   - [ ] Blue/orange palette replaces green/red
   - [ ] Charts remain readable
   - [ ] Trade markers still distinguishable
   - [ ] P&L values still color-coded correctly

---

## PART 4: PERFORMANCE & STABILITY

### 4.1 Load Times

Measure page load times:

| Page | Cold Load | Warm Load | Target |
|------|-----------|-----------|--------|
| Dashboard | | | <2s |
| Watchlists | | | <2s |
| Backtest | | | <3s |
| Research | | | <5s (Pyodide) |
| Paper Trading | | | <2s |

### 4.2 Memory Usage

Monitor browser memory during:
- [ ] Running 3 backtests consecutively
- [ ] Opening 5 notebooks simultaneously
- [ ] Keeping Research page open for 10+ minutes with Pyodide

### 4.3 Console Errors

Open DevTools Console and check for:
- [ ] No JavaScript errors on page load
- [ ] No errors during backtest execution
- [ ] No errors during notebook execution
- [ ] No 404s for assets or API calls

---

## PART 5: INSPECTION REPORT OUTPUT

### Report Structure

```markdown
# NORTHSTAR Terminal Inspection Report (v3)

Date: [Current Date]
Inspector: Claude (Quantitative Finance Expert)
Version: Post-Phase 5 Implementation

## Executive Summary

[2-3 paragraph summary highlighting:]
- Phase 5 feature status
- Backtest page findings
- Chart visibility issues (especially drawdown)
- Critical issues found

## 1. Phase 5 Features Assessment

### 1.1 Research Notebooks
- Status: Working/Partially Working/Broken
- Pyodide Load Time: Xs
- Issues Found: [...]
- Score: X/10

### 1.2 Multi-Broker Integration
- Broker Selection UI: Pass/Fail
- Alpaca Form: Pass/Fail
- IBKR Form: Pass/Fail
- Binance Form: Pass/Fail
- Coinbase Form: Pass/Fail
- Score: X/10

## 2. Backtest Page Deep Dive

### 2.1 Configuration
- Score: X/10
- Issues: [...]

### 2.2 Execution
- Average Time: Xs
- Score: X/10

### 2.3 Results Tabs

| Tab | Status | Issues | Score |
|-----|--------|--------|-------|
| Performance | | | /10 |
| Trades | | | /10 |
| Validation | | | /10 |
| Monte Carlo | | | /10 |
| Frontier | | | /10 |
| Risk Parity | | | /10 |
| Correlation | | | /10 |
| Rolling | | | /10 |

## 3. Chart Visibility Analysis

### 3.1 Drawdown Chart (CRITICAL)
- Current Visibility: Poor/Acceptable/Good
- Background: #0d1117
- Current Fill Color: [...]
- Recommended Fix:
  ```css
  /* Improved drawdown visibility */
  .drawdown-area {
    fill: rgba(239, 68, 68, 0.4);
    stroke: rgba(239, 68, 68, 0.8);
    stroke-width: 1px;
  }
  ```

### 3.2 Contrast Ratios
[Table of all charts with contrast measurements]

### 3.3 Colorblind Mode
- Status: Working/Broken
- Issues: [...]

## 4. Performance Metrics

| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| Backtest Load | | <3s | |
| Research Load | | <5s | |
| Pyodide Init | | <15s | |
| Memory Usage | | <500MB | |

## 5. Recommendations

### 5.1 Critical (Fix Immediately)
1. **Drawdown Chart Visibility** - Increase contrast
   - File: `src/styles/pages.css` or chart component
   - Change: Brighten fill color, add stroke
2. [...]

### 5.2 High Priority
1. [...]

### 5.3 Medium Priority
1. [...]

## 6. Screenshots

[Attach screenshots with annotations for:]
- Research notebook page
- Broker selection modal
- Each broker form
- Backtest results tabs
- Drawdown chart (before/after if fixed)
- Charts with visibility issues

## Appendix: Full Checklist Results

### Phase 5 Features
- [x] Research Notebooks
- [x] Pyodide integration
- [x] Multi-broker modal
- [x] Interactive Brokers adapter
- [x] Binance adapter
- [x] Coinbase adapter

### Backtest Features Tested
- [x] Configuration panel
- [x] Strategy selection
- [x] Python strategy execution
- [x] Walk-forward validation
- [x] Monte Carlo simulation
- [x] Efficient frontier
- [x] All result tabs

### Chart Visibility
- [ ] Drawdown chart - NEEDS FIX
- [x] Equity curve
- [x] Monte Carlo
- [x] Walk-forward timeline
- [x] Efficient frontier
- [x] Risk parity
- [x] Correlation heatmap
- [x] Rolling metrics
```

---

## QUICK TESTING CHECKLIST

For rapid validation (20 minutes):

### Research Notebooks (5 min)
- [ ] Navigate to /research
- [ ] Wait for "Python Ready"
- [ ] Run sample code cell
- [ ] Verify chart output
- [ ] Create from template

### Broker Modal (5 min)
- [ ] Open broker modal
- [ ] Check all 4 brokers appear
- [ ] Verify form fields for each
- [ ] Close modal

### Backtest Deep Dive (10 min)
- [ ] Run 5-symbol backtest with Walk-Forward + Monte Carlo
- [ ] Check all result tabs render
- [ ] Verify Efficient Frontier tab appears
- [ ] **CRITICAL: Check drawdown chart visibility**
- [ ] Test colorblind mode on charts

---

## EXECUTION NOTES

- Take screenshots at each major step
- Use browser DevTools to check color contrast
- Test at 1920x1080 resolution
- Check console for errors throughout
- Note any loading spinners that last >3 seconds
- **Priority focus: Drawdown chart visibility fix**

**Expected Time:** 45-60 minutes for complete inspection
