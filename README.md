# Northstar v2

Northstar v2 is a streamlined, frontend-first trading terminal inspired by the original Northstar platform. It focuses on a clean, elegant UI with core workflows: dashboard insights, watchlists, market lookup, news, backtesting, and social strategies. The app uses real data sources (Polygon, Yahoo Finance, CoinGecko, Tradier) with localStorage caching for persistence.

## Features
- Dark, modern dashboard with market overview and quick stats
- Watchlists for stocks and crypto
- Market lookup with live price fetch and add-to-watchlist
- News feed with filters and expanded cards
- Backtest lab with strategy controls, performance metrics, and tabs
- Social strategies discovery and follow state

## Tech Stack
- React 18 + Vite
- React Router
- Lucide icons
- Custom CSS (no framework)

## Requirements
- Node.js 18+ (recommended 20+)
- npm 9+

## Getting Started
1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the dev server:
   ```bash
   npm run dev
   ```

3. Open the app:
   ```
   http://localhost:5173
   ```
   (If the port is busy, Vite will choose the next available port and show it in the terminal.)

## Available Scripts
- `npm run dev` - Start the development server
- `npm run build` - Create a production build
- `npm run preview` - Preview the production build locally

## Project Structure
```
src/
  components/      # Reusable UI components
  contexts/        # React contexts (Auth, Theme)
  pages/           # Route-level pages
  services/        # Data lookup and API helpers
    social/        # Copy trading, leaderboard, strategy sharing
    feed/          # Personalized feed service
  styles/          # Global and page styles
  data/            # Local catalogs (stock/crypto metadata)
  utils/           # Shared utilities (see below)
```

### Utilities (`src/utils/`)

| Module | Purpose |
|--------|---------|
| `authGuards.js` | Authentication and Supabase connectivity guards |
| `audio.js` | Web Audio API notification sounds |
| `logger.js` | Module-prefixed logging with safe error handling |
| `formatters.js` | Currency, percentage, and date formatting |
| `csvExport.js` | CSV and PDF export for backtest results |

See [docs/CODEMAPS/utilities.md](docs/CODEMAPS/utilities.md) for detailed documentation.

## Notes on Market Data
Market lookup and live pricing use Yahoo Finance (stocks) and CoinGecko (crypto) via local dev proxies. If you run into rate limits in development, wait briefly or reduce refresh frequency. For production use, a backend proxy with caching is recommended.

## Documentation

| Document | Description |
|----------|-------------|
| [docs/CODEMAPS/INDEX.md](docs/CODEMAPS/INDEX.md) | Architecture overview and codemaps index |
| [docs/CODEMAPS/utilities.md](docs/CODEMAPS/utilities.md) | Utilities module documentation |
| [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md) | Development practices and test coverage |
| [docs/API_INTEGRATION_GUIDE.md](docs/API_INTEGRATION_GUIDE.md) | External API setup (Polygon, Tradier, IBKR) |

## Roadmap Ideas
- Backend proxy with caching for stable market data
- Authentication and user profiles
- API-driven news aggregation

## License
MIT
