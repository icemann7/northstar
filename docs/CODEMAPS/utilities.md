# Utilities Codemap

**Last Updated:** 2026-01-29
**Entry Points:** `src/utils/*.js`

## Overview

The utilities module provides shared helper functions used across the NORTHSTAR-v2 application. These utilities handle authentication guards, logging, audio notifications, data formatting, and file exports.

## Architecture

```
src/utils/
|-- authGuards.js       # Authentication and authorization guards
|-- audio.js            # Audio notification generation
|-- logger.js           # Consistent logging with module prefixes
|-- formatters.js       # Number, currency, and date formatting
|-- csvExport.js        # CSV and PDF export functionality
|-- authGuards.test.js  # Tests (25 specs)
|-- audio.test.js       # Tests (26 specs)
|-- logger.test.js      # Tests (30 specs)
```

## Key Modules

### authGuards.js

Consolidated authentication and authorization checks for services that require user login or Supabase connectivity.

| Export | Purpose | Parameters |
|--------|---------|------------|
| `requireAuth` | Validates user is logged in | `userData`, `context` |
| `requireSupabase` | Validates Supabase is configured (sync) | `operation` |
| `requireSupabaseAsync` | Validates Supabase is configured (async) | `operation` |
| `requireAuthAndSupabase` | Combined auth + Supabase check (sync) | `userData`, `operation` |
| `requireAuthAndSupabaseAsync` | Combined auth + Supabase check (async) | `operation` |

**Usage Example:**
```javascript
import { requireAuthAndSupabaseAsync } from '../utils/authGuards'

async function publishStrategy(strategy) {
  const { user, supabase } = await requireAuthAndSupabaseAsync('publish strategies')
  // user is guaranteed to be authenticated
  // supabase is guaranteed to be configured
}
```

**Dependencies:**
- `src/services/supabase/client.js` - Supabase client factory

---

### audio.js

Centralized audio notification system using the Web Audio API. Generates tones for different priority levels.

| Export | Purpose | Parameters |
|--------|---------|------------|
| `playNotificationSound` | Plays priority-based notification tone | `priority`, `duration`, `volume` |
| `playTestSound` | Plays test sound for settings verification | `priority` |

**Priority Levels:**
| Priority | Frequency | Note |
|----------|-----------|------|
| `low` | 440 Hz | A4 |
| `medium` | 523 Hz | C5 |
| `high` | 659 Hz | E5 |
| `urgent` | 880 Hz | A5 |

**Usage Example:**
```javascript
import { playNotificationSound } from '../utils/audio'

// Play alert for price target hit
playNotificationSound('high', 0.3, 0.1)
```

**Browser Compatibility:**
- Uses `AudioContext` or `webkitAudioContext` for Safari
- Gracefully degrades when Web Audio API is unavailable

---

### logger.js

Provides consistent logging across the application with module prefixes, environment-aware output, and safe error handling.

| Export | Purpose | Parameters |
|--------|---------|------------|
| `logger.error` | Log errors (always shown) | `module`, `message`, `error?` |
| `logger.warn` | Log warnings (always shown) | `module`, `message`, `error?` |
| `logger.info` | Log info (dev mode only) | `module`, `message` |
| `logger.debug` | Log debug info (dev mode only) | `module`, `message`, `data?` |
| `createLogger` | Create module-scoped logger | `module` |
| `throwSafeError` | Log error and throw sanitized message | `module`, `operation`, `error` |

**Usage Example:**
```javascript
import { createLogger, throwSafeError } from '../utils/logger'

const log = createLogger('CopyTrading')

try {
  log.info('Starting copy operation')
  // ... database operation
} catch (error) {
  throwSafeError('CopyTrading', 'copy trades', error)
  // Logs: [CopyTrading] copy trades failed: <actual error>
  // Throws: "Failed to copy trades. Please try again."
}
```

**Environment Behavior:**
| Method | DEV | PROD |
|--------|-----|------|
| `error` | Shown | Shown |
| `warn` | Shown | Shown |
| `info` | Shown | Hidden |
| `debug` | Shown | Hidden |

---

