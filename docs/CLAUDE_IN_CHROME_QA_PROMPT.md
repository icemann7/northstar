# NORTHSTAR-v2 Comprehensive Frontend QA Testing Prompt

## For Claude in Chrome Browser Automation

---

## MISSION

You are conducting a comprehensive quality assurance audit of NORTHSTAR-v2, a professional fintech trading terminal. Your objective is to systematically navigate every page, test every feature, verify every interaction, and document all findings including bugs, missing features, UI issues, and areas needing improvement.

**App URL:** `http://localhost:5173` (or production URL if deployed)

**Documentation Output:** Create a detailed report organized by page/feature with:
- ✅ Working features
- ❌ Broken/missing features
- ⚠️ Partial implementations or UX issues
- 📝 Recommendations for improvement

---

## PHASE 1: INITIAL LOAD & GLOBAL ELEMENTS

### 1.1 Application Bootstrap
1. Navigate to the app root URL
2. Take a screenshot of initial load
3. Verify:
   - [ ] App loads without console errors
   - [ ] No blank white screen
   - [ ] Loading spinner appears briefly (lazy loading)
   - [ ] Dashboard renders as default route

### 1.2 Layout Structure Verification
1. Identify and document the layout:
   - [ ] **Sidebar** (left) - Should show navigation with 11 items
   - [ ] **Header** (top) - Should show breadcrumb, market status, search, user profile
   - [ ] **Main content area** - Should fill remaining space
2. Take screenshot of full layout
3. Check sidebar items exist:
   - Dashboard, For You, Watchlists, News, Backtest, Research, Options, Paper Trading, Social Strategies, Notifications, Profile

### 1.3 Sidebar Functionality
1. Click each navigation item and verify route changes
2. Test sidebar collapse/expand:
   - Find collapse toggle button
   - Click to collapse - sidebar should shrink to ~64px with only icons
   - Click to expand - sidebar should return to ~240px with text labels
3. Refresh page - verify collapse state persists
4. Document any navigation items that fail to load their pages

### 1.4 Header Elements
1. Verify breadcrumb shows "northstar / [Current Page]"
2. Check market status indicator:
   - Should show "Markets Open" or "Markets Closed" based on time
   - Green dot = open, gray = closed
   - Market hours: Mon-Fri 9:30 AM - 4:00 PM EST
3. Test keyboard shortcut ⌘K (Mac) or Ctrl+K (Windows):
   - Should open Command Palette modal
   - Should have search input
   - Should show navigation options
   - Press Escape to close
4. Click "Quick Trade" button - should navigate to /paper-trading
5. Check notification bell icon - note if badge with count appears
6. Click user profile area:
   - If signed out: Should show "Sign In" button
   - If signed in: Should show dropdown with user info

---

## PHASE 2: DASHBOARD PAGE (/dashboard)

### 2.1 Dashboard Load
1. Navigate to /dashboard
2. Take full-page screenshot
3. Identify all widgets/cards present:
   - [ ] QuickStats (full-width metrics bar)
   - [ ] MarketOverview (major indices)
   - [ ] Stock Watchlist card
   - [ ] Crypto Watchlist card
   - [ ] News card (sidebar)

### 2.2 QuickStats Widget
1. Locate the QuickStats component (usually top, full-width)
2. Document what metrics are displayed:
   - Expected: Portfolio value, Daily P&L, Win rate, Trade count
3. Verify numbers are real values (not NaN, undefined, or placeholder text)
4. Note if any metrics are missing or show errors

### 2.3 MarketOverview Widget
1. Find the MarketOverview section
2. Verify major indices displayed:
   - [ ] S&P 500 (SPY or ^GSPC)
   - [ ] NASDAQ (QQQ or ^IXIC)
   - [ ] Dow Jones (DIA or ^DJI)
3. Check each shows:
   - Current price
   - Change amount and percentage
   - Trend indicator (up/down arrow, green/red color)
4. Note if data appears stale or shows loading state

### 2.4 Stock Watchlist Card
1. Locate Stock Watchlist card
2. Verify default stocks displayed (should include AAPL, MSFT, GOOGL, NVDA, TSLA if empty)
3. For each stock, verify columns:
   - [ ] Symbol/Name
   - [ ] Current Price (should be valid number with $)
   - [ ] 24h Change (% with color coding)
   - [ ] Volume (compact format: K, M, B)
   - [ ] Market Cap (compact format)
4. Click on a stock row:
   - Should navigate to /asset/[SYMBOL]?type=stock
   - Use browser back to return
5. Look for remove/star button - test if it removes from list

