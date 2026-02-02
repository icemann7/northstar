# NORTHSTAR Terminal - Comprehensive UI Inspection & Testing (v4)

**Last Updated:** January 27, 2026
**Context:** Post-Phase 6 implementation - Options/Futures, Mobile PWA, Social Trading, Real-time Alerts

You are acting as a Senior Quantitative Finance Developer and UX Expert conducting a thorough inspection of the NORTHSTAR trading terminal. Your goal is to produce a professional inspection report with special focus on:
1. **Recently added Phase 6 features** (Options Analysis, Mobile PWA, Social Trading, Real-time Alerts)
2. **Cross-device testing** - Mobile responsiveness and PWA functionality
3. **Social trading flows** - Copy trading wizard, leaderboards
4. **Alert system reliability** - Notification delivery, alert triggers

---

## CURRENT STATE CONTEXT

### Phase 6 Features (Just Implemented - January 27, 2026)

#### 1. Options/Futures Analysis
**Files:**
- `src/pages/OptionsAnalysis.jsx` - Full options analysis page (~670 lines)
- `src/services/options/optionsPricing.js` - Black-Scholes pricing engine (~573 lines)
- `src/components/Options/OptionsChain.jsx` - Options chain display
- `src/components/Options/GreeksDisplay.jsx` - Greeks visualization
- `src/components/Options/PnLDiagram.jsx` - P&L payoff diagrams

**Route:** `/options` (TrendingUp icon in sidebar)

**Features:**
| Feature | Description |
|---------|-------------|
| Black-Scholes Pricing | European call/put pricing |
| Greeks Calculator | Delta, Gamma, Theta, Vega, Rho |
| Options Chain | Multi-expiration chain viewer |
| Strategy Templates | 10 pre-built strategies |
| Position Builder | Multi-leg position analysis |
| P&L Diagrams | Interactive payoff visualization |

**Supported Strategies:**
- Long Call, Long Put
- Covered Call, Protective Put
- Bull Call Spread, Bear Put Spread
- Long Straddle, Long Strangle
- Iron Condor, Butterfly

#### 2. Mobile PWA
**Files:**
- `public/manifest.json` - PWA manifest with icons, shortcuts
- `public/sw.js` - Service worker (~305 lines)
- `src/hooks/useResponsive.js` - Responsive hooks (~263 lines)
- `src/components/Mobile/MobileNav.jsx` - Bottom navigation
- `src/components/Mobile/MobileHeader.jsx` - Mobile header
- `src/components/Mobile/InstallPrompt.jsx` - Install prompts

**Features:**
| Feature | Implementation |
|---------|---------------|
| Service Worker | Cache-first for static, network-first for API |
| Offline Support | Queued actions with background sync |
| Install Prompts | Chrome/Android native, iOS instructions |
| Mobile Navigation | Bottom nav with 4 primary + overflow menu |
| Safe Area Insets | Support for notched phones |
| Pull to Refresh | Touch-based refresh hook |
| Online/Offline Status | Real-time connectivity detection |

**Breakpoints:**
- xs: 0-479px (phones portrait)
- sm: 480-767px (phones landscape)
- md: 768-1023px (tablets)
- lg: 1024-1279px (desktops)
- xl: 1280-1535px (large desktops)
- 2xl: 1536px+ (wide screens)

#### 3. Social Trading
**Files:**
- `src/pages/Social.jsx` - Full social page (~561 lines)
- `src/services/social/strategySharing.js` - Strategy sharing service
- `src/services/social/copyTrading.js` - Copy trading logic (~384 lines)
- `src/services/social/leaderboard.js` - Leaderboard rankings (~395 lines)
- `src/components/Social/Leaderboard.jsx` - Leaderboard UI (~289 lines)
- `src/components/Social/CopyTradingModal.jsx` - 3-step copy wizard (~427 lines)
- `src/components/Social/StrategyBrowser.jsx` - Strategy discovery
- `src/components/Social/StrategyCard.jsx` - Strategy cards

**Route:** `/social` (Users icon in sidebar)

**4 Tabs:**
1. **Discover** - Featured strategies, community strategies, trending tags
2. **Leaderboard** - Top traders by returns/sharpe/win rate/followers/consistency
3. **My Copies** - Active copy trading, recent trades, P&L tracking
4. **Activity** - Activity feed (copy started, trade copied, profit taken)

