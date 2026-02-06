/**
 * Onboarding Tour Definitions
 *
 * Step-by-step guided tours for different parts of the application.
 * Used with react-joyride for interactive walkthroughs.
 */

/**
 * Dashboard tour steps
 */
export const DASHBOARD_TOUR = {
  id: 'dashboard',
  name: 'Dashboard Overview',
  description: 'Learn how to navigate your trading dashboard',
  steps: [
    {
      target: '[data-tour="market-overview"]',
      title: 'Market Overview',
      content:
        'Track major market indices and get a quick pulse on market conditions. Green indicates gains, red shows losses.',
      placement: 'bottom',
      disableBeacon: true,
    },
    {
      target: '[data-tour="watchlist"]',
      title: 'Your Watchlist',
      content:
        "Keep track of stocks and crypto you're interested in. Click any symbol to see more details.",
      placement: 'right',
    },
    {
      target: '[data-tour="quick-actions"]',
      title: 'Quick Actions',
      content:
        'Jump straight to key features: run a backtest, create a strategy, or start paper trading.',
      placement: 'left',
    },
    {
      target: '[data-tour="news-feed"]',
      title: 'News Feed',
      content:
        'Stay informed with the latest financial news. Filter by topic or search for specific stories.',
      placement: 'top',
    },
  ],
}

/**
 * Backtest page tour steps
 */
export const BACKTEST_TOUR = {
  id: 'backtest',
  name: 'Strategy Backtesting',
  description: 'Learn how to test trading strategies on historical data',
  steps: [
    {
      target: '[data-tour="asset-selector"]',
      title: 'Select Your Assets',
      content:
        'Choose which stocks or cryptocurrencies to test your strategy against. You can select multiple assets for portfolio backtesting.',
      placement: 'right',
      disableBeacon: true,
    },
    {
      target: '[data-tour="strategy-selector"]',
      title: 'Choose a Strategy',
      content:
        'Pick from built-in strategies like RSI Momentum or Moving Average Crossover, or use your own custom strategies.',
      placement: 'right',
    },
    {
      target: '[data-tour="date-range"]',
      title: 'Set Date Range',
      content:
        'Define the historical period to test. Longer periods give more reliable results but take longer to process.',
      placement: 'right',
    },
    {
      target: '[data-tour="strategy-params"]',
      title: 'Customize Parameters',
      content:
        'Fine-tune your strategy settings. Each strategy has different parameters you can adjust.',
      placement: 'left',
    },
    {
      target: '[data-tour="run-backtest"]',
      title: 'Run Backtest',
      content:
        'Click here to start the backtest. Results will show performance metrics, trade history, and charts.',
      placement: 'top',
    },
    {
      target: '[data-tour="results-tabs"]',
      title: 'View Results',
      content:
        'After running, explore different views: Performance metrics, Trade log, Analytics, and Charts.',
      placement: 'bottom',
    },
  ],
}

/**
 * Strategy Builder tour steps
 */
export const STRATEGY_BUILDER_TOUR = {
  id: 'strategyBuilder',
  name: 'Strategy Builder',
  description: 'Learn how to create custom trading strategies',
  steps: [
    {
      target: '[data-tour="template-selector"]',
      title: 'Start with a Template',
      content:
        'Choose a template to learn how strategies work. Templates include common patterns like RSI and Moving Average strategies.',
      placement: 'bottom',
      disableBeacon: true,
    },
    {
      target: '[data-tour="code-editor"]',
      title: 'Code Editor',
      content:
        'Write your strategy logic in JavaScript. The strategy receives price data and indicators, and returns buy/sell signals.',
      placement: 'right',
    },
    {
      target: '[data-tour="available-indicators"]',
      title: 'Available Indicators',
      content:
        'Your strategy has access to pre-calculated indicators: RSI, MACD, Bollinger Bands, moving averages, and more.',
      placement: 'left',
    },
    {
      target: '[data-tour="test-strategy"]',
      title: 'Test Your Strategy',
      content: 'Click to run a quick backtest and validate your strategy logic before saving.',
      placement: 'top',
    },
    {
      target: '[data-tour="save-strategy"]',
      title: 'Save Strategy',
      content:
        'Save your strategy to use in backtests. Saved strategies appear in the strategy selector.',
      placement: 'top',
    },
  ],
}

