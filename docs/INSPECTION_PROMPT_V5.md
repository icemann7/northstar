# NORTHSTAR Terminal - Real Data & Backtesting Inspection (v5)

**Last Updated:** January 27, 2026
**Context:** Post Multi-Provider Market Data Integration - Polygon.io (stocks), Binance (crypto), Yahoo/CoinGecko (fallbacks)

You are acting as a Senior Quantitative Finance Developer conducting a thorough inspection of the NORTHSTAR trading terminal. Your goal is to produce a professional inspection report with special focus on:
1. **Data Provider Integration** - Verifying Polygon, Binance, Yahoo, and CoinGecko providers work correctly
2. **Data Quality & Accuracy** - Confirming OHLCV data is accurate and properly formatted
3. **Backtesting Engine** - Testing all backtest features with real market data
4. **Fallback Behavior** - Ensuring graceful degradation when primary providers fail

---

## CURRENT STATE CONTEXT

### Multi-Provider Market Data Architecture

| Asset Type | Primary Provider | Fallback Provider | Configuration |
|------------|------------------|-------------------|---------------|
| Stocks | Polygon.io | Yahoo Finance | `VITE_STOCK_MARKET_PROVIDER=polygon` |
| Crypto | Binance | CoinGecko | Always available (public API) |

**Key Files:**
- `src/services/marketData/index.js` - Provider factory and unified interface
- `src/services/marketData/config.js` - Provider configuration from env vars
- `src/services/marketData/providers/PolygonProvider.js` - Polygon.io implementation
- `src/services/marketData/providers/BinanceDataProvider.js` - Binance public API
- `src/services/marketData/providers/YahooProvider.js` - Yahoo Finance fallback
- `src/services/marketData/providers/CoinGeckoProvider.js` - CoinGecko fallback
- `src/services/historicalData.js` - Caching layer with IndexedDB
- `src/services/marketLookup.js` - Symbol search and live quotes

### Data Flow Priority
```
1. IndexedDB Cache (if not expired, 24-hour TTL)
   ↓
2. Local CSV Files (if available in /public/data/)
   ↓
3. Provider System:
   - Stocks: Polygon → Yahoo
   - Crypto: Binance → CoinGecko
   ↓
4. Cache result in IndexedDB
```

### Environment Variables Required
```bash
VITE_STOCK_MARKET_PROVIDER=polygon    # or 'yahoo' for default
VITE_POLYGON_API_KEY=your_key         # Required for Polygon
VITE_BINANCE_API_KEY=your_key         # Optional (public API works)
VITE_BINANCE_SECRET_KEY=your_secret   # Optional
VITE_BINANCE_TESTNET=false            # Use live Binance
```

### Rate Limits
| Provider | Limit | Interval | Notes |
|----------|-------|----------|-------|
| Polygon (Free) | 5/min | 12000ms | Basic tier |
| Polygon (Paid) | 100+/min | 600ms | Starter+ |
| Binance Public | 1200/min | 100ms | No auth needed |
| Yahoo Finance | ~100/min | 500ms | Unofficial |
| CoinGecko Free | 30/min | 1200ms | With/without key |

---

## PART 1: PROVIDER CONFIGURATION VERIFICATION (10 min)

### 1.1 Console Logging Verification

Open DevTools Console and look for initialization messages:

1. **Provider Config on App Load**
   - [ ] Console shows `[MarketData]` log messages
   - [ ] Verify active provider for stocks (Polygon or Yahoo)
   - [ ] Verify active provider for crypto (Binance or CoinGecko)

2. **Check Environment Variables**
   Open DevTools Console and type:
   ```javascript
   console.log({
     stockProvider: import.meta.env.VITE_STOCK_MARKET_PROVIDER,
     polygonKey: import.meta.env.VITE_POLYGON_API_KEY ? 'SET' : 'NOT SET',
     binanceKey: import.meta.env.VITE_BINANCE_API_KEY ? 'SET' : 'NOT SET',
     binanceTestnet: import.meta.env.VITE_BINANCE_TESTNET
   })
   ```
   - [ ] `stockProvider` shows 'polygon' or 'yahoo'
   - [ ] `polygonKey` shows 'SET' if using Polygon
   - [ ] `binanceTestnet` shows 'false' for live data

### 1.2 Provider Factory Test

In DevTools Console, test the provider factory:

```javascript
import('/src/services/marketData/index.js').then(m => {
  console.log('Active Providers:', m.getActiveProviders())
})
```