**Copy Trading Wizard (3 Steps):**
1. Risk Profile (Conservative/Moderate/Aggressive)
2. Settings (Allocation, Max Position, Stop Loss, Take Profit, Excludes)
3. Review & Confirm

#### 4. Real-time Alerts
**Files:**
- `src/services/alerts/AlertEngine.js` - Alert engine (~655 lines)
- `src/components/Alerts/AlertManager.jsx` - Alert management UI (~670 lines)
- `src/pages/Alerts.jsx` - Alerts page wrapper

**Route:** `/alerts` (Bell icon in sidebar)

**Alert Types:**
| Type | Description |
|------|-------------|
| PRICE_ABOVE | Price reaches/exceeds target |
| PRICE_BELOW | Price falls to/below target |
| PRICE_CROSS_ABOVE | Price crosses above target |
| PRICE_CROSS_BELOW | Price crosses below target |
| PERCENT_CHANGE | Price moves by percentage |
| VOLUME_SPIKE | Volume exceeds multiplier of average |

**Notification Channels:**
- IN_APP: In-app notification via event system
- BROWSER: Browser push notification (requires permission)
- SOUND: Audio beep (oscillator-based, priority-coded frequency)

### Previous Phase Features
- Phase 5: Research Notebooks, Multi-Broker Integration (Alpaca, IBKR, Binance, Coinbase)
- Phase 4: Efficient Frontier, Python Strategy Builder
- Phase 1-3: Walk-Forward, Monte Carlo, Factor Analysis, Risk Parity

---

## PART 1: OPTIONS ANALYSIS TESTING (20 min)

### 1.1 Page Load & Navigation

Navigate to `/options`:

1. **Page Load**
   - [ ] Page loads without errors
   - [ ] Sidebar shows "Options" with TrendingUp icon
   - [ ] Page header shows "Options Analysis"
   - [ ] Subtitle shows "Analyze options chains, build strategies, and calculate Greeks"

2. **Symbol Search**
   - [ ] Search input visible with placeholder "Enter symbol (e.g., AAPL, MSFT, SPY)"
   - [ ] Enter "AAPL" and press Enter or click Load
   - [ ] Loading spinner shows during fetch
   - [ ] Symbol badge appears (e.g., "AAPL")
   - [ ] Price displays (e.g., "$185.50")

### 1.2 Tab Navigation

- [ ] Three tabs visible: Options Chain, Calculator, Strategies
- [ ] Default tab is "Options Chain"
- [ ] Tabs have correct icons (BarChart2, Calculator, BookOpen)
- [ ] Tab switching is smooth

### 1.3 Options Chain Tab

After loading a symbol:

1. **Expiration Selection**
   - [ ] Expiration dropdown shows weekly expirations
   - [ ] Can select different expiration dates
   - [ ] Default is ~3 weeks out

2. **Chain Display**
   - [ ] Calls on left, Puts on right
   - [ ] Strike prices in center column
   - [ ] Bid/Ask prices visible
   - [ ] Last price visible
   - [ ] Volume visible
   - [ ] Open Interest visible

3. **Option Selection**
   - [ ] Click on option to select
   - [ ] Selected option adds to Position Builder
   - [ ] Can select multiple options (multi-leg)

### 1.4 Calculator Tab

1. **Black-Scholes Calculator**
   - [ ] Call/Put toggle buttons work
   - [ ] Spot Price input populated from symbol
   - [ ] Strike Price input with default ATM
   - [ ] Days to Expiration input (default 30)
   - [ ] Risk-Free Rate input (default 5%)
   - [ ] Volatility input (default 30%)
   - [ ] Dividend Yield input (default 0%)

2. **Results Display**
   Test with: Spot=$185.50, Strike=$185, Days=30, Vol=30%
   - [ ] Option Price displays (e.g., "$5.67")
   - [ ] Moneyness badge shows (ITM/ATM/OTM)
   - [ ] Intrinsic Value calculated
   - [ ] Time Value calculated

3. **Greeks Display**
   - [ ] Delta value shown with explanation
   - [ ] Gamma value shown with explanation
   - [ ] Theta value shown (daily decay)
   - [ ] Vega value shown (per 1% vol)
   - [ ] Rho value shown (per 1% rate)
   - [ ] Values update when inputs change