### 2.5 Crypto Watchlist Card
1. Locate Crypto Watchlist card
2. Verify default cryptos displayed (should include BTC, ETH, SOL if empty)
3. Verify same column structure as stocks
4. Click on a crypto row:
   - Should navigate to /asset/[SYMBOL]?type=crypto
5. Test remove functionality

### 2.6 News Card
1. Locate News sidebar/card
2. Verify 5-10 recent articles displayed
3. Each article should show:
   - Headline/title
   - Source badge
   - Timestamp
4. Click "Read More" or article link:
   - Should open in new tab (external link)
5. Note if news is empty or shows "No news available"

### 2.7 Real-Time Updates
1. Stay on dashboard for 2-3 minutes
2. Observe if prices update automatically
3. Look for "Last updated" timestamp if present
4. Check for any refresh button and test it

---

## PHASE 3: WATCHLISTS PAGE (/watchlists)

### 3.1 Page Load
1. Navigate to /watchlists via sidebar
2. Take screenshot
3. Identify sections:
   - [ ] Market Lookup (search section)
   - [ ] Watchlist tabs (Stocks / Crypto)
   - [ ] Watchlist table

### 3.2 Market Lookup - Stock Search
1. Find the search input in Market Lookup section
2. Ensure "Stocks" tab is selected
3. Type "A" (single character):
   - Should NOT trigger search yet
   - May show "Type 2+ characters" hint
4. Type "AAPL":
   - Should show loading spinner
   - Should display search results
5. Verify each result shows:
   - Symbol
   - Company name
   - Price
   - Change %
   - "Add" button
6. Click "Add" on a stock not in watchlist:
   - Button should change to "Added" or show checkmark
   - Stock should appear in watchlist table below
7. Search for already-added stock:
   - Should show "Added" state immediately
8. Clear search - should show default popular stocks list

### 3.3 Market Lookup - Crypto Search
1. Click "Crypto" tab in Market Lookup
2. Type "bitcoin" or "BTC":
   - Should search crypto database
   - Results should show crypto assets
3. Click "Add" on a crypto
4. Verify it appears in Crypto watchlist tab

### 3.4 Watchlist Management - Stocks Tab
1. Click "Stocks" tab in watchlist section
2. Count badge should show number of stocks (e.g., "Stocks (5)")
3. Verify table columns:
   - Asset (symbol + name)
   - Price
   - 24h Change (with color and arrow)
   - Volume
   - Market Cap
   - Remove button (star or X icon)
4. Test search/filter within watchlist:
   - Type in filter input
   - Should filter current watchlist items
5. Click Refresh button:
   - Should show loading state
   - Prices should update
   - "Last updated" timestamp should update
6. Click a row:
   - Should navigate to asset detail page
7. Click remove button on one stock:
   - Should remove from list immediately
   - May show confirmation dialog

### 3.5 Watchlist Management - Crypto Tab
1. Switch to "Crypto" tab
2. Repeat same tests as stocks:
   - Verify columns
   - Test filter
   - Test refresh
   - Test row click navigation
   - Test remove

### 3.6 Data Persistence
1. Note current watchlist contents
2. Refresh the page (F5 or Ctrl+R)
3. Verify watchlist contents persist
4. Check browser localStorage for keys:
   - `northstar_watchlist_stocks`
   - `northstar_watchlist_crypto`

---

## PHASE 4: NEWS PAGE (/news)

### 4.1 Page Load
1. Navigate to /news
2. Take screenshot
3. Identify elements:
   - [ ] Category filter tabs (All, Stocks, Crypto, Economy)
   - [ ] Search input
   - [ ] News cards list
   - [ ] Provider badges (NewsAPI, Finnhub)
   - [ ] Refresh button

### 4.2 News Display
1. Verify news cards are displayed (if providers configured)
2. Each card should show:
   - Source badge
   - Provider indicator
   - Timestamp with clock icon
   - Title (should be clickable)
   - Summary (may be truncated)
   - Tags (color-coded chips)
   - "Read More" link
3. If no news: Check for message about adding API keys
   - Should mention VITE_NEWSAPI_KEY or VITE_FINNHUB_API_KEY

### 4.3 Category Filtering
1. Click "Stocks" category:
   - Should filter to stock-related news only
   - Count should update
2. Click "Crypto" category:
   - Should filter to crypto-related news
3. Click "Economy" category:
   - Should filter to economy news
4. Click "All News":
   - Should show all articles again

### 4.4 Search Functionality
1. Type a keyword in search (e.g., "Apple" or "Bitcoin")
2. Results should filter to matching articles
3. Search should check title, summary, and tags
4. Clear search to restore full list

### 4.5 Card Expansion
1. Click on a news card title or expand button
2. Summary should expand to show full text
3. Click again to collapse
4. Verify only one card expands at a time (or multiple allowed)