Expected output with Polygon configured:
```javascript
{
  stock: 'polygon',
  crypto: 'binance',
  stockFallback: 'yahoo',
  cryptoFallback: 'coingecko'
}
```

- [ ] Stock provider shows 'polygon' (if configured) or 'yahoo'
- [ ] Crypto provider shows 'binance'
- [ ] Fallback providers are correctly set

### 1.3 Vite Proxy Configuration

Check Network tab for proxy routes:

1. **Polygon API Proxy**
   - [ ] Requests to `/api/polygon/*` are proxied to `api.polygon.io`
   - [ ] No CORS errors in console

2. **Binance API Proxy**
   - [ ] Requests to `/api/binance/*` are proxied to `api.binance.com`
   - [ ] No CORS errors in console

3. **Yahoo API Proxy**
   - [ ] Requests to `/api/yahoo/*` work correctly
   - [ ] No CORS errors in console

4. **CoinGecko API Proxy**
   - [ ] Requests to `/api/coingecko/*` work correctly
   - [ ] No CORS errors in console

---

## PART 2: STOCK DATA TESTING (15 min)

### 2.1 Stock Symbol Search

Navigate to a page with symbol search (Dashboard or Watchlists):

1. **Polygon Symbol Search** (if configured)
   - [ ] Type "AAPL" in search
   - [ ] Results appear within 2 seconds
   - [ ] Results show symbol, name, exchange
   - [ ] Console shows `[MarketData] Searching via polygon`

2. **Yahoo Symbol Search** (fallback)
   - [ ] Search for "MSFT"
   - [ ] Results include company name
   - [ ] Results show type (EQUITY/ETF)

3. **Search Result Quality**
   - [ ] Search "Tesla" returns TSLA
   - [ ] Search "Microsoft" returns MSFT
   - [ ] Search "SPY" returns SPY ETF

### 2.2 Stock Historical Data

Navigate to Backtest page and test stock data loading:

1. **Single Stock Load (AAPL)**
   Set up backtest:
   - Symbol: AAPL
   - Date Range: 2024-01-01 to 2024-12-31
   - [ ] Click "Run Backtest" or similar
   - [ ] Console shows `[HistoricalData] Fetching AAPL from polygon` (or yahoo)
   - [ ] Data loads successfully
   - [ ] Chart displays OHLCV data

2. **Data Source Verification**
   In console, check the returned data:
   - [ ] `dataSource` field shows 'polygon' or 'yahoo'
   - [ ] `assetType` field shows 'stock'
   - [ ] `granularity` shows '1d'

3. **Data Quality Check**
   - [ ] Open prices are reasonable (not 0 or null)
   - [ ] High >= Open, Close, Low
   - [ ] Low <= Open, Close, High
   - [ ] Volume > 0 for most days
   - [ ] No gaps in trading days (except weekends/holidays)

4. **Multiple Stocks**
   Test with portfolio:
   - Symbols: AAPL, MSFT, GOOGL, AMZN
   - [ ] All symbols load successfully
   - [ ] Data aligned by date
   - [ ] Console shows batch fetching

### 2.3 Stock Quote Data

Test real-time quote fetching:

1. **Single Quote**
   - [ ] Load AAPL quote
   - [ ] Price displayed
   - [ ] Change and changePercent shown
   - [ ] Volume shown
   - [ ] Data source identified

2. **Quote Accuracy**
   Compare with external source (Google Finance, Yahoo):
   - [ ] Price within 1% of external source
   - [ ] Change direction matches (positive/negative)

---

## PART 3: CRYPTO DATA TESTING (15 min)

### 3.1 Crypto Symbol Search

1. **Binance Symbol Search**
   - [ ] Search for "BTC"
   - [ ] Results appear with USDT pairs (BTCUSDT)
   - [ ] Console shows Binance being used

2. **CoinGecko Symbol Mapping**
   - [ ] Search "bitcoin" works
   - [ ] Search "ethereum" works
   - [ ] Symbol to ID mapping works (BTC → bitcoin)

### 3.2 Crypto Historical Data

1. **Bitcoin Historical Data**
   Set up backtest:
   - Symbol: BTC (or BTCUSDT)
   - Date Range: 2024-01-01 to 2024-12-31
   - Asset Type: Crypto
   - [ ] Data loads successfully
   - [ ] Console shows `[HistoricalData] Fetching BTC from binance`
   - [ ] Chart displays correctly