### 1.5 Strategies Tab

1. **Strategy Templates**
   - [ ] Grid of 8+ strategy cards visible
   - [ ] Each shows: Name, Description, Outlook badge, Risk profile
   - [ ] Outlook badges: bullish (green), bearish (red), neutral (gray), volatile (orange)
   - [ ] Disabled when no symbol loaded

2. **Strategy Selection**
   Load a symbol first, then test:
   - [ ] Click "Long Call" - adds 1 call leg
   - [ ] Click "Bull Call Spread" - adds 2 legs (long + short)
   - [ ] Click "Iron Condor" - adds 4 legs
   - [ ] Position Builder appears with legs

### 1.6 Position Builder

After selecting a strategy:

1. **Legs Table**
   - [ ] Shows Action (BUY/SELL dropdown)
   - [ ] Shows Type (CALL/PUT badge)
   - [ ] Shows Strike price
   - [ ] Shows Premium
   - [ ] Shows Qty input
   - [ ] Shows Remove button

2. **Position Analysis**
   - [ ] Net Premium (Credit/Debit) displayed
   - [ ] Max Profit displayed (or "Unlimited")
   - [ ] Max Loss displayed (or "Unlimited")
   - [ ] Breakeven point(s) displayed

3. **Greeks Summary**
   - [ ] Total Delta for position
   - [ ] Total Gamma
   - [ ] Total Theta
   - [ ] Total Vega

4. **P&L Diagram**
   - [ ] Chart renders below position info
   - [ ] X-axis shows price range
   - [ ] Y-axis shows P&L
   - [ ] Current price marked
   - [ ] Breakeven points marked
   - [ ] Profit area in green, loss area in red

5. **Clear Position**
   - [ ] "Clear Position" button visible
   - [ ] Click clears all legs

---

## PART 2: MOBILE PWA TESTING (25 min)

### 2.1 Viewport Testing

Test at these viewports using browser DevTools:

| Viewport | Dimensions | Device |
|----------|-----------|--------|
| iPhone SE | 375x667 | Small phone |
| iPhone 14 Pro | 393x852 | Modern phone |
| iPad Mini | 768x1024 | Tablet portrait |
| iPad Pro | 1024x1366 | Tablet landscape |

### 2.2 Mobile Navigation (xs/sm viewports)

At 375x667:

1. **Bottom Nav Bar**
   - [ ] Bottom navigation visible
   - [ ] 5 items: Dashboard, Watchlists, Backtest, Alerts, More
   - [ ] Icons visible for each
   - [ ] Labels visible below icons
   - [ ] Active state highlighted

2. **Navigation Clicks**
   - [ ] Click Dashboard - navigates correctly
   - [ ] Click Watchlists - navigates correctly
   - [ ] Click Backtest - navigates correctly
   - [ ] Click Alerts - navigates correctly

3. **More Menu Overlay**
   - [ ] Click "More" - overlay appears
   - [ ] Backdrop dims background
   - [ ] Logo at top of overlay
   - [ ] "Navigation" section with: News, Research, Options, Paper Trading, Social
   - [ ] "Settings" section with: Settings, Help & Support
   - [ ] Sign Out button at bottom
   - [ ] Click backdrop closes overlay

4. **Menu Navigation**
   - [ ] Click "Options" in More menu - navigates to /options
   - [ ] More menu closes after navigation
   - [ ] Click "Research" - navigates to /research

### 2.3 Mobile Header

At mobile viewports:

1. **Header Elements**
   - [ ] Logo/brand visible
   - [ ] Search icon visible
   - [ ] Notifications icon visible
   - [ ] Profile avatar/menu

2. **Search Interaction**
   - [ ] Click search icon expands search input
   - [ ] Can type symbol to search
   - [ ] Search results appear
   - [ ] Can navigate to asset detail

### 2.4 Install Prompt

1. **Chrome/Android Simulation**
   - [ ] Open in Chrome incognito (to reset dismissed state)
   - [ ] Install prompt appears (or use DevTools Application > Service Workers)
   - [ ] Prompt shows "Install NORTHSTAR"
   - [ ] "Add to home screen for the best experience" message
   - [ ] "Install" button visible
   - [ ] "Later" button visible

