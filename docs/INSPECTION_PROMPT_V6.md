# NORTHSTAR Terminal - UI Engineer Frontend Inspection (v6)

**Last Updated:** January 28, 2026
**Context:** Comprehensive UI/UX Assessment - Frontend Architecture, Design System, Accessibility, Performance
**Target Executor:** Claude in Chrome Browser Automation

You are acting as a Senior UI Engineer conducting a comprehensive frontend assessment of the NORTHSTAR trading terminal. Your goal is to produce a professional inspection report evaluating:
1. **Design System Consistency** - CSS variables, colors, typography, spacing
2. **Layout System** - Responsive behavior, sidebar, header, grid
3. **Component Architecture** - Context usage, loading states, reusability
4. **Accessibility** - Keyboard navigation, ARIA, color contrast
5. **Performance** - Lazy loading, code splitting, bundle analysis
6. **PWA & Mobile** - Service worker, offline support, mobile UX

---

## CURRENT STATE CONTEXT

### Technology Stack

| Category | Technology | Version |
|----------|------------|---------|
| Framework | React | 18.3.1 |
| Router | React Router DOM | 6.22.0 |
| Build Tool | Vite | 5.1.0 |
| Charting | Lightweight Charts | 4.1.0 |
| Code Editor | Monaco Editor | 4.6.0 |
| Icons | Lucide React | 0.344.0 |
| Backend | Supabase | 2.90.1 |

### Design System Foundation

**CSS Variables** (defined in `src/styles/index.css`):

```css
/* Backgrounds */
--bg-primary: #0d1117
--bg-secondary: #161b22
--bg-tertiary: #21262d
--bg-hover: #30363d           /* Used for hover states */

/* Text */
--text-primary: #e6edf3
--text-secondary: #8b949e
--text-muted: #6e7681

/* Accents */
--accent-primary: #58a6ff    /* Blue - links, primary actions */
--accent-success: #3fb950    /* Green - positive values */
--accent-danger: #f85149     /* Red - negative values, errors */
--accent-warning: #d29922    /* Yellow/Orange - warnings */
--accent-purple: #a371f7     /* Purple - special highlights */

/* Typography Scale */
--font-size-xs: 11px
--font-size-sm: 12px
--font-size-md: 14px
--font-size-lg: 16px
--font-size-xl: 20px
--font-size-2xl: 24px
Font Family: Inter (from Google Fonts)

/* Spacing Scale */
--spacing-xs: 4px
--spacing-sm: 8px
--spacing-md: 16px
--spacing-lg: 24px
--spacing-xl: 32px
--spacing-2xl: 48px

/* Border Radius */
--radius-sm: 4px
--radius-md: 6px
--radius-lg: 8px
--radius-xl: 12px

/* Layout Constants */
--sidebar-width: 240px
--header-height: 56px
/* Note: Sidebar collapses to 64px but this is not a CSS variable */
```

### Layout Architecture

```
┌─────────────────────────────────────────────────────┐
│ Header (56px, sticky)                               │
│ [Logo] [Breadcrumb] [Market Status] [Cmd+K] [User] │
├────────┬────────────────────────────────────────────┤
│        │                                            │
│ Sidebar│  Main Content Area                         │
│ (240px)│  - Lazy-loaded pages                       │
│        │  - Dashboard grid system                   │
│        │  - Scrollable                              │
│        │                                            │
└────────┴────────────────────────────────────────────┘

Mobile Layout (<768px):
┌─────────────────────────────────────────────────────┐
│ Mobile Header                                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  Main Content (full width, scrollable)              │
│                                                     │
├─────────────────────────────────────────────────────┤
│ Bottom Navigation (4 items + More menu)             │
└─────────────────────────────────────────────────────┘
```

### Responsive Breakpoints

| Breakpoint | Width | Device |
|------------|-------|--------|
| xs | 0-479px | Phones (portrait) |
| sm | 480-767px | Phones (landscape) |
| md | 768-1023px | Tablets |
| lg | 1024-1279px | Desktops |
| xl | 1280-1535px | Large desktops |
| 2xl | 1536px+ | Wide screens |

### Component Architecture

**Context Provider Hierarchy** (`main.jsx`):
```jsx
React.StrictMode
└── ErrorBoundary
    └── BrowserRouter
        └── AuthProvider
            └── WatchlistProvider
                └── StrategyProvider
                    └── PortfolioProvider
                        └── CopyTradingProvider
                            └── App
```

**Lazy-Loaded Pages** (`App.jsx`):
- Dashboard, ForYou, Watchlists, News
- Backtest, Research, OptionsAnalysis
- PaperTrading, Social, Alerts
- AssetDetail, Profile

### Key Files