2. **Data Source Verification**
   - [ ] `dataSource` shows 'binance' or 'coingecko'
   - [ ] `assetType` shows 'crypto'
   - [ ] Data includes 24/7 trading (weekends included)

3. **Crypto Data Quality**
   - [ ] Prices are in USD (not other currencies)
   - [ ] Volume in appropriate units
   - [ ] No suspicious spikes or drops

4. **Multiple Cryptos**
   Test with:
   - Symbols: BTC, ETH, SOL
   - [ ] All load successfully
   - [ ] Console shows batch processing

### 3.3 Crypto Quote Data

1. **Real-time Quote**
   - [ ] BTC quote shows current price
   - [ ] 24h change displayed
   - [ ] 24h volume displayed

2. **Quote Accuracy**
   Compare with CoinMarketCap or CoinGecko website:
   - [ ] Price within 2% of external source
   - [ ] Change direction matches

---

## PART 4: FALLBACK BEHAVIOR TESTING (10 min)

### 4.1 Simulate Provider Failure

Test fallback by temporarily breaking the primary provider:

1. **Stock Fallback Test**
   In DevTools Console:
   ```javascript
   // Temporarily disable Polygon
   localStorage.setItem('debug_disable_polygon', 'true')
   ```
   - [ ] Search for stock symbol
   - [ ] Console shows fallback to Yahoo
   - [ ] Data still loads successfully
   - [ ] Clear localStorage after test

2. **Crypto Fallback Test**
   ```javascript
   // Temporarily disable Binance
   localStorage.setItem('debug_disable_binance', 'true')
   ```
   - [ ] Search for crypto symbol
   - [ ] Console shows fallback to CoinGecko
   - [ ] Data still loads successfully
   - [ ] Clear localStorage after test

### 4.2 Rate Limit Handling

1. **Rapid Requests**
   - [ ] Make 5+ rapid symbol searches
   - [ ] No 429 (Too Many Requests) errors
   - [ ] Rate limiting in provider is working
   - [ ] Requests are queued appropriately

2. **Error Recovery**
   - [ ] After a failed request, retry works
   - [ ] Error messages are user-friendly
   - [ ] No infinite retry loops

---

## PART 5: CACHING LAYER TESTING (10 min)

### 5.1 IndexedDB Cache

Open DevTools > Application > IndexedDB:

1. **Cache Database**
   - [ ] `northstar-historical` database exists
   - [ ] `ohlcv` object store exists
   - [ ] Entries have `cacheKey`, `lastUpdated` fields

2. **Cache Hit Test**
   Load AAPL historical data twice:
   - [ ] First load: Console shows API call
   - [ ] Second load: Console shows `Loaded from cache`
   - [ ] Second load is significantly faster

3. **Cache Key Format**
   - [ ] Keys follow pattern: `{assetType}:{symbol}:{startDate}:{endDate}`
   - [ ] Example: `stock:AAPL:2024-01-01:2024-12-31`

### 5.2 Cache Expiration

1. **TTL Verification**
   - [ ] Cache entries have `lastUpdated` timestamp
   - [ ] Default TTL is 24 hours (86,400,000 ms)
   - [ ] Expired entries are refreshed

2. **Force Refresh**
   Test force refresh functionality:
   - [ ] Option to bypass cache exists
   - [ ] Force refresh fetches fresh data
   - [ ] New data replaces old cache entry

### 5.3 Cache Statistics

In Console:
```javascript
import('/src/services/historicalData.js').then(m => {
  m.getCacheStats().then(console.log)
})
```
- [ ] Returns `entriesCount`
- [ ] Returns `activeProviders`
- [ ] No errors

---

## PART 6: BACKTESTING ENGINE TESTING (25 min)

### 6.1 Basic Backtest Execution

Navigate to `/backtest`:

1. **Page Load**
   - [ ] Backtest page loads without errors
   - [ ] Strategy configuration panel visible
   - [ ] Date range selector available
   - [ ] Symbol input available

2. **Simple Moving Average Strategy**
   Configure:
   - Symbol: AAPL
   - Date Range: 2023-01-01 to 2024-12-31
   - Strategy: SMA Crossover (or similar)
   - Short Period: 10
   - Long Period: 50
   - [ ] Click "Run Backtest"
   - [ ] Progress indicator shows
   - [ ] Results display after completion

### 6.2 Backtest Results Verification

After running a backtest:

1. **Performance Metrics**
   - [ ] Total Return % displayed
   - [ ] Annualized Return % calculated
   - [ ] Sharpe Ratio displayed
   - [ ] Sortino Ratio displayed
   - [ ] Max Drawdown % displayed
   - [ ] Win Rate % displayed
   - [ ] Profit Factor displayed
   - [ ] Total Trades count shown

2. **Equity Curve**
   - [ ] Chart renders correctly
   - [ ] Starting equity visible
   - [ ] Ending equity visible
   - [ ] Drawdown periods visible (if any)

3. **Trade List**
   - [ ] Individual trades listed
   - [ ] Entry date/price shown
   - [ ] Exit date/price shown
   - [ ] P&L for each trade
   - [ ] Trade duration

4. **Benchmark Comparison**
   - [ ] Buy & Hold comparison shown
   - [ ] Strategy vs Benchmark clearly displayed

### 6.3 Position Sizing Methods

Test different position sizing:

1. **Fixed Percent**
   - [ ] Configure 10% per trade
   - [ ] Verify position sizes are ~10% of equity

2. **Kelly Criterion**
   - [ ] Enable Kelly sizing
   - [ ] Verify positions scale with edge

3. **Fixed Fractional**
   - [ ] Configure 2% risk per trade
   - [ ] Verify stop loss determines size

4. **Volatility-Based**
   - [ ] Enable ATR-based sizing
   - [ ] Higher volatility = smaller positions

5. **Equal Weight**
   - [ ] Test with portfolio
   - [ ] Each position equally weighted

### 6.4 Slippage Models

Test slippage configurations:

1. **Percentage Slippage**
   - [ ] Configure 0.1% slippage
   - [ ] Entry/exit prices reflect slippage
   - [ ] Results slightly worse than 0% slippage

2. **Fixed Slippage**
   - [ ] Configure $0.05 per share
   - [ ] Applied to all trades

3. **Volume-Based Slippage**
   - [ ] Enable volume impact model
   - [ ] Large orders have more slippage

4. **Bid-Ask Spread**
   - [ ] Configure spread-based slippage
   - [ ] Realistic market friction

### 6.5 Margin Account Types

Test different account configurations:

1. **Cash Account**
   - [ ] No leverage available
   - [ ] Can't short sell
   - [ ] Settlement delays apply

2. **Reg T Margin**
   - [ ] 2:1 leverage for stocks
   - [ ] Margin calls calculated

3. **Portfolio Margin**
   - [ ] Higher leverage available
   - [ ] Risk-based margin

4. **Crypto Account**
   - [ ] Appropriate leverage for crypto
   - [ ] 24/7 trading

### 6.6 Advanced Backtest Features

1. **Walk-Forward Analysis**
   - [ ] In-sample/out-of-sample splits
   - [ ] Rolling optimization windows
   - [ ] Results for each period

2. **Monte Carlo Simulation**
   - [ ] Enable Monte Carlo
   - [ ] Multiple iterations run
   - [ ] Confidence intervals shown
   - [ ] Distribution charts

3. **Factor Analysis**
   - [ ] Factor exposure calculated
   - [ ] Attribution analysis
   - [ ] Risk decomposition

### 6.7 Multi-Asset Backtest

Test portfolio backtesting:

1. **Stock Portfolio**
   - Symbols: AAPL, MSFT, GOOGL, AMZN
   - [ ] All symbols load
   - [ ] Correlation matrix calculated
   - [ ] Portfolio metrics shown

2. **Crypto Portfolio**
   - Symbols: BTC, ETH, SOL
   - [ ] All symbols load
   - [ ] Results displayed correctly

3. **Mixed Portfolio** (if supported)
   - Stocks + Crypto
   - [ ] Both asset types handled
   - [ ] Proper weighting applied

---

## PART 7: DATA ACCURACY VERIFICATION (10 min)

### 7.1 Cross-Reference Stock Data

Compare AAPL data with known values:

1. **Historical Price Check**
   Pick a specific date (e.g., 2024-06-03):
   - [ ] Compare Open with Yahoo Finance historical
   - [ ] Compare Close with Yahoo Finance historical
   - [ ] Prices within 0.5% tolerance

2. **Adjusted Close Verification**
   - [ ] Adjusted close accounts for splits
   - [ ] Dividends reflected in adjusted price

### 7.2 Cross-Reference Crypto Data

Compare BTC data with known values:

1. **Historical Price Check**
   Pick a specific date:
   - [ ] Compare with CoinGecko historical
   - [ ] Prices within 2% tolerance (crypto varies more)

2. **Volume Verification**
   - [ ] Volume in reasonable range
   - [ ] Matches external sources approximately

### 7.3 Date Range Edge Cases

1. **Weekend Dates**
   - [ ] Stock data skips weekends correctly
   - [ ] Crypto data includes weekends

2. **Market Holidays**
   - [ ] Stock data skips holidays (e.g., July 4)
   - [ ] No null/undefined prices on holidays

3. **Recent Data**
   - [ ] Today's data available (if market open)
   - [ ] Yesterday's data available
   - [ ] Data freshness within 24 hours

---

## PART 8: ERROR HANDLING TESTING (10 min)

### 8.1 Invalid Symbol Handling

1. **Nonexistent Stock Symbol**
   - [ ] Search for "XYZABC123"
   - [ ] Appropriate error message shown
   - [ ] No crash or infinite loading

2. **Nonexistent Crypto Symbol**
   - [ ] Search for "FAKECOIN"
   - [ ] Error handled gracefully
   - [ ] User-friendly message

### 8.2 Invalid Date Ranges

1. **Future Dates**
   - [ ] Set end date to 2030-01-01
   - [ ] Appropriate warning or adjustment

2. **Start After End**
   - [ ] Set start date after end date
   - [ ] Validation error shown

3. **Very Old Dates**
   - [ ] Request data from 1990
   - [ ] Provider limitation message if applicable

### 8.3 Network Error Handling

1. **Offline Mode**
   - [ ] Set network to offline in DevTools
   - [ ] Cached data still works
   - [ ] Error message for uncached symbols

2. **Slow Network**
   - [ ] Throttle to Slow 3G
   - [ ] Loading indicators shown
   - [ ] Requests don't timeout prematurely

---

## PART 9: PERFORMANCE TESTING (10 min)

### 9.1 Load Times

Measure with DevTools Performance tab:

| Operation | Cold Cache | Warm Cache | Target |
|-----------|------------|------------|--------|
| Single stock historical | | | <3s |
| Single crypto historical | | | <3s |
| Portfolio (5 stocks) | | | <10s |
| Symbol search | | | <2s |
| Quote refresh | | | <1s |

### 9.2 Memory Usage

1. **Large Date Range**
   - [ ] Load 5 years of data
   - [ ] Memory doesn't grow excessively
   - [ ] No memory leaks on repeated loads

2. **Multiple Symbols**
   - [ ] Load 10+ symbols
   - [ ] Performance remains acceptable
   - [ ] UI remains responsive

### 9.3 Console Errors

Throughout all testing:

- [ ] No JavaScript errors in console
- [ ] No 4xx or 5xx network errors (except handled ones)
- [ ] No deprecation warnings affecting functionality
- [ ] No memory warnings

---

## INSPECTION REPORT TEMPLATE