2. **Prompt Actions**
   - [ ] Click "Later" - prompt dismisses
   - [ ] Prompt doesn't show again in session
   - [ ] localStorage has 'pwa-install-dismissed' (if not clearing)

3. **iOS Detection**
   - [ ] Spoof iOS user agent in DevTools
   - [ ] iOS-specific modal appears
   - [ ] Shows 3-step instructions
   - [ ] Share icon SVG visible
   - [ ] "Got it" button dismisses

### 2.5 Service Worker

Open DevTools > Application > Service Workers:

1. **Registration**
   - [ ] Service worker registered
   - [ ] Status: "activated and is running"
   - [ ] Source: sw.js

2. **Caching**
   Check Cache Storage:
   - [ ] northstar-static-v1 cache exists
   - [ ] northstar-data-v1 cache exists
   - [ ] Cached items include /, /index.html, /manifest.json

3. **Offline Mode**
   - [ ] In DevTools Network tab, check "Offline"
   - [ ] Refresh page
   - [ ] Page loads from cache (or shows offline UI)
   - [ ] Uncheck "Offline" to restore

### 2.6 PWA Manifest

Open DevTools > Application > Manifest:

1. **Manifest Properties**
   - [ ] Name: "NORTHSTAR Trading Terminal"
   - [ ] Short name: "NORTHSTAR"
   - [ ] Display: "standalone"
   - [ ] Theme color: "#00d4ff"
   - [ ] Background color: "#0d1117"

2. **Icons**
   - [ ] Multiple icon sizes defined (192, 512 minimum)
   - [ ] Purpose: "maskable any"

3. **Shortcuts**
   - [ ] Dashboard shortcut
   - [ ] Watchlists shortcut
   - [ ] Backtest shortcut

### 2.7 Responsive Layout Verification

At each breakpoint, verify:

| Breakpoint | Sidebar | Bottom Nav | Content Layout |
|------------|---------|------------|----------------|
| 375px (xs) | Hidden | Visible | Single column |
| 768px (md) | Hidden | Visible | 2 columns |
| 1024px (lg) | Visible | Hidden | Multi-column |
| 1280px (xl) | Visible | Hidden | Full dashboard |

### 2.8 Safe Area Insets

In DevTools, emulate iPhone with notch (iPhone 14 Pro):

- [ ] Content not obscured by notch
- [ ] Bottom nav respects home indicator area
- [ ] CSS variables --sat, --sar, --sab, --sal applied

---

## PART 3: SOCIAL TRADING TESTING (20 min)

### 3.1 Social Page Navigation

Navigate to `/social`:

1. **Page Load**
   - [ ] Page loads without errors
   - [ ] Header shows "Social Trading"
   - [ ] Subtitle shows "Discover strategies, follow top traders, and copy their trades"

2. **Tab Navigation**
   - [ ] 4 tabs visible: Discover, Leaderboard, My Copies, Activity
   - [ ] Correct icons: Zap, Trophy, Copy, Activity
   - [ ] Default tab is "Discover"

### 3.2 Discover Tab

1. **Featured Strategies**
   - [ ] "Featured Strategies" section header
   - [ ] "View All" button visible
   - [ ] Strategy grid displays cards

2. **Strategy Cards**
   For each card, verify:
   - [ ] Author avatar (initial if no image)
   - [ ] Author username
   - [ ] Strategy category badge
   - [ ] Star rating
   - [ ] Strategy name
   - [ ] Strategy description
   - [ ] Tags (up to 3)
   - [ ] Return % (colored green/red)
   - [ ] Monthly return %
   - [ ] Followers count
   - [ ] "Copy Strategy" button

3. **Sidebar**
   - [ ] "Top Performers This Week" section
   - [ ] Shows top 3 strategies with rank
   - [ ] "Trending Tags" section with clickable tags

4. **Copy Strategy Flow**
   - [ ] Click "Copy Strategy" button on a card
   - [ ] Copy Trading Modal opens

### 3.3 Leaderboard Tab

Click "Leaderboard" tab:

1. **Header**
   - [ ] Trophy icon with "Top Traders" title
   - [ ] Period dropdown (7 Days, 30 Days, 90 Days, 1 Year, All Time)

2. **Category Tabs**
   - [ ] 5 categories: Returns, Sharpe Ratio, Win Rate, Followers, Consistency
   - [ ] Each has correct icon
   - [ ] Switching categories re-sorts data

