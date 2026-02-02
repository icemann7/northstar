# NORTHSTAR v2 Architecture Overview

## System Overview

NORTHSTAR v2 is a comprehensive trading terminal built with React, providing backtesting, paper trading, broker integrations, and real-time market data visualization.

```
┌─────────────────────────────────────────────────────────────────┐
│                         NORTHSTAR v2                            │
├─────────────────────────────────────────────────────────────────┤
│  UI Layer (React + Vite)                                        │
│  ┌──────────┬──────────┬──────────┬──────────┬────────────┐    │
│  │Dashboard │ Backtest │  Paper   │  Alerts  │  Research  │    │
│  │          │          │ Trading  │          │            │    │
│  └────┬─────┴────┬─────┴────┬─────┴────┬─────┴─────┬──────┘    │
├───────┼──────────┼──────────┼──────────┼───────────┼───────────┤
│  Context Layer (React Context)                                  │
│  ┌──────────┬──────────┬──────────┬──────────┬────────────┐    │
│  │  Auth    │ Strategy │   Feed   │  Alert   │  CopyTrade │    │
│  │ Context  │ Context  │ Context  │ Context  │  Context   │    │
│  └────┬─────┴────┬─────┴────┬─────┴────┬─────┴─────┬──────┘    │
├───────┼──────────┼──────────┼──────────┼───────────┼───────────┤
│  Service Layer                                                  │
│  ┌──────────┬──────────┬──────────┬──────────┬────────────┐    │
│  │ Backtest │  Paper   │  Broker  │  Alert   │  Market    │    │
│  │ Engine   │ Trading  │ Adapters │  Engine  │   Data     │    │
│  └────┬─────┴────┬─────┴────┬─────┴────┬─────┴─────┬──────┘    │
├───────┼──────────┼──────────┼──────────┼───────────┼───────────┤
│  Data Layer                                                     │
│  ┌──────────┬──────────┬──────────┬──────────────────────┐     │
│  │ Supabase │  Local   │  Market  │    Broker APIs       │     │
│  │ (Auth/DB)│ Storage  │   APIs   │ (Alpaca/IBKR/etc)    │     │
│  └──────────┴──────────┴──────────┴──────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
```

## Key Directories

```
src/
├── components/          # Reusable UI components
│   ├── Backtest/       # Backtest visualization components
│   ├── Brokers/        # Broker connection UI
│   ├── Dashboard/      # Dashboard widgets
│   └── Layout/         # App layout components
├── contexts/           # React Context providers
│   ├── AuthContext.jsx
│   ├── StrategyContext.jsx
│   ├── FeedContext.jsx
│   └── AlertContext.jsx
├── pages/              # Route-level components
│   ├── Backtest.jsx    # Strategy backtesting
│   ├── PaperTrading.jsx
│   └── Dashboard.jsx
├── services/           # Business logic
│   ├── backtest/       # Backtesting engine
│   ├── brokers/        # Broker adapters
│   ├── paperTrading/   # Paper trading engine
│   ├── alerts/         # Alert engine
│   ├── marketData/     # Market data providers
│   └── supabase/       # Database services
└── utils/              # Utility functions
```

## Core Systems

### 1. Backtesting Engine (`/services/backtest/`)

Historical strategy simulation with:
- Multiple strategy types (RSI, MA Crossover, etc.)
- Walk-forward validation
- Monte Carlo simulation
- Parameter optimization
- Risk management (stop-loss, take-profit)

See: [backtest-pipeline.md](./backtest-pipeline.md)

### 2. Broker Adapters (`/services/brokers/`)

Multi-broker integration using adapter pattern:
- Alpaca (stocks)
- Interactive Brokers (stocks/options)
- Binance (crypto)
- Coinbase (crypto)

See: [broker-adapters.md](./broker-adapters.md)

### 3. Paper Trading Engine (`/services/paperTrading/`)

Live strategy simulation without real capital:
- Real-time price feeds
- Strategy signal execution
- Portfolio tracking
- Performance metrics

### 4. Alert Engine (`/services/alerts/`)

Price and condition-based alerts:
- Price above/below thresholds
- Volume spikes
- Percent change triggers
- Browser notifications

### 5. Market Data (`/services/marketData/`)

Unified market data interface:
- Multiple provider support (Alpha Vantage, Yahoo, Polygon)
- Automatic failover
- Rate limiting
- Data normalization

See: [data-flow.md](./data-flow.md)

## State Management

### Context Architecture

```
AuthContext
└── Manages: User auth, sessions, protected routes
    └── Provider: <AuthProvider>
    └── Hook: useAuth()

StrategyContext
└── Manages: User strategies, Supabase sync
    └── Provider: <StrategyProvider>
    └── Hook: useStrategies()

FeedContext
└── Manages: Real-time price feeds, WebSocket connections
    └── Provider: <FeedProvider>
    └── Hook: useFeed()

AlertContext
└── Manages: Active alerts, notifications
    └── Provider: <AlertProvider>
    └── Hook: useAlerts()
```

### Backtest State (New Pattern)

The Backtest page uses `useReducer` for complex state:

```javascript
import { useBacktest } from './Backtest'

function BacktestPage() {
  const {
    // Config
    assetClass, selectedSymbols, strategy,
    // Results
    results, benchmarkResults,
    // Actions
    dispatch, actions
  } = useBacktest()
}
```

See: [src/pages/Backtest/MIGRATION_GUIDE.md](../../src/pages/Backtest/MIGRATION_GUIDE.md)

## Data Flow

### Market Data Flow

```
Market API → Provider → Normalizer → Cache → UI Component
     │
     └── WebSocket (real-time) or REST (polling)
```

### Trade Execution Flow

```
Strategy Signal
     │
     ├─→ Paper Trading Engine (simulation)
     │        │
     │        └→ Simulated Fill → Portfolio Update
     │
     └─→ Broker Adapter (live)
              │
              └→ Broker API → Order Fill → Portfolio Update
```

## Security Considerations

1. **API Keys**: Never stored in frontend code
2. **Supabase RLS**: Row-level security for user data
3. **Input Sanitization**: DOMPurify for user content
4. **Auth Guards**: Protected routes require authentication

## Performance Optimizations

1. **Code Splitting**: Lazy-loaded routes
2. **Memoization**: useMemo/useCallback for expensive computations
3. **Virtual Lists**: Large data table virtualization
4. **Web Workers**: Heavy computations (Monte Carlo) in workers

## Testing Strategy

1. **Unit Tests**: Services and utilities (Vitest)
2. **Integration Tests**: API and context interactions
3. **E2E Tests**: Critical user flows (Playwright)

Coverage thresholds:
- Financial services: 85%
- Global: 60%

## Related Documentation

- [Broker Adapters](./broker-adapters.md)
- [Backtest Pipeline](./backtest-pipeline.md)
- [Data Flow](./data-flow.md)
- [Database Schema](../database/supabase-schema.md)