| Purpose | File Path |
|---------|-----------|
| Design System | `src/styles/index.css` |
| Layout Styles | `src/styles/layout.css` |
| Component Styles | `src/styles/components.css` |
| Dashboard Styles | `src/styles/dashboard.css` |
| Page Styles | `src/styles/pages.css` |
| Main Layout | `src/components/Layout/Layout.jsx` |
| Sidebar | `src/components/Layout/Sidebar.jsx` |
| Header | `src/components/Layout/Header.jsx` |
| Responsive Hooks | `src/hooks/useResponsive.js` |
| Service Worker | `public/sw.js` |
| PWA Manifest | `public/manifest.json` |
| Vite Config | `vite.config.js` |

---

## PART 1: DESIGN SYSTEM CONSISTENCY (15 min)

### 1.1 Color Palette Verification

Navigate to Dashboard (`/dashboard`):

1. **Background Colors**
   - [ ] Main content area uses `--bg-primary` (#0d1117)
   - [ ] Cards use `--bg-secondary` (#161b22)
   - [ ] Sidebar uses `--bg-secondary` (#161b22)
   - [ ] Header uses `--bg-secondary` (#161b22)
   - [ ] Hover states use `--bg-tertiary` (#21262d)

2. **Text Colors**
   - [ ] Page titles use `--text-primary` (#e6edf3)
   - [ ] Descriptions use `--text-secondary` (#8b949e)
   - [ ] Placeholder text uses `--text-muted` (#6e7681)

3. **Accent Colors**
   - [ ] Links/buttons use `--accent-primary` (#58a6ff)
   - [ ] Positive values (gains) use `--accent-success` (#3fb950)
   - [ ] Negative values (losses) use `--accent-danger` (#f85149)
   - [ ] Warnings use `--accent-warning` (#d29922)

**Browser Automation Test:**
```javascript
// Execute in console to verify CSS variables
const styles = getComputedStyle(document.documentElement);
console.log({
  bgPrimary: styles.getPropertyValue('--bg-primary').trim(),
  textPrimary: styles.getPropertyValue('--text-primary').trim(),
  accentPrimary: styles.getPropertyValue('--accent-primary').trim()
});
```

### 1.2 Typography Scale

1. **Font Family**
   - [ ] All text uses Inter font
   - [ ] Fallback fonts defined (system-ui, sans-serif)

2. **Size Hierarchy**
   Navigate to multiple pages and verify:
   - [ ] Page titles: 20-24px (`--font-size-xl/2xl`)
   - [ ] Section headings: 16px (`--font-size-lg`)
   - [ ] Body text: 14px (`--font-size-md`)
   - [ ] Labels/captions: 12px (`--font-size-sm`)
   - [ ] Badges/small text: 11px (`--font-size-xs`)

3. **Font Weights**
   - [ ] Headings use 600 (semibold)
   - [ ] Body uses 400 (regular)
   - [ ] Strong emphasis uses 500 (medium)

**Browser Automation Test:**
```javascript
// Check typography on a heading
const heading = document.querySelector('h1, .page-title');
const computed = getComputedStyle(heading);
console.log({
  fontFamily: computed.fontFamily,
  fontSize: computed.fontSize,
  fontWeight: computed.fontWeight
});
```

### 1.3 Spacing Consistency

1. **Card Padding**
   - [ ] Cards use consistent padding (16-24px)
   - [ ] Card content has uniform spacing

2. **Element Gaps**
   - [ ] Flex containers use consistent gap values
   - [ ] Grid layouts use uniform gutters

3. **Margins**
   - [ ] Page sections have consistent vertical margins
   - [ ] No irregular spacing between components

**Browser Automation Test:**
```javascript
// Check card padding
const cards = document.querySelectorAll('.card');
cards.forEach((card, i) => {
  const padding = getComputedStyle(card).padding;
  console.log(`Card ${i}: ${padding}`);
});
```

### 1.4 Border Radius & Shadows

1. **Border Radius**
   - [ ] Cards use `--radius-lg` (8px)
   - [ ] Buttons use `--radius-md` (6px)
   - [ ] Inputs use `--radius-md` (6px)
   - [ ] Badges/chips use `--radius-sm` (4px)

2. **Box Shadows**
   - [ ] Elevated elements have subtle shadows
   - [ ] Modals have stronger shadows
   - [ ] Dropdowns have appropriate elevation

---

## PART 2: LAYOUT SYSTEM (15 min)

### 2.1 Sidebar Functionality

Navigate to Dashboard:

1. **Default State**
   - [ ] Sidebar width is 240px
   - [ ] Logo visible at top
   - [ ] Navigation items show icons + labels
   - [ ] Active page highlighted

2. **Collapse Functionality**
   - [ ] Find collapse toggle button
   - [ ] Click to collapse
   - [ ] Width reduces to 64px
   - [ ] Only icons visible
   - [ ] Tooltips appear on hover
   - [ ] Logo changes to icon-only

3. **State Persistence**
   - [ ] Refresh page
   - [ ] Collapsed state persists (localStorage)

**Browser Automation Test:**
```javascript
// Check sidebar width
const sidebar = document.querySelector('.sidebar');
console.log('Sidebar width:', sidebar?.offsetWidth);

// Check localStorage
console.log('Collapsed state:', localStorage.getItem('sidebar-collapsed'));
```

### 2.2 Header Behavior

1. **Header Elements**
   - [ ] Logo/breadcrumb on left
   - [ ] Market status indicator (Open/Closed)
   - [ ] Command palette trigger (Cmd+K badge)
   - [ ] User profile dropdown on right

2. **Sticky Behavior**
   - [ ] Scroll main content
   - [ ] Header remains fixed at top
   - [ ] Content scrolls beneath header

3. **Command Palette**
   - [ ] Press Cmd+K (Mac) or Ctrl+K (Windows)
   - [ ] Modal opens
   - [ ] Search input focused
   - [ ] Press Escape to close

**Browser Automation Test:**
```javascript
// Test header stickiness
const header = document.querySelector('.header');
console.log('Header position:', getComputedStyle(header).position);

// Verify it's sticky or fixed
// Should be 'sticky' or 'fixed'
```

### 2.3 Dashboard Grid System

Navigate to `/dashboard`:

1. **Grid Layout**
   - [ ] Uses CSS Grid or Flexbox
   - [ ] Cards arranged in responsive columns
   - [ ] No overlapping elements

2. **Responsive Columns**
   Test at different widths:
   - [ ] 1920px: Full multi-column layout
   - [ ] 1400px: Adjusted column widths
   - [ ] 1024px: Reduced columns
   - [ ] 768px: Stacked layout begins

**Browser Automation Test:**
```javascript
// Check grid structure
const grid = document.querySelector('.dashboard-grid, .main-content');
console.log('Display:', getComputedStyle(grid).display);
console.log('Grid columns:', getComputedStyle(grid).gridTemplateColumns);
```

### 2.4 Mobile Layout Transition

Resize browser to mobile width (<768px):

1. **Layout Changes**
   - [ ] Sidebar disappears
   - [ ] Mobile header appears
   - [ ] Bottom navigation visible
   - [ ] Content becomes full-width

2. **Bottom Navigation**
   - [ ] 4-5 main nav items visible
   - [ ] Icons with labels
   - [ ] Active state indicator
   - [ ] "More" menu for overflow items

3. **Mobile Header**
   - [ ] Hamburger menu (if applicable)
   - [ ] Logo centered or left-aligned
   - [ ] Simplified controls

**Browser Automation Test:**
```javascript
// Resize window and check mobile elements
// After resize to 375px width:
const mobileNav = document.querySelector('.mobile-nav, .bottom-nav');
const sidebar = document.querySelector('.sidebar');
console.log('Mobile nav visible:', mobileNav?.offsetHeight > 0);
console.log('Sidebar visible:', sidebar?.offsetWidth > 0);
```

### 2.5 Safe Area Handling

For notched devices (simulate with mobile viewport):

1. **CSS Environment Variables**
   - [ ] `env(safe-area-inset-top)` applied to header
   - [ ] `env(safe-area-inset-bottom)` applied to mobile nav
   - [ ] Custom CSS variables: `--sat`, `--sar`, `--sab`, `--sal`

2. **Content Not Obscured**
   - [ ] No content hidden by notch
   - [ ] Bottom nav not overlapped by home indicator

---

## PART 3: COMPONENT ARCHITECTURE (10 min)

### 3.1 Loading States

1. **Page Loading**
   - [ ] Navigate to a page (e.g., `/backtest`)
   - [ ] Loading spinner appears during lazy load
   - [ ] Spinner centered in viewport
   - [ ] No layout shift when content loads

2. **Data Loading**
   - [ ] Watchlist shows skeleton/loading state
   - [ ] Charts show loading placeholder
   - [ ] Tables show loading indicator

3. **Button Loading States**
   - [ ] Buttons show spinner when processing
   - [ ] Disabled during loading
   - [ ] Text changes (e.g., "Save" -> "Saving...")

**Browser Automation Test:**
```javascript
// Throttle network to see loading states
// DevTools > Network > Throttle > Slow 3G
// Then navigate and capture screenshots
```

### 3.2 Card Components

1. **Consistency Check**
   Navigate through multiple pages:
   - [ ] All cards use `.card` class
   - [ ] Consistent border radius
   - [ ] Consistent background color
   - [ ] Consistent padding

2. **Card Variants**
   - [ ] Standard cards
   - [ ] Stat cards (with metrics)
   - [ ] Chart cards (with visualizations)

### 3.3 Button Components

1. **Button Variants**
   - [ ] Primary: Blue background (`--accent-primary`)
   - [ ] Secondary: Transparent with border
   - [ ] Danger: Red background (`--accent-danger`)
   - [ ] Ghost: No background, subtle hover

2. **Button Sizes**
   - [ ] Default size
   - [ ] Small size (compact UIs)
   - [ ] Icon-only buttons

3. **Interactive States**
   - [ ] Hover: Background lightens
   - [ ] Active: Background darkens
   - [ ] Disabled: Opacity reduced, no interactions

**Browser Automation Test:**
```javascript
// Find all buttons and check classes
const buttons = document.querySelectorAll('button, .btn');
buttons.forEach((btn, i) => {
  console.log(`Button ${i}: ${btn.className}`);
});
```

### 3.4 Badge Components

1. **Status Badges**
   - [ ] Success: Green background
   - [ ] Danger: Red background
   - [ ] Warning: Yellow/orange background
   - [ ] Info: Blue background
   - [ ] Neutral: Gray background

2. **Consistency**
   - [ ] Same size across application
   - [ ] Consistent text styling
   - [ ] Proper padding

---

## PART 4: STATE MANAGEMENT (10 min)

### 4.1 Context Provider Structure

Verify provider hierarchy in React DevTools:

1. **Auth Context**
   - [ ] User state available
   - [ ] Authentication methods exposed
   - [ ] Session persistence

2. **Watchlist Context**
   - [ ] Watchlist data accessible
   - [ ] Add/remove functionality
   - [ ] Auto-refresh mechanism

3. **Other Contexts**
   - [ ] Strategy context for backtesting
   - [ ] Portfolio context for paper trading
   - [ ] CopyTrading context for social features

**Browser Automation Test:**
```javascript
// Check if contexts are properly providing state
// This requires React DevTools or checking localStorage
console.log('Watchlist data:', localStorage.getItem('northstar_watchlist'));
console.log('Auth session:', localStorage.getItem('supabase.auth.token'));
```

### 4.2 localStorage Persistence

1. **Persisted Items**
   Check localStorage for:
   - [ ] `sidebar-collapsed` - Sidebar state
   - [ ] `northstar_watchlist` - Watchlist data
   - [ ] `northstar_strategies` - Saved strategies
   - [ ] Theme preferences (if applicable)

2. **Data Integrity**
   - [ ] Data parses correctly as JSON
   - [ ] No corrupted entries
   - [ ] Reasonable data sizes

### 4.3 Custom Hooks

1. **useResponsive**
   - [ ] Returns current breakpoint
   - [ ] `isMobile` boolean correct
   - [ ] `isDesktop` boolean correct
   - [ ] Updates on resize

2. **useOnlineStatus**
   - [ ] Returns true when online
   - [ ] Returns false when offline
   - [ ] Updates dynamically

**Browser Automation Test:**
```javascript
// Simulate offline
// DevTools > Network > Offline checkbox
// Check for offline banner or state change
```

---

## PART 5: ACCESSIBILITY (15 min)

### 5.1 Keyboard Navigation

1. **Tab Order**
   - [ ] Press Tab from page top
   - [ ] Focus moves through interactive elements
   - [ ] Order is logical (left-to-right, top-to-bottom)
   - [ ] No focus traps (except modals)

2. **Sidebar Navigation**
   - [ ] Tab into sidebar
   - [ ] Arrow keys navigate menu items
   - [ ] Enter activates link

3. **Modal Accessibility**
   - [ ] Open command palette (Cmd+K)
   - [ ] Focus trapped within modal
   - [ ] Escape closes modal
   - [ ] Focus returns to trigger element

**Browser Automation Test:**
```javascript
// Track focus
document.addEventListener('focusin', (e) => {
  console.log('Focused:', e.target.tagName, e.target.className);
});
// Then tab through and observe console
```

### 5.2 Focus Indicators

1. **Visible Focus**
   - [ ] All focusable elements show focus ring
   - [ ] Focus ring uses `--accent-primary` color
   - [ ] Focus ring has sufficient contrast

2. **Focus-Visible**
   - [ ] Keyboard focus shows ring
   - [ ] Mouse click doesn't show ring (where appropriate)

### 5.3 ARIA Labels

1. **Buttons**
   - [ ] Icon-only buttons have `aria-label`
   - [ ] Labels are descriptive
   - [ ] Example: Collapse button has label

2. **Navigation**
   - [ ] `nav` elements have `aria-label`
   - [ ] Current page marked with `aria-current`

3. **Forms**
   - [ ] Inputs have associated labels
   - [ ] Error messages linked via `aria-describedby`

**Browser Automation Test:**
```javascript
// Check for missing aria-labels on icon buttons
const iconButtons = document.querySelectorAll('button:not(:has(span))');
iconButtons.forEach((btn, i) => {
  const label = btn.getAttribute('aria-label');
  console.log(`Button ${i}: aria-label = ${label || 'MISSING'}`);
});
```

### 5.4 Color Contrast

1. **Text Contrast**
   - [ ] Primary text on dark bg: meets WCAG AA (4.5:1)
   - [ ] Secondary text: meets minimum (3:1 for large text)

2. **Interactive Elements**
   - [ ] Links visible against background
   - [ ] Buttons have sufficient contrast

3. **Chart Colors**
   - [ ] Positive/negative distinguishable
   - [ ] Lines visible against background
   - [ ] Legend text readable

### 5.5 Colorblind Mode

If available:

1. **Toggle Colorblind Mode**
   - [ ] Find colorblind mode toggle
   - [ ] Enable it
   - [ ] Colors change to accessible palette

2. **Chart Visibility**
   - [ ] Red/green values distinguishable
   - [ ] Alternative indicators (patterns, icons) used

---

## PART 6: PERFORMANCE PATTERNS (10 min)

### 6.1 Lazy Loading Verification

1. **Page Components**
   - [ ] Open Network tab
   - [ ] Navigate to `/backtest`
   - [ ] Observe chunk file loading
   - [ ] Previous page chunks not reloaded

2. **Code Splitting Evidence**
   Look for separate chunks:
   - [ ] `vendor-react` chunk
   - [ ] `vendor-monaco` chunk (on backtest)
   - [ ] `vendor-charts` chunk
   - [ ] Page-specific chunks

**Browser Automation Test:**
```javascript
// Check loaded scripts
const scripts = Array.from(document.scripts).map(s => s.src);
console.log('Loaded scripts:', scripts);
```

### 6.2 Bundle Analysis

1. **Main Bundle Size**
   - [ ] Check main.js size
   - [ ] Should be under 500KB gzipped
   - [ ] Vendor chunks separate

2. **Chunk Names**
   From `vite.config.js`, verify these chunks load separately:
   - `vendor-react` - React core
   - `vendor-monaco` - Monaco editor
   - `vendor-charts` - LightweightCharts
   - `vendor-supabase` - Supabase client
   - `vendor-pdf` - PDF generation
   - `vendor-ui` - Lucide icons

### 6.3 Initial Load Performance

1. **Metrics to Capture**
   Using DevTools Performance tab:
   - [ ] First Contentful Paint (FCP): < 2s
   - [ ] Largest Contentful Paint (LCP): < 3s
   - [ ] Time to Interactive (TTI): < 4s

2. **Waterfall Analysis**
   - [ ] CSS loaded early
   - [ ] Critical JS loaded first
   - [ ] Non-critical JS deferred

**Browser Automation Test:**
```javascript
// Get performance metrics
const [navigation] = performance.getEntriesByType('navigation');
console.log({
  domContentLoaded: navigation.domContentLoadedEventEnd,
  loadComplete: navigation.loadEventEnd,
  transferSize: navigation.transferSize
});
```

### 6.4 Memory Usage

1. **Memory Tab**
   - [ ] Take heap snapshot
   - [ ] Navigate between pages
   - [ ] Take another snapshot
   - [ ] No significant memory growth

2. **Detached Elements**
   - [ ] Check for DOM leaks
   - [ ] No excessive retained elements

---

## PART 7: PWA AND MOBILE (15 min)

### 7.1 Service Worker

1. **Registration**
   - [ ] Open DevTools > Application > Service Workers
   - [ ] Service worker registered
   - [ ] Status: "activated and is running"

2. **Cache Storage**
   - [ ] Check Application > Cache Storage
   - [ ] Static assets cached
   - [ ] Appropriate cache strategies

3. **Update Detection**
   - [ ] SW checks for updates periodically
   - [ ] Update banner appears when available

**Browser Automation Test:**
```javascript
// Check service worker status
if ('serviceWorker' in navigator) {
  const registration = await navigator.serviceWorker.getRegistration();
  console.log('SW registered:', !!registration);
  console.log('SW active:', !!registration?.active);
}
```

### 7.2 Install Prompt

1. **Chrome/Android**
   - [ ] `beforeinstallprompt` event captured
   - [ ] Install button visible (mobile header or prompt)
   - [ ] Clicking triggers native install dialog

2. **iOS Safari**
   - [ ] Manual install instructions shown
   - [ ] "Add to Home Screen" guidance

### 7.3 Offline Support

1. **Offline Banner**
   - [ ] Toggle offline in DevTools
   - [ ] Offline banner appears
   - [ ] Banner shows reconnection when online

2. **Cached Content**
   - [ ] While offline, cached pages still load
   - [ ] Static assets available
   - [ ] Uncached data shows appropriate message

**Browser Automation Test:**
```javascript
// Check online status
console.log('Online:', navigator.onLine);

// Listen for changes
window.addEventListener('offline', () => console.log('Went offline'));
window.addEventListener('online', () => console.log('Came online'));
```

### 7.4 Mobile Navigation

Resize to mobile viewport (375px width):

1. **Bottom Nav**
   - [ ] Navigation bar at bottom
   - [ ] 4-5 primary items visible
   - [ ] Icons + labels
   - [ ] Active state clear

2. **More Menu**
   - [ ] "More" button exists
   - [ ] Opens additional navigation
   - [ ] All pages accessible

3. **Touch Targets**
   - [ ] All buttons >= 44px touch target
   - [ ] Adequate spacing between targets

### 7.5 Pull to Refresh

On mobile viewport:

1. **Gesture Support**
   - [ ] Pull down from top
   - [ ] Refresh indicator appears
   - [ ] Content refreshes on release

---

## PART 8: DATA VISUALIZATION (10 min)

### 8.1 Chart Rendering

Navigate to `/backtest` with results or `/dashboard`:

1. **Chart Presence**
   - [ ] Charts render without errors
   - [ ] Canvas elements present
   - [ ] No blank areas

2. **Chart Types**
   - [ ] Candlestick charts (if applicable)
   - [ ] Line charts (equity curve)
   - [ ] Area charts (drawdown)

**Browser Automation Test:**
```javascript
// Check for chart canvases
const canvases = document.querySelectorAll('canvas');
console.log('Chart canvases found:', canvases.length);
```

### 8.2 Chart Colors

1. **Positive/Negative**
   - [ ] Positive values: Green (`--accent-success`)
   - [ ] Negative values: Red (`--accent-danger`)
   - [ ] Neutral: Blue/Gray

2. **Visibility on Dark Background**
   - [ ] Lines clearly visible
   - [ ] Grid lines subtle but visible
   - [ ] Labels readable

3. **Colorblind Considerations**
   - [ ] Not relying solely on red/green
   - [ ] Patterns or shapes differentiate data

### 8.3 Interactive Features

1. **Crosshair**
   - [ ] Hover over chart
   - [ ] Crosshair follows cursor
   - [ ] Value tooltip appears

2. **Zoom/Pan**
   - [ ] Mouse wheel zooms
   - [ ] Drag to pan (if enabled)
   - [ ] Reset view option

3. **Legend**
   - [ ] Legend visible
   - [ ] Series identifiable
   - [ ] Can toggle series (if applicable)

---

## PART 9: FORMS AND USER INPUT (10 min)

### 9.1 Input Styling

1. **Text Inputs**
   - [ ] Consistent styling across app
   - [ ] Border color matches design system
   - [ ] Placeholder text visible
   - [ ] Focus state changes border to `--accent-primary`

2. **Select Dropdowns**
   - [ ] Custom styled (not native)
   - [ ] Arrow indicator
   - [ ] Options readable

3. **Checkboxes/Radios**
   - [ ] Custom or consistent styling
   - [ ] Checked state clear
   - [ ] Labels clickable

**Browser Automation Test:**
```javascript
// Check input focus styles
const input = document.querySelector('input[type="text"]');
input?.focus();
console.log('Focus border:', getComputedStyle(input).borderColor);
```

### 9.2 Form Validation

1. **Required Fields**
   - [ ] Submit empty form
   - [ ] Validation messages appear
   - [ ] Invalid fields highlighted

2. **Error Messages**
   - [ ] Clear error text
   - [ ] Error color used (`--accent-danger`)
   - [ ] Associated with field

3. **Success States**
   - [ ] Success feedback on valid submission
   - [ ] Success color used (`--accent-success`)

### 9.3 Search Components

1. **Symbol Search**
   Navigate to Dashboard or Watchlists:
   - [ ] Search input visible
   - [ ] Placeholder text helpful
   - [ ] Icon indicator (magnifying glass)

2. **Autocomplete**
   - [ ] Type "AAPL"
   - [ ] Suggestions appear
   - [ ] Can navigate with keyboard
   - [ ] Enter selects

3. **Clear Button**
   - [ ] Clear button appears when text entered
   - [ ] Clicking clears input
   - [ ] Focus remains in input

### 9.4 Command Palette

1. **Open/Close**
   - [ ] Cmd+K opens palette
   - [ ] Escape closes
   - [ ] Clicking outside closes

2. **Search**
   - [ ] Search input focused on open
   - [ ] Results filter as you type
   - [ ] Categories/grouping visible

3. **Navigation**
   - [ ] Arrow keys navigate results
   - [ ] Enter selects result
   - [ ] Navigates to selected page

---

## PART 10: CROSS-FEATURE INTEGRATION (10 min)

### 10.1 Navigation Flows

1. **Watchlist to Asset Detail**
   - [ ] Click asset in watchlist
   - [ ] Navigates to `/asset/:symbol`
   - [ ] Correct symbol displayed

2. **Command Palette Navigation**
   - [ ] Open command palette
   - [ ] Search for "Backtest"
   - [ ] Select result
   - [ ] Navigates correctly

3. **Sidebar Navigation**
   - [ ] Click each sidebar item
   - [ ] Correct page loads
   - [ ] Active state updates

### 10.2 Data Sharing

1. **Watchlist Across Pages**
   - [ ] Add stock on Watchlists page
   - [ ] Navigate to Dashboard
   - [ ] Stock appears in dashboard watchlist

2. **Auth State**
   - [ ] Sign in (if applicable)
   - [ ] Navigate to different pages
   - [ ] Auth state persists

3. **Strategy Data**
   - [ ] Create strategy in Backtest
   - [ ] Data persists on page refresh

### 10.3 Event System

1. **Online/Offline Events**
   - [ ] Go offline
   - [ ] Offline banner appears
   - [ ] Go online
   - [ ] Banner disappears

2. **Resize Events**
   - [ ] Resize from desktop to mobile
   - [ ] Layout transitions smoothly
   - [ ] No layout thrashing

---

## INSPECTION REPORT TEMPLATE

```markdown
# NORTHSTAR Terminal - UI Engineer Inspection Report (v6)

**Date:** [DATE]
**Inspector:** Claude in Chrome
**App Version:** [from package.json]
**Environment:** Development / Production

---

## Executive Summary

[2-3 paragraphs summarizing:]
- Overall frontend quality assessment
- Design system adherence
- Performance characteristics
- Critical issues requiring attention
- Notable strengths

---

## Assessment by Category

### 1. Design System Consistency
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - [Key observations]
- **Issues:**
  - [List any inconsistencies]

### 2. Layout System
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Sidebar: [Status]
  - Header: [Status]
  - Grid: [Status]
  - Mobile: [Status]
- **Issues:**
  - [List any issues]

### 3. Component Architecture
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Loading states: [Status]
  - Reusable components: [Status]
- **Issues:**
  - [List any issues]

### 4. State Management
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Context providers: [Status]
  - localStorage: [Status]
  - Hooks: [Status]
- **Issues:**
  - [List any issues]

### 5. Accessibility
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Keyboard navigation: [Status]
  - Focus management: [Status]
  - ARIA labels: [Status]
  - Color contrast: [Status]
- **Issues:**
  - [List any issues]

### 6. Performance
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - FCP: [Time]
  - LCP: [Time]
  - Bundle size: [Size]
- **Issues:**
  - [List any issues]

### 7. PWA & Mobile
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Service worker: [Status]
  - Install prompt: [Status]
  - Offline support: [Status]
  - Mobile nav: [Status]
- **Issues:**
  - [List any issues]

### 8. Data Visualization
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Chart rendering: [Status]
  - Color visibility: [Status]
  - Interactivity: [Status]
- **Issues:**
  - [List any issues]

### 9. Forms & Input
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Input styling: [Status]
  - Validation: [Status]
  - Search: [Status]
- **Issues:**
  - [List any issues]

### 10. Cross-Feature Integration
- **Score:** X/10
- **Status:** Pass / Needs Attention / Critical Issues
- **Findings:**
  - Navigation: [Status]
  - Data sharing: [Status]
- **Issues:**
  - [List any issues]

---

## Overall Score

| Category | Score |
|----------|-------|
| Design System | X/10 |
| Layout | X/10 |
| Components | X/10 |
| State Management | X/10 |
| Accessibility | X/10 |
| Performance | X/10 |
| PWA & Mobile | X/10 |
| Data Visualization | X/10 |
| Forms & Input | X/10 |
| Integration | X/10 |
| **TOTAL** | **XX/100** |

---

## Critical Issues (Must Fix)

1. **[Issue Title]**
   - Location: [File/Component]
   - Severity: Critical
   - Description: [Details]
   - Recommendation: [Fix]

## High Priority Issues

1. **[Issue Title]**
   - Location: [File/Component]
   - Severity: High
   - Description: [Details]
   - Recommendation: [Fix]

## Medium Priority Issues

1. **[Issue Title]**
   - Location: [File/Component]
   - Severity: Medium
   - Description: [Details]
   - Recommendation: [Fix]

## Low Priority / Suggestions

1. **[Suggestion]**
   - [Details]

---

## Screenshots

| Screenshot | Description |
|------------|-------------|
| v6-dashboard-1920.png | Dashboard at 1920px |
| v6-dashboard-768.png | Dashboard at tablet |
| v6-dashboard-375.png | Dashboard at mobile |
| v6-sidebar-collapsed.png | Collapsed sidebar |
| v6-mobile-nav.png | Mobile bottom navigation |
| v6-command-palette.png | Command palette open |
| v6-loading-state.png | Page loading spinner |
| v6-chart-equity.png | Equity curve chart |
| v6-offline-banner.png | Offline notification |

---

## Appendix: Full Checklist Results

### Part 1: Design System
- [ ] Background colors use CSS variables
- [ ] Text colors use CSS variables
- [ ] Accent colors consistent
- [ ] Typography scale followed
- [ ] Spacing consistent
- [ ] Border radius consistent

### Part 2: Layout
- [ ] Sidebar 240px default
- [ ] Sidebar collapses to 64px
- [ ] Collapse persists in localStorage
- [ ] Header sticky
- [ ] Dashboard grid responsive
- [ ] Mobile layout at <768px
- [ ] Bottom nav visible on mobile
- [ ] Safe areas handled

### Part 3: Components
- [ ] Loading spinners present
- [ ] Cards consistent
- [ ] Buttons consistent
- [ ] Badges consistent

### Part 4: State
- [ ] Context providers working
- [ ] localStorage persistence
- [ ] Custom hooks functional

### Part 5: Accessibility
- [ ] Tab navigation works
- [ ] Focus indicators visible
- [ ] ARIA labels present
- [ ] Color contrast sufficient
- [ ] Keyboard shortcuts work

### Part 6: Performance
- [ ] Lazy loading working
- [ ] Chunks loading separately
- [ ] FCP < 2s
- [ ] LCP < 3s
- [ ] No memory leaks

### Part 7: PWA
- [ ] Service worker registered
- [ ] Caching working
- [ ] Install prompt available
- [ ] Offline banner works
- [ ] Mobile nav functional

### Part 8: Charts
- [ ] Charts render
- [ ] Colors visible
- [ ] Interactivity works

### Part 9: Forms
- [ ] Inputs styled consistently
- [ ] Validation works
- [ ] Error messages clear
- [ ] Search autocomplete works

### Part 10: Integration
- [ ] Navigation flows work
- [ ] Data shares between pages
- [ ] Events handled properly
```

---

## QUICK TESTING CHECKLIST

### 5-Minute Sanity Check

- [ ] App loads without console errors
- [ ] Sidebar visible and navigable
- [ ] Header present with all elements
- [ ] Dashboard shows data/cards
- [ ] Navigation to 3+ pages works
- [ ] Mobile layout at 375px works
- [ ] Cmd+K opens command palette
- [ ] No visual glitches or broken layouts

### 15-Minute Extended Check

- [ ] All 10 sidebar navigation items work
- [ ] Sidebar collapse/expand works
- [ ] Watchlist displays stocks
- [ ] At least one chart renders
- [ ] Form input/validation works
- [ ] Loading states visible (throttle network)
- [ ] Offline banner appears (toggle offline)
- [ ] Keyboard navigation functional
- [ ] Mobile bottom nav works
- [ ] No JavaScript errors in console

---

## EXECUTION NOTES

### Browser Automation Setup

1. **Get Tab Context**
   ```
   Use tabs_context_mcp to get available tabs
   Use tabs_create_mcp to create a new tab for testing
   ```

2. **Navigate to App**
   ```
   Use navigate tool with url="http://localhost:5173"
   Wait for page load
   Take initial screenshot
   ```

### Screenshot Protocol

- **Naming:** `v6-[part]-[test]-[viewport].png`
- **Examples:**
  - `v6-p1-colors-dashboard.png`
  - `v6-p2-sidebar-collapsed.png`
  - `v6-p7-mobile-nav-375.png`

### Responsive Testing Sequence

1. **Desktop Full:** 1920 x 1080
2. **Desktop Medium:** 1400 x 900
3. **Desktop Small:** 1024 x 768
4. **Tablet:** 768 x 1024
5. **Mobile:** 375 x 667

Use `resize_window` tool for each breakpoint.

### Console Monitoring

```
Use read_console_messages with:
- pattern="Error|Warning|exception"
- onlyErrors=true for critical issues
```

### Network Conditions

- **Normal:** Default
- **Slow:** Throttle via DevTools for loading states
- **Offline:** Toggle for PWA testing

### DOM Inspection

```
Use read_page for accessibility tree
Use find for locating elements
Use javascript_tool for computed styles and custom checks
```

### Test Data

If the app requires authentication or sample data, ensure:
- Test account available
- Sample watchlist entries
- Sample backtest results

---

## EXPECTED EXECUTION TIME

| Section | Time |
|---------|------|
| Part 1: Design System | 15 min |
| Part 2: Layout | 15 min |
| Part 3: Components | 10 min |
| Part 4: State Management | 10 min |
| Part 5: Accessibility | 15 min |
| Part 6: Performance | 10 min |
| Part 7: PWA & Mobile | 15 min |
| Part 8: Data Visualization | 10 min |
| Part 9: Forms & Input | 10 min |
| Part 10: Integration | 10 min |
| Report Writing | 15 min |
| **Total** | **~120 min** |

For quick validation, use the 15-minute Extended Check.
