import { useState } from 'react'
import {
  FlaskConical,
  Play,
  TrendingUp,
  TrendingDown,
  Target,
  AlertTriangle,
  BarChart2,
  Calendar,
  DollarSign,
  Check,
  X,
  Percent,
  Activity,
  PieChart,
  LineChart,
  List,
  ChevronDown,
  Zap,
  Info,
  RotateCcw
} from 'lucide-react'
import Card from '../components/common/Card'
import { formatCurrency } from '../utils/formatters'

// Popular symbols for quick selection
const stockSymbols = [
  { symbol: 'AAPL', name: 'Apple' },
  { symbol: 'GOOGL', name: 'Google' },
  { symbol: 'MSFT', name: 'Microsoft' },
  { symbol: 'AMZN', name: 'Amazon' },
  { symbol: 'NVDA', name: 'NVIDIA' },
  { symbol: 'TSLA', name: 'Tesla' },
  { symbol: 'META', name: 'Meta' },
  { symbol: 'SPY', name: 'S&P 500 ETF' },
]

const cryptoSymbols = [
  { symbol: 'BTC', name: 'Bitcoin' },
  { symbol: 'ETH', name: 'Ethereum' },
  { symbol: 'SOL', name: 'Solana' },
  { symbol: 'XRP', name: 'Ripple' },
  { symbol: 'ADA', name: 'Cardano' },
  { symbol: 'DOGE', name: 'Dogecoin' },
]

// Pre-built strategies
const strategies = [
  { id: 'rsi_momentum', name: 'RSI Momentum', description: 'Buy oversold, sell overbought', risk: 'moderate' },
  { id: 'ma_crossover', name: 'Moving Average Crossover', description: '50/200 day MA strategy', risk: 'low' },
  { id: 'breakout', name: 'Breakout Strategy', description: 'Buy on 52-week highs', risk: 'high' },
  { id: 'mean_reversion', name: 'Mean Reversion', description: 'Buy dips, sell rallies', risk: 'moderate' },
  { id: 'trend_following', name: 'Trend Following', description: 'Follow the trend with stops', risk: 'moderate' },
]

// Enhanced dummy results
const dummyResults = {
  totalReturn: 24.5,
  sharpeRatio: 1.42,
  maxDrawdown: -8.3,
  winRate: 62,
  profitFactor: 2.1,
  totalTrades: 18,
  winningTrades: 11,
  losingTrades: 7,
  avgWin: 8.2,
  avgLoss: -4.1,
  largestWin: 15.3,
  largestLoss: -6.8,
  avgHoldingDays: 12,
  initialCapital: 10000,
  finalValue: 12450,
  totalProfit: 2450,
  equityCurve: [10000, 10250, 10100, 10450, 10800, 10600, 11200, 10900, 11400, 11800, 12100, 12450],
  monthlyReturns: [2.5, -1.5, 3.5, 3.3, -1.9, 5.6, -2.7, 4.5, 3.5, 2.5, 2.3, 2.9],
  trades: [
    { id: 1, symbol: 'AAPL', type: 'BUY', date: '2023-01-15', price: 142.50, shares: 35, pnl: 523.25, pnlPercent: 10.5 },
    { id: 2, symbol: 'AAPL', type: 'SELL', date: '2023-02-28', price: 157.45, shares: 35, pnl: 523.25, pnlPercent: 10.5 },
    { id: 3, symbol: 'GOOGL', type: 'BUY', date: '2023-03-10', price: 94.20, shares: 50, pnl: -142.50, pnlPercent: -3.0 },
    { id: 4, symbol: 'GOOGL', type: 'SELL', date: '2023-03-25', price: 91.35, shares: 50, pnl: -142.50, pnlPercent: -3.0 },
    { id: 5, symbol: 'MSFT', type: 'BUY', date: '2023-04-05', price: 288.30, shares: 17, pnl: 612.00, pnlPercent: 12.5 },
  ],
}

