<div align="center">

```
 _   _  ___  ____ _____ _   _ ____ _____  _    ____
| \ | |/ _ \|  _ \_   _| | | / ___|_   _|/ \  |  _ \
|  \| | | | | |_) || | | |_| \___ \ | | / _ \ | |_) |
| |\  | |_| |  _ < | | |  _  |___) || |/ ___ \|  _ <
|_| \_|\___/|_| \_\|_| |_| |_|____/ |_/_/   \_\_| \_\
```

**A professional-grade trading terminal for strategy backtesting, market analysis, and social trading.**

[![CI](https://github.com/theRadicalSoftware/.northstar-v2/actions/workflows/ci.yml/badge.svg)](https://github.com/theRadicalSoftware/.northstar-v2/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-green.svg)](CHANGELOG.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

NORTHSTAR is a frontend-first trading terminal built with React and Vite. It combines real-time market data, a full-featured backtest engine with Monte Carlo simulation, options analysis with Greeks, and a social layer for strategy sharing and copy trading — all wrapped in a dark, responsive UI designed for serious traders.

## Features

### Market Intelligence
- **Dashboard** — Market overview with portfolio stats, watchlist summaries, and news highlights
- **Watchlists** — Track stocks and crypto with live prices, drag-and-drop reordering
- **Market Lookup** — Search any asset, fetch live quotes, and add to watchlists
- **News Feed** — Filtered, expandable news cards with source attribution
- **Alerts** — Price and technical indicator alerts with notification center

### Backtest Lab
- **Strategy Builder** — Visual condition blocks or code editor (Monaco) for custom strategies
- **Monte Carlo Simulation** — Fan chart visualization with confidence intervals
- **Walk-Forward Analysis** — Out-of-sample validation with timeline display
- **Portfolio Optimization** — Efficient frontier, Black-Litterman model, optimization heatmap
- **Factor Analysis** — Rolling metrics, benchmark comparison (SPY), stress testing
- **Signal Debugger** — Inspect individual trade signals and strategy logic
- **Export** — CSV and PDF reports of backtest results

### Options Analysis
- **Options Chain** — Full chain with strike cards and expiration pills
- **Greeks Display** — Delta, gamma, theta, vega with over-time charts
- **P&L Diagrams** — Interactive profit/loss visualization
- **Expected Move** — Implied volatility range projections

### Social Trading
- **Strategy Browser** — Discover and follow community strategies
- **Leaderboard** — Top-performing traders ranked by returns
- **Copy Trading** — One-click strategy copying with execution controls
- **Strategy Sharing** — Publish backtest results with performance metrics
- **For You Feed** — Posts, polls, charts, alerts, and curated news

### Platform
- **Authentication** — Email, Google, and GitHub OAuth via Supabase
- **Command Palette** — `Cmd+K` for instant navigation
- **Mobile Responsive** — Adaptive layout with bottom nav and PWA install prompt
- **Onboarding** — Welcome tour, getting started checklist
- **Broker Integration** — Tradier and IBKR adapter framework
- **Billing** — Stripe-powered subscription tiers

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 18 |
| Build | Vite 5 |
| Routing | React Router 6 |
| Backend | Supabase (Auth, Database, Realtime, Edge Functions) |
| Charting | Lightweight Charts (TradingView) |
| Code Editor | Monaco Editor |
| Icons | Lucide React |
| Styling | Custom CSS (no framework) |
| Drag & Drop | dnd-kit |
| Virtualization | react-window |
| PDF Export | jsPDF + jspdf-autotable |
| Sanitization | DOMPurify |
| Linting | ESLint + Prettier |
| Testing | Vitest + Testing Library + Playwright |
| Git Hooks | Husky + lint-staged |
| CI/CD | GitHub Actions |

## Quick Start

### Prerequisites

- Node.js 18+ (recommended: 20.x)
- npm 9+

### Installation

```bash
git clone https://github.com/theRadicalSoftware/.northstar-v2.git
cd .northstar-v2
npm install
```

### Environment Setup

Create a `.env.local` file in the project root:

```env
# Supabase (required for auth and cloud features)
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key

# Market Data APIs (optional — for enhanced data)
VITE_POLYGON_KEY=your_polygon_api_key
VITE_ALPHA_VANTAGE_KEY=your_alpha_vantage_key
VITE_TRADIER_TOKEN=your_tradier_token
```

> The app works without API keys in demo mode using Yahoo Finance and CoinGecko via dev proxies.

### Run

```bash
npm run dev        # Start dev server at http://localhost:5173
npm run build      # Production build
npm run preview    # Preview production build
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm test` | Run Vitest in watch mode |
| `npm run test:run` | Run tests once |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run lint` | Check ESLint |
| `npm run lint:fix` | Auto-fix ESLint issues |
| `npm run format` | Format with Prettier |

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── AIGuide/         #   AI-powered tooltips
│   ├── Alerts/          #   Alert manager
│   ├── Auth/            #   Authentication modal
│   ├── Backtest/        #   Charts, Monte Carlo, optimization panels
│   ├── Brokers/         #   Broker connection UI
│   ├── CommandPalette/  #   Cmd+K quick navigation
│   ├── Dashboard/       #   Market overview, watchlist, news cards
│   ├── Feed/            #   Posts, polls, charts, alerts
│   ├── Layout/          #   Header, sidebar, user profile
│   ├── Mobile/          #   Responsive nav, install prompt
│   ├── Onboarding/      #   Tour, welcome modal, checklist
│   ├── Options/         #   Chain, Greeks, P&L diagrams
│   ├── Social/          #   Strategy browser, leaderboard, copy trading
│   ├── StrategyBuilder/ #   Visual + code editor for strategies
│   └── common/          #   Card, Toast, Toggle, Logo, Spinner
├── contexts/            # React Context providers (Auth, Watchlist, Strategy, etc.)
├── hooks/               # Custom React hooks
├── pages/               # Route-level components
│   ├── Backtest/        #   Backtest lab with tabbed sub-panels
│   └── Legal/           #   Terms, Privacy, Disclaimer
├── services/            # Business logic (no React dependencies)
│   ├── alerts/          #   Alert engine
│   ├── backtest/        #   Backtest execution, Monte Carlo, optimization
│   ├── brokers/         #   Tradier, IBKR adapters
│   ├── feed/            #   Personalized feed service
│   ├── marketData/      #   Price data providers
│   ├── news/            #   News aggregation
│   ├── notifications/   #   Push notification service
│   ├── options/         #   Options chain and Greeks calculation
│   ├── social/          #   Copy trading, leaderboard, strategy sharing
│   ├── storage/         #   Local persistence layer
│   ├── stripe/          #   Payment integration
│   └── supabase/        #   Supabase client and queries
├── styles/              # Global and page-level CSS
├── data/                # Static catalogs (stock/crypto metadata)
├── utils/               # Shared utilities (formatters, auth guards, CSV export)
└── test/                # Test setup and mocks
```

## API Integrations

| Provider | Purpose | Required |
|----------|---------|----------|
| [Supabase](https://supabase.com) | Auth, database, realtime, edge functions | Yes |
| [Yahoo Finance](https://finance.yahoo.com) | Stock quotes and historical data | No (dev proxy) |
| [CoinGecko](https://coingecko.com) | Crypto prices and metadata | No (dev proxy) |
| [Polygon.io](https://polygon.io) | Market data, options, and fundamentals | No |
| [Tradier](https://tradier.com) | Brokerage and options data | No |
| [Alpha Vantage](https://alphavantage.co) | Stock and economic data | No |
| [Stripe](https://stripe.com) | Payment processing | No |

See the [API Integration Guide](docs/API_INTEGRATION_GUIDE.md) for detailed setup instructions.

## Documentation

| Document | Description |
|----------|-------------|
| [Architecture Overview](docs/CODEMAPS/INDEX.md) | System architecture and codemaps index |
| [API Integration Guide](docs/API_INTEGRATION_GUIDE.md) | External API setup and configuration |
| [Development Workflow](docs/DEVELOPMENT_WORKFLOW.md) | Development practices and test coverage |
| [Utilities Reference](docs/CODEMAPS/utilities.md) | Shared utilities module documentation |
| [Backtest Pipeline](docs/architecture/backtest-pipeline.md) | Backtest engine architecture |
| [Data Flow](docs/architecture/data-flow.md) | Application data flow diagrams |
| [Broker Adapters](docs/architecture/broker-adapters.md) | Brokerage integration patterns |
| [Supabase Schema](docs/database/supabase-schema.md) | Database schema reference |
| [Changelog](CHANGELOG.md) | Release history |

## Contributing

We welcome contributions! Please read our [Contributing Guide](CONTRIBUTING.md) for details on:

- Development setup and environment configuration
- Code style (ESLint + Prettier) and commit conventions
- Testing requirements and coverage thresholds
- Pull request process and CI checks

## Security

Found a vulnerability? Please review our [Security Policy](SECURITY.md) for responsible disclosure instructions. **Do not open public issues for security reports.**

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

<div align="center">

Built by [theRadicalSoftware](https://github.com/theRadicalSoftware)

</div>