```markdown
# NORTHSTAR Terminal Data Integration Report (v5)

Date: [Current Date]
Inspector: Claude (Quantitative Finance Expert)
Version: Post Multi-Provider Market Data Integration

## Executive Summary

[2-3 paragraph summary highlighting:]
- Provider integration status (Polygon, Binance working)
- Data quality assessment
- Backtesting engine reliability
- Critical issues found

## 1. Provider Integration Assessment

### 1.1 Polygon.io (Stocks)
- Status: Working/Partially Working/Not Configured
- API Key: Configured/Missing
- Rate Limit Handling: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 1.2 Binance (Crypto)
- Status: Working/Partially Working/Failing
- Testnet Mode: Disabled (Live)
- Rate Limit Handling: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 1.3 Yahoo Finance (Fallback)
- Status: Working/Failing
- Fallback Trigger: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 1.4 CoinGecko (Fallback)
- Status: Working/Failing
- Symbol Mapping: Pass/Fail
- Issues Found: [...]
- Score: X/10

## 2. Data Quality Assessment

### 2.1 Stock Data
- OHLCV Integrity: Pass/Fail
- Adjusted Close: Pass/Fail
- Date Alignment: Pass/Fail
- Accuracy vs External: X%
- Score: X/10

### 2.2 Crypto Data
- OHLCV Integrity: Pass/Fail
- 24/7 Coverage: Pass/Fail
- Accuracy vs External: X%
- Score: X/10

### 2.3 Caching Layer
- IndexedDB: Working/Failing
- Cache Hits: Pass/Fail
- TTL Expiration: Pass/Fail
- Score: X/10

## 3. Backtesting Engine Assessment

### 3.1 Basic Execution
- Strategy Runs: Pass/Fail
- Metrics Calculated: Pass/Fail
- Equity Curve: Pass/Fail
- Score: X/10

### 3.2 Position Sizing
| Method | Status |
|--------|--------|
| Fixed Percent | Pass/Fail |
| Kelly Criterion | Pass/Fail |
| Fixed Fractional | Pass/Fail |
| Volatility-Based | Pass/Fail |
| Equal Weight | Pass/Fail |

### 3.3 Slippage Models
| Model | Status |
|-------|--------|
| Percentage | Pass/Fail |
| Fixed | Pass/Fail |
| Volume-Based | Pass/Fail |
| Bid-Ask Spread | Pass/Fail |

### 3.4 Advanced Features
- Walk-Forward: Pass/Fail
- Monte Carlo: Pass/Fail
- Factor Analysis: Pass/Fail
- Score: X/10

## 4. Fallback & Error Handling

### 4.1 Provider Fallback
- Stock Fallback (Polygon → Yahoo): Pass/Fail
- Crypto Fallback (Binance → CoinGecko): Pass/Fail
- Score: X/10

### 4.2 Error Handling
- Invalid Symbols: Pass/Fail
- Invalid Dates: Pass/Fail
- Network Errors: Pass/Fail
- Score: X/10

## 5. Performance

### 5.1 Load Times
| Operation | Time | Status |
|-----------|------|--------|
| Stock Historical | Xs | Pass/Fail |
| Crypto Historical | Xs | Pass/Fail |
| Symbol Search | Xs | Pass/Fail |
| Backtest Execution | Xs | Pass/Fail |

### 5.2 Resource Usage
- Memory: Acceptable/High/Critical
- Network Efficiency: Good/Needs Improvement
- Score: X/10

## 6. Critical Issues

### 6.1 Blockers
1. [...]

### 6.2 High Priority
1. [...]

### 6.3 Medium Priority
1. [...]

## 7. Recommendations

### 7.1 Immediate Actions
1. [...]

### 7.2 Future Improvements
1. Real-time WebSocket data for quotes
2. Options data integration
3. Longer historical data for crypto
4. [...]

## Appendix: Test Results Summary

### Provider Tests
- [ ] Polygon stock search
- [ ] Polygon historical data
- [ ] Polygon quote
- [ ] Binance crypto search
- [ ] Binance historical data
- [ ] Binance quote
- [ ] Yahoo fallback
- [ ] CoinGecko fallback

### Backtest Tests
- [ ] SMA crossover strategy
- [ ] Position sizing methods
- [ ] Slippage models
- [ ] Multi-asset portfolio
- [ ] Walk-forward analysis
- [ ] Monte Carlo simulation

### Data Quality Tests
- [ ] Stock OHLCV integrity
- [ ] Crypto OHLCV integrity
- [ ] Cross-reference accuracy
- [ ] Date range handling
- [ ] Cache functionality
```

---

## QUICK TESTING CHECKLIST (15 min)

For rapid validation of data integration:

### Provider Config (3 min)
- [ ] Check console for active providers
- [ ] Verify Polygon configured (if using)
- [ ] Verify Binance testnet=false

### Stock Data (4 min)
- [ ] Search "AAPL" - results appear
- [ ] Load AAPL historical (2024)
- [ ] Console shows 'polygon' or 'yahoo' source
- [ ] Data displays in chart

### Crypto Data (4 min)
- [ ] Search "BTC" - results appear
- [ ] Load BTC historical (2024)
- [ ] Console shows 'binance' source
- [ ] Data displays in chart

### Backtest (4 min)
- [ ] Configure simple strategy
- [ ] Run backtest on AAPL
- [ ] Results display correctly
- [ ] Metrics look reasonable

---

## EXECUTION NOTES

- Keep DevTools Console open throughout testing
- Monitor Network tab for API calls
- Check IndexedDB in Application tab for caching
- Test with both stocks and crypto
- Verify data against external sources (Yahoo Finance, CoinGecko)
- Test fallback by temporarily disabling primary provider
- Run backtests with different configurations
- **Priority focus: Data accuracy, Provider fallback, Backtest reliability**

**Expected Time:** 90-120 minutes for complete inspection
