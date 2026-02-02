# NORTHSTAR-v2 Codemaps Index

**Last Updated:** 2026-01-29

This directory contains architectural maps of the NORTHSTAR-v2 codebase. Each codemap documents a specific area of the application, including its structure, key modules, and dependencies.

## Available Codemaps

| Codemap | Description | Entry Points |
|---------|-------------|--------------|
| [utilities.md](./utilities.md) | Shared utilities for auth, logging, audio, formatting, and exports | `src/utils/*.js` |

## Architecture Overview

```
NORTHSTAR-v2/
|-- src/
|   |-- components/     # React UI components
|   |-- contexts/       # React contexts (Auth, Theme, etc.)
|   |-- data/           # Static data and catalogs
|   |-- hooks/          # Custom React hooks
|   |-- pages/          # Route-level page components
|   |-- services/       # Business logic and API integrations
|   |   |-- alerts/     # Price alert management
|   |   |-- backtest/   # Backtesting engine
|   |   |-- brokers/    # Broker integrations (IBKR, Tradier)
|   |   |-- feed/       # Personalized feed service
|   |   |-- futures/    # Futures data handling
|   |   |-- marketData/ # Real-time market data
|   |   |-- options/    # Options data and calculations
|   |   |-- paperTrading/ # Paper trading simulation
|   |   |-- social/     # Social features (copy trading, leaderboard)
|   |   |-- storage/    # Local/remote storage adapters
|   |   |-- supabase/   # Supabase client and queries
|   |-- styles/         # CSS stylesheets
|   |-- test/           # Test utilities and mocks
|   |-- utils/          # Shared utility functions
|-- docs/               # Documentation
|-- public/             # Static assets
|-- scripts/            # Build and automation scripts
```

## Key Dependencies

| Dependency | Purpose | Used By |
|------------|---------|---------|
| React 18 | UI framework | All components |
| React Router | Client-side routing | App.jsx, pages/* |
| Supabase | Backend database and auth | services/supabase/*, social/* |
| Vite | Build tool and dev server | Build configuration |

## Cross-Cutting Concerns

### Authentication
- **Context:** `src/contexts/AuthContext.jsx`
- **Guards:** `src/utils/authGuards.js`
- **Pattern:** Supabase auth with async client initialization

### Error Handling
- **Logger:** `src/utils/logger.js`
- **Pattern:** Module-prefixed logging with safe error messages for users

### Security
- **Input Validation:** Field whitelisting in social services
- **SQL Injection Prevention:** Sanitized search inputs in strategy sharing
- **BOLA Prevention:** User ID validation on private resource access

## Related Documentation

- [README.md](../../README.md) - Project overview and setup
- [DEVELOPMENT_WORKFLOW.md](../DEVELOPMENT_WORKFLOW.md) - Development practices
- [API_INTEGRATION_GUIDE.md](../API_INTEGRATION_GUIDE.md) - External API setup