/**
 * Visual Strategy Builder tour
 */
export const VISUAL_BUILDER_TOUR = {
  id: 'visualBuilder',
  name: 'Visual Strategy Builder',
  description: 'Create strategies without writing code',
  steps: [
    {
      target: '[data-tour="entry-rules"]',
      title: 'Entry Rules',
      content:
        'Define when to buy. Add conditions like "RSI below 30" or "Price above 200-day moving average".',
      placement: 'right',
      disableBeacon: true,
    },
    {
      target: '[data-tour="exit-rules"]',
      title: 'Exit Rules',
      content:
        'Define when to sell. Set take-profit targets, stop-losses, or indicator-based exits.',
      placement: 'right',
    },
    {
      target: '[data-tour="indicator-picker"]',
      title: 'Add Indicators',
      content:
        'Choose from 20+ technical indicators. Click to add them to your entry or exit conditions.',
      placement: 'left',
    },
    {
      target: '[data-tour="condition-logic"]',
      title: 'Condition Logic',
      content:
        'Combine conditions with AND/OR logic. All AND conditions must be true; any OR condition triggers.',
      placement: 'bottom',
    },
  ],
}

/**
 * Paper Trading tour
 */
export const PAPER_TRADING_TOUR = {
  id: 'paperTrading',
  name: 'Paper Trading',
  description: 'Practice trading with virtual money',
  steps: [
    {
      target: '[data-tour="portfolio-value"]',
      title: 'Portfolio Value',
      content: 'Track your virtual portfolio value. You start with $100,000 in paper money.',
      placement: 'bottom',
      disableBeacon: true,
    },
    {
      target: '[data-tour="place-order"]',
      title: 'Place Orders',
      content:
        'Buy and sell assets using market or limit orders. Trades execute at real-time prices.',
      placement: 'right',
    },
    {
      target: '[data-tour="positions"]',
      title: 'Your Positions',
      content: 'View your current holdings, entry prices, and profit/loss for each position.',
      placement: 'left',
    },
    {
      target: '[data-tour="trade-history"]',
      title: 'Trade History',
      content: 'Review all your paper trades. Use this to analyze your trading performance.',
      placement: 'top',
    },
  ],
}

/**
 * All tours indexed by ID
 */
export const TOURS = {
  dashboard: DASHBOARD_TOUR,
  backtest: BACKTEST_TOUR,
  strategyBuilder: STRATEGY_BUILDER_TOUR,
  visualBuilder: VISUAL_BUILDER_TOUR,
  paperTrading: PAPER_TRADING_TOUR,
}

/**
 * Getting started checklist items
 */
export const GETTING_STARTED_CHECKLIST = [
  {
    id: 'complete_dashboard_tour',
    title: 'Explore the Dashboard',
    description: 'Take the guided tour of your trading dashboard',
    tourId: 'dashboard',
  },
  {
    id: 'add_watchlist_item',
    title: 'Add to Watchlist',
    description: 'Add a stock or crypto to track',
    action: 'navigate',
    path: '/watchlists',
  },
  {
    id: 'run_first_backtest',
    title: 'Run Your First Backtest',
    description: 'Test a strategy on historical data',
    action: 'navigate',
    path: '/backtest',
  },
  {
    id: 'create_custom_strategy',
    title: 'Create a Strategy',
    description: 'Build a custom trading strategy',
    action: 'navigate',
    path: '/profile?tab=strategies',
  },
]

/**
 * Get tour by ID
 */
export function getTour(tourId) {
  return TOURS[tourId] || null
}

/**
 * Get all available tours
 */
export function getAllTours() {
  return Object.values(TOURS)
}