3. **Top 3 Podium**
   - [ ] Top 3 displayed as podium cards
   - [ ] Rank medals (gold, silver, bronze)
   - [ ] Avatar with badge dot
   - [ ] Username
   - [ ] Primary metric value
   - [ ] Followers and strategies count
   - [ ] "Copy" button

4. **Remaining Rankings**
   - [ ] Rows for rank 4-10
   - [ ] Each row shows: Rank, Avatar, Username, Badge, Primary metric, Followers, Copy button

5. **Period Switching**
   - [ ] Change period to "All Time"
   - [ ] Data reloads
   - [ ] Rankings may change

### 3.4 Copy Trading Modal (3-Step Wizard)

Click "Copy Strategy" on any strategy card:

1. **Modal Structure**
   - [ ] Modal opens with dark backdrop
   - [ ] Close button (X) in header
   - [ ] Strategy summary at top (name, author, return, followers)
   - [ ] Step indicator (1-Risk Profile, 2-Settings, 3-Review)

2. **Step 1: Risk Profile**
   - [ ] 3 risk profile cards: Conservative, Moderate, Aggressive
   - [ ] Each shows icon, label, description
   - [ ] Default is Moderate
   - [ ] Clicking changes selection and updates suggestion
   - [ ] Suggestion box shows recommended allocation
   - [ ] "Continue" button advances to Step 2

3. **Step 2: Settings**
   - [ ] Allocation % input with dollar amount hint
   - [ ] Max Position Size % input
   - [ ] Stop Loss % input (optional)
   - [ ] Take Profit % input (optional)
   - [ ] Exclude Symbols input with Add button
   - [ ] Excluded symbols shown as tags
   - [ ] "Back" button returns to Step 1
   - [ ] "Continue" button advances to Step 3

4. **Step 3: Review**
   - [ ] Summary table with all settings
   - [ ] Warning box about risks
   - [ ] "Back" button returns to Step 2
   - [ ] "Start Copying" button with Copy icon

5. **Modal Actions**
   - [ ] Click "Start Copying" - modal closes
   - [ ] Click X - modal closes
   - [ ] Click backdrop - modal closes

### 3.5 My Copies Tab

Click "My Copies" tab:

1. **Header Summary**
   - [ ] Shows number of active copies
   - [ ] Shows total P&L

2. **Active Copy Cards**
   For each copy card:
   - [ ] Strategy name
   - [ ] Author username
   - [ ] Status badge (Active/Paused)
   - [ ] Total P&L (colored)
   - [ ] Total trades count
   - [ ] Win rate %
   - [ ] Allocation %
   - [ ] Pause/Resume button
   - [ ] Stop button

3. **Recent Copy Trades**
   - [ ] Table with columns: Date, Symbol, Side, Qty, Price, P&L, Strategy
   - [ ] Side column colored (buy=green, sell=red)
   - [ ] P&L colored appropriately

### 3.6 Activity Tab

Click "Activity" tab:

1. **Activity Feed**
   - [ ] "Recent Activity" header
   - [ ] Activity items with icons
   - [ ] Types: copy_started, trade_copied, strategy_rated, profit_taken
   - [ ] Each item shows message and time

---

## PART 4: REAL-TIME ALERTS TESTING (15 min)

### 4.1 Alerts Page Navigation

Navigate to `/alerts`:

1. **Page Load**
   - [ ] AlertManager component loads
   - [ ] Header shows "Price Alerts" with bell icon
   - [ ] Shows active alert count

2. **Stats Bar**
   - [ ] Total alerts count
   - [ ] Active alerts count (green)
   - [ ] Triggered alerts count (yellow)
   - [ ] Total triggers count

3. **Monitoring Toggle**
   - [ ] "Monitoring" button visible (green when active)
   - [ ] "Paused" button when inactive
   - [ ] Click toggles monitoring state

### 4.2 Create Alert

Click "New Alert" button:

1. **Create Form**
   - [ ] Form appears with fields
   - [ ] Symbol input
   - [ ] Alert Name input (optional)
   - [ ] Alert Type dropdown
   - [ ] Priority dropdown

2. **Alert Type Options**
   - [ ] Price Above
   - [ ] Price Below
   - [ ] Price Cross Above
   - [ ] Price Cross Below
   - [ ] Percent Change
   - [ ] Volume Spike