### formatters.js

Number, currency, percentage, and date formatting utilities for consistent display across the UI.

| Export | Purpose | Parameters |
|--------|---------|------------|
| `formatCurrency` | Format as USD currency | `value`, `options?` |
| `formatPercent` | Format as percentage with sign | `value`, `options?` |
| `formatNumber` | Format with commas | `value`, `options?` |
| `formatPriceChange` | Format price change with +/- sign | `value`, `options?` |
| `formatCompact` | Compact notation (K, M, B, T) | `value` |
| `formatRelativeTime` | Relative time (e.g., "5m ago") | `date` |
| `getPriceChangeClass` | CSS class for positive/negative | `value` |

**Usage Example:**
```javascript
import { formatCurrency, formatPercent, formatCompact } from '../utils/formatters'

formatCurrency(1234.56)           // "$1,234.56"
formatCurrency(1234567, { compact: true })  // "$1.23M"
formatPercent(5.5)                // "+5.50%"
formatCompact(1500000000)         // "1.50B"
```

---

### csvExport.js

Export backtest results, trade logs, and metrics to CSV and PDF formats.

| Export | Purpose | Async |
|--------|---------|-------|
| `exportTradeLog` | Export trades to CSV | No |
| `exportEquityCurve` | Export equity curve to CSV | No |
| `exportMetricsSummary` | Export metrics to CSV | No |
| `exportMonthlyReturns` | Export monthly returns to CSV | No |
| `exportFullReport` | Export complete backtest report to CSV | No |
| `exportOptimizationResults` | Export optimization results to CSV | No |
| `exportMonteCarloResults` | Export Monte Carlo results to CSV | No |
| `exportPDFReport` | Export full report to PDF | Yes |
| `exportTradeLogPDF` | Export trade log to PDF | Yes |
| `exportMetricsSummaryPDF` | Export metrics to PDF | Yes |

**PDF Dependencies:**
- `jspdf` - PDF generation (dynamically imported)
- `jspdf-autotable` - Table formatting (dynamically imported)

**Usage Example:**
```javascript
import { exportFullReport, exportPDFReport } from '../utils/csvExport'

// CSV export (sync)
exportFullReport(backtestResults, 'my_backtest.csv')

// PDF export (async, loads jsPDF on demand)
await exportPDFReport(backtestResults, {}, 'my_backtest.pdf')
```

---

## Test Coverage

| Module | Tests | Coverage |
|--------|-------|----------|
| authGuards.js | 25 | High |
| audio.js | 26 | High |
| logger.js | 30 | High |

Run tests with:
```bash
npm run test -- src/utils/
```

---

## Usage Patterns

### Service Layer Pattern

Social services use the auth guards pattern consistently:

```javascript
// Before: Inline auth checks (error-prone)
const { data: userData } = await supabase.auth.getUser()
if (!userData?.user) throw new Error('Must be logged in')

// After: Consolidated guards
const { user, supabase } = await requireAuthAndSupabaseAsync('update settings')
```

### Safe Error Handling

Services use `throwSafeError` to prevent leaking implementation details:

```javascript
// Logs actual error for debugging
// Throws generic message for user
throwSafeError('Leaderboard', 'fetch rankings', error)
```

### Field Whitelisting

Services whitelist allowed update fields to prevent privilege escalation:

```javascript
const ALLOWED_FIELDS = ['name', 'description', 'visibility']
const safeUpdates = {}
for (const field of ALLOWED_FIELDS) {
  if (field in updates) safeUpdates[field] = updates[field]
}
```

---

## Security Considerations

1. **Auth Guards** - Always use `requireAuthAndSupabaseAsync` for protected operations
2. **Safe Errors** - Use `throwSafeError` to hide implementation details from users
3. **Field Whitelisting** - Never pass user input directly to database updates
4. **Input Sanitization** - Search inputs are sanitized to prevent filter injection

---

## Related Modules

- `src/services/supabase/client.js` - Supabase client used by auth guards
- `src/contexts/AuthContext.jsx` - React auth context using these utilities
- `src/services/social/*.js` - Services consuming auth guards pattern