function Backtest() {
  const [assetClass, setAssetClass] = useState('stocks')
  const [selectedSymbols, setSelectedSymbols] = useState(['AAPL', 'MSFT'])
  const [strategy, setStrategy] = useState('rsi_momentum')
  const [startDate, setStartDate] = useState('2023-01-01')
  const [endDate, setEndDate] = useState('2024-01-01')
  const [capital, setCapital] = useState('10000')
  const [commission, setCommission] = useState('0.001')
  const [results, setResults] = useState(null)
  const [isRunning, setIsRunning] = useState(false)
  const [resultsTab, setResultsTab] = useState('performance')

  const symbols = assetClass === 'stocks' ? stockSymbols : cryptoSymbols

  const toggleSymbol = (symbol) => {
    setSelectedSymbols(prev =>
      prev.includes(symbol)
        ? prev.filter(s => s !== symbol)
        : [...prev, symbol]
    )
  }

  const handleRunBacktest = () => {
    if (selectedSymbols.length === 0) return
    setIsRunning(true)
    setTimeout(() => {
      setResults({ ...dummyResults, symbols: selectedSymbols })
      setIsRunning(false)
    }, 2000)
  }

  const handleReset = () => {
    setResults(null)
    setSelectedSymbols(['AAPL', 'MSFT'])
    setStrategy('rsi_momentum')
    setStartDate('2023-01-01')
    setEndDate('2024-01-01')
    setCapital('10000')
  }

  const selectedStrategy = strategies.find(s => s.id === strategy)
  const isPositive = results?.totalReturn >= 0

  return (
    <div className="page-container backtest-page">
      {/* Header with results summary if available */}
      <div className="backtest-header">
        <div className="page-header">
          <h1 className="page-title">
            <FlaskConical size={28} />
            Backtest Laboratory
          </h1>
          <p className="page-subtitle">Test your trading strategies with historical data</p>
        </div>

        {results && (
          <div className="backtest-summary-bar">
            <div className="summary-item">
              <span className="summary-label">Strategy</span>
              <span className="summary-value">{selectedStrategy?.name}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Period</span>
              <span className="summary-value">{startDate} → {endDate}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Symbols</span>
              <span className="summary-value">{results.symbols.join(', ')}</span>
            </div>
            <div className={`summary-item highlight ${isPositive ? 'positive' : 'negative'}`}>
              <span className="summary-label">Return</span>
              <span className="summary-value">{isPositive ? '+' : ''}{results.totalReturn}%</span>
            </div>
          </div>
        )}
      </div>

      <div className="backtest-layout">
        {/* Left Panel - Configuration */}
        <div className="backtest-config">
          {/* Asset Class Toggle */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Asset Class</h3>
            </div>
            <div className="asset-toggle">
              <button
                className={`asset-btn ${assetClass === 'stocks' ? 'active' : ''}`}
                onClick={() => { setAssetClass('stocks'); setSelectedSymbols(['AAPL', 'MSFT']); }}
              >
                <BarChart2 size={16} />
                Stocks
              </button>
              <button
                className={`asset-btn ${assetClass === 'crypto' ? 'active' : ''}`}
                onClick={() => { setAssetClass('crypto'); setSelectedSymbols(['BTC', 'ETH']); }}
              >
                <Activity size={16} />
                Crypto
              </button>
            </div>
          </Card>

          {/* Symbol Selection */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Symbols</h3>
              <span className="selection-count">{selectedSymbols.length} selected</span>
            </div>
            <div className="symbol-grid">
              {symbols.map(s => (
                <button
                  key={s.symbol}
                  className={`symbol-chip ${selectedSymbols.includes(s.symbol) ? 'selected' : ''}`}
                  onClick={() => toggleSymbol(s.symbol)}
                >
                  {selectedSymbols.includes(s.symbol) && <Check size={12} />}
                  <span className="symbol-chip-symbol">{s.symbol}</span>
                </button>
              ))}
            </div>
            <div className="symbol-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedSymbols(symbols.map(s => s.symbol))}>
                Select All
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedSymbols([])}>
                Clear
              </button>
            </div>
          </Card>

          {/* Strategy Selection */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Strategy</h3>
            </div>
            <div className="strategy-select-wrapper">
              <select
                className="strategy-select"
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
              >
                {strategies.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <ChevronDown size={16} className="select-arrow" />
            </div>
            {selectedStrategy && (
              <div className="strategy-info">
                <p className="strategy-description">{selectedStrategy.description}</p>
                <span className={`risk-badge risk-${selectedStrategy.risk}`}>
                  {selectedStrategy.risk} risk
                </span>
              </div>
            )}
          </Card>

          {/* Date Range */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Date Range</h3>
            </div>
            <div className="date-inputs">
              <div className="date-field">
                <label>Start</label>
                <div className="date-input-wrapper">
                  <Calendar size={14} />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="date-field">
                <label>End</label>
                <div className="date-input-wrapper">
                  <Calendar size={14} />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Capital & Costs */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Capital & Costs</h3>
            </div>
            <div className="capital-inputs">
              <div className="capital-field">
                <label>Initial Capital</label>
                <div className="capital-input-wrapper">
                  <DollarSign size={14} />
                  <input
                    type="number"
                    value={capital}
                    onChange={(e) => setCapital(e.target.value)}
                    placeholder="10000"
                  />
                </div>
              </div>
              <div className="capital-field">
                <label>Commission</label>
                <div className="capital-input-wrapper">
                  <Percent size={14} />
                  <input
                    type="number"
                    value={commission}
                    onChange={(e) => setCommission(e.target.value)}
                    placeholder="0.001"
                    step="0.001"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Action Buttons */}
          <div className="backtest-actions">
            <button
              className="btn btn-primary btn-lg btn-run"
              onClick={handleRunBacktest}
              disabled={isRunning || selectedSymbols.length === 0}
            >
              {isRunning ? (
                <>
                  <span className="loading-spinner" />
                  Running Backtest...
                </>
              ) : (
                <>
                  <Play size={18} />
                  Run Backtest
                </>
              )}
            </button>
            {results && (
              <button className="btn btn-secondary btn-lg" onClick={handleReset}>
                <RotateCcw size={16} />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Right Panel - Results */}
        <div className="backtest-results">
          {results ? (
            <>
              {/* Key Metrics Cards */}
              <div className="metrics-row">
                <div className={`metric-card primary ${isPositive ? 'positive' : 'negative'}`}>
                  <div className="metric-icon">
                    {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{isPositive ? '+' : ''}{results.totalReturn}%</span>
                    <span className="metric-label">Total Return</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon blue">
                    <Activity size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.sharpeRatio}</span>
                    <span className="metric-label">Sharpe Ratio</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon orange">
                    <AlertTriangle size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value negative">{results.maxDrawdown}%</span>
                    <span className="metric-label">Max Drawdown</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon green">
                    <Target size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.winRate}%</span>
                    <span className="metric-label">Win Rate</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon purple">
                    <Zap size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.profitFactor}</span>
                    <span className="metric-label">Profit Factor</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon">
                    <BarChart2 size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.totalTrades}</span>
                    <span className="metric-label">Total Trades</span>
                  </div>
                </div>
              </div>

              {/* Results Tabs */}
              <Card className="results-detail-card">
                <div className="results-tabs">
                  <button
                    className={`results-tab ${resultsTab === 'performance' ? 'active' : ''}`}
                    onClick={() => setResultsTab('performance')}
                  >
                    <LineChart size={14} />
                    Performance
                  </button>
                  <button
                    className={`results-tab ${resultsTab === 'trades' ? 'active' : ''}`}
                    onClick={() => setResultsTab('trades')}
                  >
                    <List size={14} />
                    Trades
                  </button>
                  <button
                    className={`results-tab ${resultsTab === 'analysis' ? 'active' : ''}`}
                    onClick={() => setResultsTab('analysis')}
                  >
                    <PieChart size={14} />
                    Analysis
                  </button>
                </div>

                <div className="results-tab-content">
                  {resultsTab === 'performance' && (
                    <div className="performance-tab">
                      {/* Equity Curve */}
                      <div className="chart-section">
                        <h4>Equity Curve</h4>
                        <div className="equity-chart">
                          <div className="equity-curve-visual">
                            {results.equityCurve.map((value, index) => {
                              const minVal = Math.min(...results.equityCurve) * 0.95
                              const maxVal = Math.max(...results.equityCurve) * 1.05
                              const height = ((value - minVal) / (maxVal - minVal)) * 100
                              const isLast = index === results.equityCurve.length - 1
                              return (
                                <div key={index} className="equity-point-container">
                                  <div
                                    className={`equity-point ${isLast ? 'highlight' : ''}`}
                                    style={{ bottom: `${height}%` }}
                                  >
                                    {isLast && (
                                      <span className="equity-tooltip">{formatCurrency(value)}</span>
                                    )}
                                  </div>
                                  {index > 0 && (
                                    <svg className="equity-line" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <line
                                        x1="0"
                                        y1={100 - ((results.equityCurve[index - 1] - minVal) / (maxVal - minVal)) * 100}
                                        x2="100"
                                        y2={100 - height}
                                        stroke="var(--accent-primary)"
                                        strokeWidth="2"
                                      />
                                    </svg>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                          <div className="equity-x-axis">
                            <span>{startDate}</span>
                            <span>{endDate}</span>
                          </div>
                        </div>
                      </div>

                      {/* Monthly Returns */}
                      <div className="chart-section">
                        <h4>Monthly Returns</h4>
                        <div className="monthly-returns">
                          {results.monthlyReturns.map((ret, i) => (
                            <div key={i} className="monthly-bar-container">
                              <div
                                className={`monthly-bar ${ret >= 0 ? 'positive' : 'negative'}`}
                                style={{ height: `${Math.abs(ret) * 8}px` }}
                              />
                              <span className="monthly-label">{['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {resultsTab === 'trades' && (
                    <div className="trades-tab">
                      <div className="trades-table">
                        <div className="trades-header">
                          <span>Symbol</span>
                          <span>Type</span>
                          <span>Date</span>
                          <span>Price</span>
                          <span>Shares</span>
                          <span>P&L</span>
                        </div>
                        {results.trades.map(trade => (
                          <div key={trade.id} className="trades-row">
                            <span className="trade-symbol">{trade.symbol}</span>
                            <span className={`trade-type ${trade.type.toLowerCase()}`}>{trade.type}</span>
                            <span className="trade-date">{trade.date}</span>
                            <span className="trade-price">{formatCurrency(trade.price)}</span>
                            <span className="trade-shares">{trade.shares}</span>
                            <span className={`trade-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}>
                              {trade.pnl >= 0 ? '+' : ''}{formatCurrency(trade.pnl)}
                              <small>({trade.pnlPercent >= 0 ? '+' : ''}{trade.pnlPercent}%)</small>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {resultsTab === 'analysis' && (
                    <div className="analysis-tab">
                      <div className="analysis-grid">
                        <div className="analysis-section">
                          <h4>Win/Loss Breakdown</h4>
                          <div className="win-loss-visual">
                            <div className="win-bar" style={{ width: `${results.winRate}%` }}>
                              <span>{results.winningTrades} wins</span>
                            </div>
                            <div className="loss-bar" style={{ width: `${100 - results.winRate}%` }}>
                              <span>{results.losingTrades} losses</span>
                            </div>
                          </div>
                        </div>

                        <div className="analysis-section">
                          <h4>Trade Statistics</h4>
                          <div className="stats-list">
                            <div className="stat-row">
                              <span>Average Win</span>
                              <span className="positive">+{results.avgWin}%</span>
                            </div>
                            <div className="stat-row">
                              <span>Average Loss</span>
                              <span className="negative">{results.avgLoss}%</span>
                            </div>
                            <div className="stat-row">
                              <span>Largest Win</span>
                              <span className="positive">+{results.largestWin}%</span>
                            </div>
                            <div className="stat-row">
                              <span>Largest Loss</span>
                              <span className="negative">{results.largestLoss}%</span>
                            </div>
                            <div className="stat-row">
                              <span>Avg Holding Period</span>
                              <span>{results.avgHoldingDays} days</span>
                            </div>
                          </div>
                        </div>

                        <div className="analysis-section">
                          <h4>Portfolio Summary</h4>
                          <div className="stats-list">
                            <div className="stat-row">
                              <span>Initial Capital</span>
                              <span>{formatCurrency(results.initialCapital)}</span>
                            </div>
                            <div className="stat-row">
                              <span>Final Value</span>
                              <span className="highlight">{formatCurrency(results.finalValue)}</span>
                            </div>
                            <div className="stat-row">
                              <span>Total Profit</span>
                              <span className="positive">+{formatCurrency(results.totalProfit)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            </>
          ) : (
            <Card className="results-empty">
              <div className="empty-state-large">
                <div className="empty-icon">
                  <FlaskConical size={80} />
                </div>
                <h2>Ready to Test Your Strategy</h2>
                <p>Select your symbols, choose a strategy, and run a backtest to see how it would have performed historically.</p>
                <div className="empty-tips">
                  <div className="tip">
                    <Info size={16} />
                    <span>Start with a single symbol to understand the strategy</span>
                  </div>
                  <div className="tip">
                    <Info size={16} />
                    <span>Use longer date ranges for more reliable results</span>
                  </div>
                  <div className="tip">
                    <Info size={16} />
                    <span>Compare different strategies to find what works best</span>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default Backtest