3. **Type-Specific Fields**
   Select "Price Above":
   - [ ] Target Price input appears

   Select "Percent Change":
   - [ ] Percent Change input appears
   - [ ] Direction dropdown (Either/Up Only/Down Only)

   Select "Volume Spike":
   - [ ] Multiplier input appears

4. **Additional Options**
   - [ ] Repeat checkbox
   - [ ] Expires date/time picker
   - [ ] Notification channels: In-App, Browser, Sound

5. **Create Alert**
   Fill form: Symbol=AAPL, Type=Price Above, Target=$200, Priority=Medium
   - [ ] Click "Create Alert"
   - [ ] Form closes
   - [ ] Alert appears in list
   - [ ] Stats update

### 4.3 Alert List & Tabs

1. **Tabs**
   - [ ] Active tab (default)
   - [ ] Triggered tab
   - [ ] Disabled/Expired tab
   - [ ] History tab

2. **Filter**
   - [ ] Symbol filter input
   - [ ] Filters list as you type

3. **Alert Items**
   For each alert:
   - [ ] Type icon (trending up/down, activity, volume)
   - [ ] Symbol badge
   - [ ] Alert name
   - [ ] Repeat badge (if applicable)
   - [ ] Status badge
   - [ ] Condition text (e.g., "Price >= $200")
   - [ ] Created date
   - [ ] Triggered count

4. **Alert Actions**
   - [ ] Disable button (bell-off icon)
   - [ ] Edit button
   - [ ] Delete button

### 4.4 Edit Alert

Click Edit on an alert:

1. **Edit Form**
   - [ ] Form pre-populated with alert values
   - [ ] Can modify any field
   - [ ] "Update Alert" button

2. **Save Changes**
   - [ ] Click "Update Alert"
   - [ ] Form closes
   - [ ] Alert updated in list

### 4.5 Delete Alert

Click Delete on an alert:

1. **Confirmation**
   - [ ] Confirm dialog appears
   - [ ] Click OK to delete
   - [ ] Alert removed from list
   - [ ] Stats update

### 4.6 Alert History Tab

Click "History" tab:

1. **History Display**
   - [ ] "Recent Triggers" header
   - [ ] "Clear History" button
   - [ ] History items show: symbol, type icon, message, timestamp

2. **Clear History**
   - [ ] Click "Clear History"
   - [ ] Confirm dialog
   - [ ] History cleared

### 4.7 Notification Channels

1. **Browser Notifications**
   - [ ] If not granted, permission prompt appears
   - [ ] Test by creating alert with browser channel
   - [ ] Trigger alert (manually or wait)
   - [ ] Browser notification shows

2. **Sound Notifications**
   - [ ] Create alert with Sound channel
   - [ ] Trigger alert
   - [ ] Hear beep sound
   - [ ] Sound varies by priority (higher pitch = higher priority)

---

## PART 5: PERFORMANCE & CROSS-FEATURE TESTING

### 5.1 Load Times

Measure page load times:

| Page | Cold Load | Warm Load | Target |
|------|-----------|-----------|--------|
| Dashboard | | | <2s |
| Options Analysis | | | <2s |
| Social Trading | | | <2s |
| Alerts | | | <2s |
| Mobile (375px) | | | <3s |

### 5.2 Mobile Performance

Test at 3G throttle (DevTools > Network > Slow 3G):

- [ ] Pages remain usable
- [ ] Critical content loads first
- [ ] Loading indicators appear
- [ ] No layout shifts

### 5.3 Console Errors

Open DevTools Console:

- [ ] No errors on page load
- [ ] No errors during navigation
- [ ] No errors during form submissions
- [ ] No 404s for assets

### 5.4 Cross-Feature Integration

1. **Options from Watchlist**
   - [ ] View stock in watchlist
   - [ ] Can navigate to options analysis for same symbol

2. **Alerts from Options**
   - [ ] While in Options, can create price alert
   - [ ] Alert shows in Alerts page

3. **Social from Backtest**
   - [ ] After running backtest, can share strategy
   - [ ] Strategy appears in social discovery

---

## PART 6: COMPETITIVE ANALYSIS UPDATE

### 6.1 Options Analysis Competitors