### 4.6 External Links
1. Click "Read More" on an article
2. Should open original article in new tab
3. Verify link has rel="noopener noreferrer" (security)

### 4.7 Provider Status
1. Check provider badges/indicators
2. Note which providers are active (green) vs inactive (gray)
3. Click refresh button:
   - Should show loading spinner
   - Should fetch fresh news

---

## PHASE 5: FOR YOU PAGE (/for-you)

### 5.1 Page Load
1. Navigate to /for-you
2. Take screenshot
3. Identify elements:
   - [ ] Create action buttons (Post, Poll)
   - [ ] Refresh button
   - [ ] Feed items list

### 5.2 Feed Content Types
1. Scroll through feed and identify content types:
   - [ ] FeedPost - User posts with like button
   - [ ] FeedPoll - Polls with voting options
   - [ ] FeedNews - News article cards
   - [ ] FeedStrategy - Trading strategy cards
   - [ ] FeedAlert - Alert notifications
   - [ ] FeedChart - Chart visualizations
2. Document which types are present
3. Note if feed is empty (should show prompt to add watchlist items)

### 5.3 Create Post
1. Click "Post" button
2. CreatePostModal should open
3. Verify modal contains:
   - Text input area
   - Submit button
   - Cancel/close button
4. Type a test post message
5. Submit the post
6. Verify post appears in feed
7. Close modal

### 5.4 Create Poll
1. Click "Poll" button
2. CreatePollModal should open
3. Verify modal contains:
   - Question input
   - Option inputs (at least 2)
   - Add option button
   - Submit button
4. Create a test poll
5. Submit and verify it appears in feed

### 5.5 Feed Interactions
1. Find a FeedPost with like button
2. Click like - should toggle like state
3. Like count should update
4. Find a FeedPoll
5. Click a voting option
6. Vote should register and show results
7. Should not allow voting twice

### 5.6 Feed Refresh
1. Click refresh button
2. Should show loading spinner
3. Feed should reload with fresh content

### 5.7 Empty/Error States
1. If feed empty: Verify helpful message with link to watchlist
2. If error: Verify retry button appears

---

## PHASE 6: BACKTEST PAGE (/backtest)

### 6.1 Page Load
1. Navigate to /backtest
2. Take screenshot - this is a complex page
3. Identify main sections/tabs:
   - [ ] Strategy selection/builder
   - [ ] Data configuration
   - [ ] Settings
   - [ ] Optimization
   - [ ] Results

### 6.2 Strategy Selection
1. Look for strategy dropdown or selection area
2. Verify pre-built strategies available:
   - RSI Momentum
   - MA Crossover (Moving Average)
   - Breakout
   - Mean Reversion
   - Trend Following
3. Select "MA Crossover" or similar simple strategy
4. Check if strategy parameters are editable

### 6.3 StrategyBuilder (if present)
1. Look for "Create Custom" or "Visual Builder" option
2. If StrategyBuilder component exists:
   - Check for condition blocks
   - Check for logic connectors (AND/OR)
   - Check for indicator selection
   - Test drag-and-drop if available
3. Look for code editor option for custom strategies

### 6.4 Data Configuration
1. Find asset selection area
2. Test stock search/selection
3. Test crypto search/selection
4. Verify date range picker:
   - Start date input
   - End date input
   - Preset ranges (1Y, 5Y, All)
5. Find benchmark selector (SPY, QQQ, BTC, etc.)

### 6.5 Settings Configuration
1. Locate settings section
2. Verify configurable options:
   - [ ] Initial capital
   - [ ] Transaction costs / commissions
   - [ ] Slippage model (fixed, percentage)
   - [ ] Position sizing (fixed %, Kelly, volatility-based)
3. Adjust some settings and note if values save

### 6.6 Run Backtest
1. With a strategy and data selected, find "Run Backtest" button
2. Click to execute
3. Observe:
   - [ ] Loading/progress indicator appears
   - [ ] UI remains responsive
   - [ ] Results populate after completion
4. Note execution time

### 6.7 Results Analysis
1. After backtest completes, examine results:
2. **Performance Metrics** (verify each shows valid number):
   - [ ] Total Return (% and $)
   - [ ] Annualized Return (%)
   - [ ] Cumulative Profit ($)
   - [ ] Sharpe Ratio (should be number, can be negative)
   - [ ] Sortino Ratio
   - [ ] Max Drawdown (% with date range)
   - [ ] Win Rate (%)
   - [ ] Profit Factor
   - [ ] Total Trades count
   - [ ] Best Trade / Worst Trade
   - [ ] Average Trade P&L
