# Northstar v2

Northstar v2 is a streamlined, frontend-first trading terminal inspired by the original Northstar platform. It focuses on a clean, elegant UI with core workflows: dashboard insights, watchlists, market lookup, news, backtesting, and social strategies. The current build uses dummy data where needed and live lookups for market search and pricing.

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
  pages/           # Route-level pages
  services/        # Data lookup and API helpers
  styles/          # Global and page styles
  data/            # Dummy data and local catalogs
  utils/           # Formatters and helpers
```

## Notes on Market Data
Market lookup and live pricing use Yahoo Finance (stocks) and CoinGecko (crypto) via local dev proxies. If you run into rate limits in development, wait briefly or reduce refresh frequency. For production use, a backend proxy with caching is recommended.

## Roadmap Ideas
- Backend proxy with caching for stable market data
- Authentication and user profiles
- Persistent watchlists
- API-driven news aggregation

## License
MIT