#### TradingView Options
- Compare: Chain display, Greeks visualization, P&L diagrams
- NORTHSTAR advantages: Offline Black-Scholes calculator, strategy templates
- NORTHSTAR gaps: Real options data, historical IV

#### Thinkorswim (TD Ameritrade)
- Compare: Options chain, strategy builder, risk profile
- NORTHSTAR advantages: Web-based, no account required for calculator
- NORTHSTAR gaps: Paper trading execution, Greeks over time

### 6.2 Social Trading Competitors

#### eToro
- Compare: Copy trading wizard, leaderboards, risk profiles
- NORTHSTAR advantages: Strategy discovery, no minimum copy amount
- NORTHSTAR gaps: Real portfolio integration, verified performance

#### Collective2
- Compare: Strategy marketplace, autotrading
- NORTHSTAR advantages: Integrated with backtest, cleaner UI
- NORTHSTAR gaps: Real autotrading, subscription monetization

### 6.3 Mobile PWA Competitors

#### Robinhood (Mobile)
- Compare: Mobile UX, bottom navigation, quick actions
- NORTHSTAR advantages: Desktop + mobile unified, offline access
- NORTHSTAR gaps: Native app performance, biometric auth

### 6.4 Updated Competitive Matrix

| Feature | NORTHSTAR | TradingView | eToro | Robinhood | Thinkorswim |
|---------|-----------|-------------|-------|-----------|-------------|
| Options Chain | YES | YES | - | YES | YES |
| Black-Scholes Calculator | YES | - | - | - | YES |
| Strategy Templates | YES (10) | - | - | - | YES |
| P&L Diagrams | YES | YES | - | - | YES |
| Greeks Display | YES | YES | - | YES | YES |
| Copy Trading | YES | - | YES | - | - |
| Leaderboards | YES | - | YES | - | - |
| Risk Profile Wizard | YES | - | YES | - | - |
| PWA Mobile | YES | - | - | - | - |
| Offline Mode | YES | - | - | - | - |
| Install Prompt | YES | - | - | - | - |
| Price Alerts | YES | YES | YES | YES | YES |
| Volume Spike Alerts | YES | YES | - | - | YES |
| Browser Notifications | YES | YES | YES | - | - |
| Sound Alerts | YES | - | - | - | YES |

---

## PART 7: INSPECTION REPORT OUTPUT

### Report Template