3. **Benchmark Comparison**:
   - Strategy vs benchmark returns
   - Alpha/Beta if shown

### 6.8 Charts & Visualizations
1. **Equity Curve Chart**:
   - [ ] Displays portfolio value over time
   - [ ] Shows benchmark overlay (if selected)
   - [ ] Interactive (hover for values)
   - [ ] Zoom/pan works
2. **Drawdown Chart**:
   - [ ] Shows drawdown from peak
   - [ ] Red shading for drawdown periods
3. **Trade Markers** (if on price chart):
   - [ ] Buy signals marked
   - [ ] Sell signals marked
4. **Additional Charts** (check if present):
   - [ ] CandlestickChart
   - [ ] MonteCarloFanChart
   - [ ] WalkForwardTimeline
   - [ ] CorrelationHeatmap
   - [ ] RollingMetricsChart

### 6.9 Trade Log
1. Find trade log/history section
2. Verify columns:
   - Date/Time
   - Symbol
   - Side (Buy/Sell)
   - Quantity
   - Price
   - P&L
3. Check pagination if many trades
4. Check sorting functionality

### 6.10 Optimization (if available)
1. Find optimization tab/section
2. Check for:
   - Parameter range inputs
   - Objective function selector (Sharpe, Returns, etc.)
   - "Run Optimization" button
3. If possible, run a quick optimization
4. Verify results table shows parameter combinations and metrics
5. Check if best parameters are highlighted

### 6.11 Export Functionality
1. Find export buttons/menu
2. Test each export type:
   - [ ] Trade Log CSV - downloads CSV file
   - [ ] Equity Curve CSV - downloads CSV file
   - [ ] Metrics Summary - downloads PDF or CSV
   - [ ] Full Report PDF - downloads comprehensive PDF
   - [ ] Monte Carlo Results (if available)
   - [ ] Optimization Results (if available)
3. Open downloaded files and verify data integrity

---

## PHASE 7: PAPER TRADING PAGE (/paper-trading)

### 7.1 Page Load
1. Navigate to /paper-trading
2. Take screenshot
3. Identify elements:
   - [ ] Create session button/form
   - [ ] Session list
   - [ ] Session details view
   - [ ] Broker connection option

### 7.2 Session Creation
1. Find "Create Session" or "New Session" button
2. Fill in session form:
   - Session name (e.g., "Test Session 1")
   - Starting capital (e.g., 100000)
   - Symbols to trade (e.g., AAPL, MSFT)
3. Submit to create session
4. Verify session appears in list

### 7.3 Session List
1. Check session list displays:
   - Session name
   - Status badge (IDLE, ACTIVE, PAUSED, STOPPED)
   - Initial capital
   - Current value / P&L
2. Verify multiple sessions can be created

### 7.4 Session Controls
1. Select a session
2. Find control buttons:
   - [ ] Play/Start button
   - [ ] Pause button
   - [ ] Stop button
   - [ ] Delete button
3. Test Play:
   - Status should change to ACTIVE
   - Session should start tracking
4. Test Pause:
   - Status should change to PAUSED
5. Test Stop:
   - Status should change to STOPPED
   - Should prompt confirmation
6. Test Delete:
   - Should prompt confirmation
   - Session should be removed from list

### 7.5 Session Details
1. With an ACTIVE session, view details:
   - [ ] Holdings table (symbol, shares, avg cost, current value, P&L)
   - [ ] Cash balance
   - [ ] Total portfolio value
   - [ ] Unrealized P&L
   - [ ] Realized P&L
   - [ ] Trade count

### 7.6 Order Placement (if available)
1. Look for order entry form
2. If present:
   - Select symbol
   - Choose Buy or Sell
   - Enter quantity
   - Submit order
3. Verify order executes and holdings update
4. Check trade history shows new trade

### 7.7 Broker Integration
1. Look for "Connect Broker" button or BrokerConnectionModal
2. If present, click to open modal
3. Check available brokers:
   - Alpaca
   - Interactive Brokers (IBKR)
   - Coinbase
4. Note connection flow (OAuth, API keys, etc.)
5. DO NOT enter real credentials - just document the flow

### 7.8 Real-Time Updates
1. With ACTIVE session, observe:
   - Prices updating (every ~30 seconds)
   - P&L recalculating
   - Timestamps updating

---

## PHASE 8: SOCIAL STRATEGIES PAGE (/social)

### 8.1 Page Load
1. Navigate to /social
2. Take screenshot
3. Identify tabs/sections:
   - [ ] Discover tab (strategy browser)
   - [ ] Leaderboard
   - [ ] Copying tab (if authenticated)

