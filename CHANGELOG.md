# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-02-07

### Added

- Dark, modern dashboard with market overview and quick stats
- Watchlists for stocks and crypto with drag-and-drop reordering
- Market lookup with live price fetch (Yahoo Finance, CoinGecko)
- News feed with filters, expanded cards, and source attribution
- Backtest lab with strategy controls, performance metrics, and tabbed results
  - Monte Carlo simulation with fan chart visualization
  - Walk-forward analysis with timeline display
  - Factor analysis and rolling metrics charts
  - Efficient frontier and Black-Litterman portfolio optimization
  - Optimization heatmap and parameter sweep
  - Signal debugger and strategy inspector
  - Stress testing and data quality validation
  - Benchmark comparison (SPY)
  - CSV and PDF export of results
- Social strategies discovery, follow state, and strategy sharing
  - Strategy browser and leaderboard
  - Copy trading with execution modal
  - Share strategy modal from backtest
- Options analysis page with Greeks display, P&L diagrams, and expiration pills
- For You feed with posts, polls, charts, alerts, and news cards
- Command palette (Cmd+K) for quick navigation
- Alert manager with price and technical indicator alerts
- User authentication via Supabase (email, Google, GitHub OAuth)
- Onboarding tour, welcome modal, and getting started checklist
- User preferences and settings pages
- Billing and pricing pages with Stripe integration
- Mobile-responsive layout with bottom navigation and install prompt
- Strategy builder with visual condition blocks and code editor
- Broker connection dashboard (Tradier, IBKR adapters)
- Notification center
- Legal pages (Terms of Service, Privacy Policy, Disclaimer)
- CI/CD pipeline with ESLint, Prettier, Vitest, and build checks
- Comprehensive test suite for critical financial services
- Architecture documentation and codemaps

### Technical

- React 18 + Vite build system
- React Router for client-side routing
- Supabase for authentication, database, and real-time subscriptions
- Lightweight Charts (TradingView) for financial charting
- Monaco Editor for strategy code editing
- Lucide React for iconography
- Custom CSS design system (no framework)
- Husky + lint-staged for pre-commit hooks
- Vitest + Testing Library for unit/integration tests
- Playwright for end-to-end tests

[0.1.0]: https://github.com/theRadicalSoftware/.northstar-v2/releases/tag/v0.1.0