```markdown
# NORTHSTAR Terminal Inspection Report (v4)

Date: [Current Date]
Inspector: Claude (Quantitative Finance Expert)
Version: Post-Phase 6 Implementation

## Executive Summary

[2-3 paragraph summary highlighting:]
- Phase 6 feature status
- Mobile/PWA readiness
- Social trading experience
- Alert system reliability
- Critical issues found

## 1. Options Analysis Assessment

### 1.1 Black-Scholes Calculator
- Status: Working/Partially Working/Broken
- Greeks Accuracy: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 1.2 Options Chain
- Display Quality: Pass/Fail
- Interactivity: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 1.3 Strategy Builder
- Template Count: 10
- Position Builder: Pass/Fail
- P&L Diagrams: Pass/Fail
- Score: X/10

## 2. Mobile PWA Assessment

### 2.1 Responsive Design
| Viewport | Status | Issues |
|----------|--------|--------|
| 375x667 (iPhone SE) | | |
| 393x852 (iPhone 14) | | |
| 768x1024 (iPad) | | |

### 2.2 PWA Features
- Service Worker: Pass/Fail
- Offline Mode: Pass/Fail
- Install Prompt: Pass/Fail
- Mobile Navigation: Pass/Fail
- Score: X/10

### 2.3 Performance
- First Load (3G): Xs
- Cached Load: Xs
- Largest Contentful Paint: Xs
- Score: X/10

## 3. Social Trading Assessment

### 3.1 Strategy Discovery
- Featured Strategies: Pass/Fail
- Strategy Cards: Pass/Fail
- Issues Found: [...]
- Score: X/10

### 3.2 Leaderboard
- Rankings Display: Pass/Fail
- Category Switching: Pass/Fail
- Period Filtering: Pass/Fail
- Score: X/10

### 3.3 Copy Trading Wizard
- Step 1 (Risk Profile): Pass/Fail
- Step 2 (Settings): Pass/Fail
- Step 3 (Review): Pass/Fail
- UX Flow: Excellent/Good/Needs Work
- Score: X/10

### 3.4 My Copies
- Active Copies Display: Pass/Fail
- Trade History: Pass/Fail
- Score: X/10

## 4. Alert System Assessment

### 4.1 Alert Creation
- All Types Working: Pass/Fail
- Validation: Pass/Fail
- Score: X/10

### 4.2 Alert Management
- Edit: Pass/Fail
- Delete: Pass/Fail
- Enable/Disable: Pass/Fail
- Score: X/10

### 4.3 Notifications
- In-App: Pass/Fail
- Browser: Pass/Fail
- Sound: Pass/Fail
- Score: X/10

## 5. Competitive Position

### 5.1 Strengths vs Competitors
1. Integrated options calculator
2. PWA with offline mode
3. Unified desktop/mobile experience
4. Copy trading with risk profiles
5. [...]

### 5.2 Weaknesses vs Competitors
1. No real options data
2. No verified live performance
3. [...]

## 6. Recommendations

### 6.1 Critical (Fix Immediately)
1. [...]

### 6.2 High Priority
1. [...]

### 6.3 Medium Priority
1. [...]

### 6.4 Phase 7 Feature Suggestions
Based on competitive analysis:
1. Real-time options data integration
2. Live copy trading execution
3. Machine learning strategy signals
4. Advanced charting library
5. [...]

## 7. Screenshots & Evidence

[Attach screenshots with annotations for:]
- Options Calculator with Greeks
- Options Chain display
- Strategy Builder with Iron Condor
- Mobile navigation (bottom nav)
- Install prompt (iOS and Android)
- Copy Trading Modal (all 3 steps)
- Leaderboard with rankings
- Alert creation form
- Triggered alert notification

## Appendix: Full Checklist Results

### Phase 6 Features
- [ ] Options Analysis page
- [ ] Black-Scholes pricing
- [ ] Greeks calculation
- [ ] 10 strategy templates
- [ ] P&L diagrams
- [ ] PWA manifest
- [ ] Service worker
- [ ] Mobile navigation
- [ ] Install prompts
- [ ] Responsive hooks
- [ ] Social Trading 4 tabs
- [ ] Leaderboard rankings
- [ ] Copy Trading 3-step wizard
- [ ] Activity feed
- [ ] Alert Engine
- [ ] 6 alert types
- [ ] 3 notification channels
- [ ] Alert management UI
```

---

## QUICK TESTING CHECKLIST (25 min)

For rapid validation of Phase 6:

### Options Analysis (5 min)
- [ ] Navigate to /options
- [ ] Load symbol "AAPL"
- [ ] Switch to Calculator tab
- [ ] Verify Greeks calculate correctly
- [ ] Switch to Strategies tab
- [ ] Click "Iron Condor"
- [ ] Verify 4 legs appear
- [ ] Verify P&L diagram renders

### Mobile PWA (5 min)
- [ ] Open DevTools, set viewport to 375x667
- [ ] Verify bottom navigation appears
- [ ] Click "More" menu
- [ ] Navigate using mobile nav
- [ ] Check Application > Service Worker active
- [ ] Check Application > Manifest valid

### Social Trading (10 min)
- [ ] Navigate to /social
- [ ] Browse Discover tab
- [ ] Click "Copy Strategy" on a card
- [ ] Complete 3-step wizard (don't confirm)
- [ ] Switch to Leaderboard tab
- [ ] Change category to "Sharpe Ratio"
- [ ] Change period to "All Time"
- [ ] Switch to My Copies tab
- [ ] View copy trade history

### Real-time Alerts (5 min)
- [ ] Navigate to /alerts
- [ ] Create new alert: AAPL, Price Above, $200
- [ ] Verify alert appears in list
- [ ] Edit the alert, change to $250
- [ ] Disable the alert
- [ ] Enable the alert
- [ ] Delete the alert
- [ ] Check History tab

---

## EXECUTION NOTES

- Take screenshots at each major step
- Test on real mobile device if possible
- Use Chrome DevTools device emulation for mobile testing
- Test PWA install on Android Chrome if available
- Check console for errors throughout
- Note any loading spinners that last >3 seconds
- Test at both 1920x1080 (desktop) and 375x667 (mobile)
- **Priority focus: Mobile navigation, Copy Trading wizard UX**

**Expected Time:** 60-75 minutes for complete inspection