### 8.2 Strategy Discovery
1. Find StrategyBrowser component
2. Browse available strategies
3. Each strategy card should show:
   - Strategy name
   - Author/creator
   - Return %
   - Win rate
   - Copy button
4. Test any filter/search functionality
5. Test sorting options (by return, popularity, etc.)

### 8.3 Leaderboard
1. Find leaderboard section
2. Verify it shows top traders:
   - Rank
   - Trader name/avatar
   - Performance metric
   - Follower count
3. Check if "Follow" button is available

### 8.4 Copy Trading (if authenticated)
1. Click "Copy" on a strategy
2. CopyTradingModal should open
3. Check configuration options:
   - Risk level / allocation
   - Position sizing
   - Max loss limit
   - Max profit target
4. Note if you can start copying (may require auth)
5. Close modal

### 8.5 Copying Tab
1. If authenticated, check Copying tab
2. Should show:
   - Active copy trades with live P&L
   - Copy history
   - Total P&L from all copies
   - Stop copy button for each

### 8.6 Non-Authenticated State
1. If not signed in:
   - Check for "Coming Soon" or preview features list
   - Look for email notify signup
   - Test email submission if present

---

## PHASE 9: ALERTS/NOTIFICATIONS PAGE (/notifications)

### 9.1 Page Load
1. Navigate to /notifications (or /alerts)
2. Take screenshot
3. Identify AlertManager component

### 9.2 Alert Creation
1. Find "Create Alert" or "Add Alert" button
2. Check alert creation form:
   - [ ] Symbol search/input
   - [ ] Condition type (above, below, change %)
   - [ ] Threshold value input
   - [ ] Notification method (in-app, email, SMS)
3. Create a test alert:
   - Symbol: AAPL
   - Condition: Price above
   - Value: 999999 (won't trigger)
4. Verify alert appears in list

### 9.3 Alert List
1. Check active alerts display:
   - Symbol
   - Condition description
   - Current status (active, triggered)
   - Created date
2. Find edit button - test editing an alert
3. Find delete button - test deleting (with confirmation)

### 9.4 Alert History
1. Look for alert history/log section
2. If alerts have triggered, check history shows:
   - Trigger time
   - Condition that was met
   - Price at trigger

---

## PHASE 10: OPTIONS ANALYSIS PAGE (/options)

### 10.1 Page Load
1. Navigate to /options
2. Take screenshot
3. Identify main components:
   - [ ] Symbol search
   - [ ] Options chain table
   - [ ] Greeks calculator
   - [ ] Position builder
   - [ ] P&L diagram

### 10.2 Symbol Selection
1. Find symbol input
2. Type a symbol (e.g., "AAPL" or "SPY")
3. Submit or search
4. Verify:
   - Underlying price loads
   - Expiration dates populate

### 10.3 Options Chain
1. Select an expiration date
2. Options chain table should display:
   - Calls on one side, Puts on other
   - Strike prices in middle
   - For each option: Bid, Ask, IV, Greeks, Volume, OI
3. Scroll through strikes
4. Check if ITM/OTM strikes are color-coded

### 10.4 Greeks Display
1. Find Greeks section (may be separate panel)
2. Verify Greek values displayed:
   - [ ] Delta
   - [ ] Gamma
   - [ ] Vega
   - [ ] Theta
   - [ ] Rho (optional)
3. Check if Greeks update when selecting different strikes

### 10.5 Position Builder
1. Find "Add Leg" or position builder
2. Add a call option leg:
   - Type: Call
   - Side: Buy
   - Strike: ATM
   - Quantity: 1
3. Add a put option leg
4. Verify combined Greeks display (GreeksSummary)
5. Test removing a leg
6. Test "Clear All"

### 10.6 P&L Diagram
1. With position built, find PnLDiagram
2. Verify chart shows:
   - X-axis: Underlying price range
   - Y-axis: Profit/Loss
   - Current price marked
   - Breakeven point(s) marked
   - Profit zone (usually shaded green)
   - Loss zone (usually shaded red)
3. Check if diagram updates when changing position

### 10.7 Calculator Inputs
1. Look for adjustable inputs:
   - Underlying price override
   - Volatility slider/input
   - Days to expiration
   - Risk-free rate
2. Adjust volatility and observe Greeks change
3. Adjust time and observe Theta impact

---

## PHASE 11: RESEARCH PAGE (/research)

### 11.1 Page Load
1. Navigate to /research
2. Take screenshot
3. Identify elements:
   - [ ] Code editor (Monaco)
   - [ ] Run button
   - [ ] Output/console area
   - [ ] Template selector (if present)

### 11.2 Python Environment
1. Check if Pyodide loads (may take a few seconds)
2. Look for status indicator (Ready, Loading, Error)
3. Check available packages mentioned (NumPy, Pandas)

### 11.3 Code Execution
1. In code editor, type simple Python:
   ```python
   print("Hello from NORTHSTAR")
   ```
2. Click Run button
3. Verify output appears in console area
4. Test with error to see error handling:
   ```python
   x = 1 / 0
   ```
5. Verify traceback appears

### 11.4 Data Analysis
1. Try a pandas example:
   ```python
   import pandas as pd
   import numpy as np
   data = pd.DataFrame({'A': [1,2,3], 'B': [4,5,6]})
   print(data.describe())
   ```
2. Verify DataFrame output displays

### 11.5 Charting
1. Try a plotting example (if Plotly available):
   ```python
   import plotly.express as px
   df = px.data.iris()
   fig = px.scatter(df, x='sepal_width', y='sepal_length')
   fig.show()
   ```
2. Verify chart renders in output area
3. Check chart interactivity

### 11.6 Templates
1. If template selector exists, try loading a template
2. Verify template code populates editor
3. Run template and check output

---

## PHASE 12: ASSET DETAIL PAGE (/asset/:symbol)

### 12.1 Navigation
1. From Dashboard or Watchlists, click on an asset (e.g., AAPL)
2. Should navigate to /asset/AAPL?type=stock
3. Take screenshot

### 12.2 Header Section
1. Verify displayed:
   - [ ] Back button (returns to previous page)
   - [ ] Symbol (large text)
   - [ ] Company/Asset name
   - [ ] Current price (prominent)
   - [ ] Change ($ and %) with color
   - [ ] Add/Remove from watchlist (star icon)
   - [ ] Open in Backtest button

### 12.3 Tab Navigation
1. Find tabs: Overview, Chart, News, Profile
2. Click each tab and verify content changes
3. **Overview Tab**:
   - Key metrics: Market cap, Volume, 52-week range
   - Additional stats if available
4. **Chart Tab**:
   - Candlestick chart should display
   - Interval selector (1D, 1W, 1M, 3M, 1Y, All)
   - Change interval and verify chart updates
5. **News Tab**:
   - Related news articles for this symbol
   - Similar format to main news page
6. **Profile Tab**:
   - Company description or crypto details
   - Sector/Industry (for stocks)
   - Website link

### 12.4 Chart Interaction
1. On Chart tab:
   - Hover over candles to see tooltip (OHLCV)
   - Try zooming (scroll or pinch)
   - Try panning (drag)
   - Look for reset zoom button

### 12.5 Watchlist Integration
1. If asset not in watchlist:
   - Star should be empty/outlined
   - Click star to add
   - Star should fill
   - Navigate to Watchlists to verify added
2. If asset in watchlist:
   - Star should be filled
   - Click to remove
   - Verify removed from watchlist

### 12.6 Crypto Asset
1. Navigate to a crypto asset: /asset/BTC?type=crypto
2. Verify similar structure to stock
3. Check crypto-specific metrics (if different)

---

## PHASE 13: PROFILE PAGE (/profile)

### 13.1 Page Load
1. Navigate to /profile
2. Take screenshot
3. Note: May require authentication

### 13.2 User Info (if authenticated)
1. Verify header displays:
   - [ ] Avatar (initials or image)
   - [ ] Display name
   - [ ] Email
   - [ ] Plan badge (Free, Pro, Enterprise)

### 13.3 Tab Navigation
1. Find tabs: My Strategies, Liked, Copied
2. Click each tab

### 13.4 My Strategies Tab
1. If strategies exist:
   - Cards show strategy name, type (Code/Visual)
   - Performance metrics (Return %, Win Rate)
   - Actions menu (Open, Make Public/Private, Delete)
2. Test "Open in Backtest" - should open backtest with strategy
3. Test visibility toggle
4. Test delete (with confirmation)
5. If empty: Check for prompt to create strategy

### 13.5 Liked Tab
1. Shows strategies liked from social
2. Cards without edit options
3. If empty: Prompt to explore social

### 13.6 Copied Tab
1. Shows copied strategies
2. Cards with full edit options
3. If empty: Prompt to explore social

### 13.7 Unauthenticated State
1. If not signed in:
   - May show "Sign in to view profile"
   - May redirect to dashboard
   - Document behavior

---

## PHASE 14: USER PROFILE DROPDOWN & AUTHENTICATION

### 14.1 Unauthenticated State
1. Click user area in header
2. Should show "Sign In" button
3. Click to open AuthModal
4. Verify modal contains:
   - [ ] Email input
   - [ ] Password input
   - [ ] Sign In button
   - [ ] Sign Up link/tab
   - [ ] Forgot Password link
   - [ ] Close button (X or click outside)

### 14.2 Sign Up Flow
1. In AuthModal, switch to Sign Up
2. Verify inputs:
   - Email
   - Password
   - Confirm password (if present)
3. Note: DO NOT create real account unless testing
4. Test validation:
   - Submit empty form (should show errors)
   - Invalid email format (should show error)

### 14.3 Authenticated State (if signed in)
1. Click user profile in header
2. Dropdown should show:
   - [ ] User avatar and name
   - [ ] Email
   - [ ] Plan badge
   - [ ] Menu items:
     - View Profile
     - Account Settings
     - Preferences
     - Notifications
     - Billing & Plan
   - [ ] Colorblind Mode toggle
   - [ ] Sign Out button

### 14.4 Colorblind Mode
1. Find Colorblind Mode toggle in dropdown
2. Enable it
3. Observe any color changes in UI
4. Verify setting persists after page refresh

### 14.5 Sign Out
1. Click Sign Out
2. Should clear session
3. UI should update to signed-out state
4. "Sign In" button should reappear

### 14.6 Network Status
1. Look for sync/cloud icon in dropdown
2. Check status text (Synced, Syncing, Offline)
3. If possible, test offline:
   - Disable network (DevTools > Network > Offline)
   - Verify offline indicator appears
   - Re-enable network
   - Verify syncs back

---

## PHASE 15: COMMAND PALETTE

### 15.1 Opening
1. Press ⌘K (Mac) or Ctrl+K (Windows)
2. Alternatively, click search icon in header
3. Command Palette modal should open

### 15.2 Interface
1. Verify elements:
   - [ ] Search input (auto-focused)
   - [ ] Category headers (Navigation, Assets, Actions)
   - [ ] Recent items (if any)
   - [ ] Keyboard shortcut hints

### 15.3 Navigation Search
1. Type "dash" - should filter to Dashboard
2. Type "watch" - should show Watchlists
3. Arrow keys should navigate results
4. Enter should navigate to selected
5. Click should also navigate

### 15.4 Asset Search
1. Type a stock symbol (e.g., "TSLA")
2. Should search assets and show in results
3. Select to navigate to asset detail

### 15.5 Quick Actions
1. Look for action items:
   - New Backtest
   - Create Alert
   - Quick Trade
2. Test selecting an action

### 15.6 Closing
1. Press Escape - should close
2. Click outside modal - should close
3. Focus should return to previous element

---

## PHASE 16: RESPONSIVE & MOBILE TESTING

### 16.1 Desktop (1920x1080)
1. Resize browser to 1920x1080
2. Take screenshot
3. Verify:
   - Sidebar visible and full-width
   - Content uses available space
   - No horizontal scrollbar

### 16.2 Laptop (1366x768)
1. Resize to 1366x768
2. Verify layout still works
3. Sidebar may auto-collapse

### 16.3 Tablet (768x1024)
1. Resize to 768x1024 (portrait)
2. Take screenshot
3. Check:
   - Sidebar behavior (collapsed or hamburger)
   - Content reflows appropriately
   - Touch-friendly button sizes

### 16.4 Mobile (375x667 - iPhone SE)
1. Resize to 375x667
2. Take screenshot
3. Verify:
   - [ ] Sidebar hidden
   - [ ] Mobile header visible (search, hamburger)
   - [ ] Bottom navigation visible with icons
   - [ ] Content fits screen width
   - [ ] No horizontal overflow

### 16.5 Mobile Navigation
1. On mobile viewport:
2. Tap each bottom nav item
3. Verify navigation works
4. Check for hamburger menu if not all items in bottom nav
5. Test mobile header search

### 16.6 Chart Responsiveness
1. Navigate to a chart (Dashboard, Backtest, Asset Detail)
2. Resize browser from large to small
3. Verify charts scale responsively
4. Check touch interactions work on charts

### 16.7 Table Responsiveness
1. View a table (Watchlist, Trade Log)
2. On mobile, verify table scrolls horizontally
3. Key columns remain visible
4. No content cut off

---

## PHASE 17: PWA FUNCTIONALITY

### 17.1 Install Prompt
1. On supported browser (Chrome, Edge)
2. Look for InstallPrompt component
3. If shown:
   - "Install NORTHSTAR" message
   - Install button
   - Dismiss button
4. Test dismiss - should hide prompt

### 17.2 PWA Installation
1. Click browser's install button (address bar or menu)
2. Or click InstallPrompt's Install button
3. App should install
4. Launch installed app
5. Verify standalone mode (no browser chrome)

### 17.3 Offline Mode
1. In browser DevTools > Application > Service Workers
2. Check "Offline" checkbox
3. Refresh page
4. Verify:
   - [ ] App still loads (cached)
   - [ ] Offline indicator shows
   - [ ] Cached data displays (watchlist, etc.)
   - [ ] API calls show offline message
5. Uncheck Offline
6. Verify data syncs

### 17.4 Service Worker
1. DevTools > Application > Service Workers
2. Verify SW is registered and active
3. Check Cache Storage for cached assets

---

## PHASE 18: PERFORMANCE & ERRORS

### 18.1 Console Errors
1. Open browser DevTools > Console
2. Navigate through all pages
3. Document any errors:
   - JavaScript errors
   - Network failures
   - React warnings
   - Deprecation warnings

### 18.2 Network Requests
1. DevTools > Network
2. Navigate to Dashboard
3. Observe API calls:
   - Yahoo Finance / CoinGecko calls
   - Supabase calls (if configured)
   - Any failing requests (red)
4. Document failed requests and error codes

### 18.3 Load Performance
1. Reload page with DevTools open
2. Note load time in Network tab
3. Check for:
   - Large bundle sizes
   - Slow API responses
   - Render blocking resources

### 18.4 Memory Leaks
1. DevTools > Performance > Memory
2. Take heap snapshot
3. Navigate around the app
4. Take another snapshot
5. Compare for significant memory growth

---

## PHASE 19: ACCESSIBILITY QUICK CHECK

### 19.1 Keyboard Navigation
1. Start at top of page
2. Press Tab repeatedly
3. Verify:
   - Focus visible on interactive elements
   - Logical tab order
   - No focus traps
   - Skip links if present

### 19.2 Screen Reader Basics
1. Enable screen reader (VoiceOver on Mac, NVDA on Windows)
2. Navigate main elements
3. Verify:
   - Page titles announced
   - Buttons have labels
   - Images have alt text
   - Form inputs have labels

### 19.3 Color Contrast
1. Use browser extension or DevTools
2. Check text contrast meets WCAG AA (4.5:1)
3. Note any low-contrast text

---

## PHASE 20: FINAL DOCUMENTATION

### 20.1 Create Summary Report
Compile all findings into a structured report:

```markdown
# NORTHSTAR-v2 QA Report

## Date: [Current Date]
## Tester: Claude in Chrome

---

## Executive Summary
- Total Pages Tested: X
- Total Features Tested: X
- Bugs Found: X
- Missing Features: X
- UI/UX Issues: X

---

## Page-by-Page Findings

### Dashboard
✅ Working:
- [List working features]

❌ Broken/Missing:
- [List issues]

⚠️ Partial/UX Issues:
- [List concerns]

📝 Recommendations:
- [List suggestions]

### [Repeat for each page...]

---

## Critical Issues (P0)
1. [Issue description + steps to reproduce]

## High Priority Issues (P1)
1. [Issue description]

## Medium Priority Issues (P2)
1. [Issue description]

## Low Priority Issues (P3)
1. [Issue description]

---

## Missing Features (Not Implemented)
1. [Feature + expected behavior]

---

## Screenshots
[Include relevant screenshots with annotations]

---

## Browser/Environment
- Browser: Chrome XX
- Viewport: 1920x1080
- OS: [OS]
- Date: [Date]
```

### 20.2 Screenshot Collection
Take screenshots of:
1. Each main page (desktop)
2. Any errors encountered
3. Broken UI elements
4. Mobile layouts
5. Empty states
6. Loading states

### 20.3 Priority Classification
- **P0 (Critical)**: App crashes, data loss, security issues
- **P1 (High)**: Major feature broken, bad UX, blocking workflows
- **P2 (Medium)**: Minor feature issues, cosmetic problems
- **P3 (Low)**: Nice-to-have, minor polish

---

## EXECUTION INSTRUCTIONS

1. **Start fresh**: Clear cache and localStorage before testing
2. **Be systematic**: Follow phases in order
3. **Document everything**: Screenshot issues immediately
4. **Note environment**: Browser version, viewport, time
5. **Test both states**: Authenticated and unauthenticated
6. **Test edge cases**: Empty states, error states, loading states
7. **Check console**: Log errors after each page
8. **Be thorough**: Don't skip sections even if page seems broken

---

## EXPECTED DELIVERABLES

1. **Full QA Report** in markdown format
2. **Screenshot collection** of all issues
3. **Prioritized bug list** with reproduction steps
4. **Feature gap analysis** (what's missing vs. expected)
5. **Recommendations** for improvement

---

*This prompt is designed for comprehensive frontend testing of NORTHSTAR-v2 trading platform. Execute all phases systematically and document findings thoroughly.*
