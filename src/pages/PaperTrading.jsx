import { useState, useEffect, useCallback, useRef } from 'react'
import {
  PlayCircle,
  PauseCircle,
  StopCircle,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Activity,
  DollarSign,
  Target,
  AlertTriangle,
  Clock,
  BarChart2,
  List,
  Link,
  Wifi,
  Info,
} from 'lucide-react'
import Card from '../components/common/Card'
import { formatCurrency } from '../utils/formatters'
import { getPaperTradingEngine, SESSION_STATUS } from '../services/paperTrading/PaperTradingEngine'
import { BrokerConnectionModal, BrokerDashboard } from '../components/Brokers'
import { useStrategies } from '../contexts/StrategyContext'
import { compileStrategy } from '../services/backtest/strategyCompiler'

/**
 * Paper Trading Dashboard
 * Monitor and manage paper trading sessions
 */
export default function PaperTrading() {
  const [engine] = useState(() => getPaperTradingEngine())
  const [sessions, setSessions] = useState([])
  const [selectedSession, setSelectedSession] = useState(null)
  const [showNewSessionModal, setShowNewSessionModal] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')

  // Broker connection state
  const [showBrokerModal, setShowBrokerModal] = useState(false)
  const [brokerConnection, setBrokerConnection] = useState(null)

  // Access saved strategies
  const { userStrategies } = useStrategies()

  // New session form state
  const [newSessionName, setNewSessionName] = useState('Paper Trading Session')
  const [newSessionCapital, setNewSessionCapital] = useState('10000')
  const [newSessionSymbols, setNewSessionSymbols] = useState('AAPL, MSFT')
  const [useBrokerForSession, setUseBrokerForSession] = useState(false)
  const [selectedStrategyId, setSelectedStrategyId] = useState('default') // 'default' = simple RSI

  // Use ref to track selected session ID without causing re-subscriptions
  const selectedSessionIdRef = useRef(null)
  selectedSessionIdRef.current = selectedSession?.id

  // Subscribe to engine events - runs once on mount
  useEffect(() => {
    setSessions(engine.getAllSessions())

    // Subscribe to engine events
    const unsubCreated = engine.on('sessionCreated', () => {
      setSessions(engine.getAllSessions())
    })

    const unsubUpdated = engine.on('sessionUpdated', ({ session }) => {
      setSessions(engine.getAllSessions())
      // Use ref to check current selected session without causing re-subscription
      if (selectedSessionIdRef.current === session.id) {
        setSelectedSession(session)
      }
    })

    const unsubStarted = engine.on('sessionStarted', ({ sessionId }) => {
      setSessions(engine.getAllSessions())
      if (selectedSessionIdRef.current === sessionId) {
        setSelectedSession(engine.getSession(sessionId))
      }
    })

    const unsubPaused = engine.on('sessionPaused', ({ sessionId }) => {
      setSessions(engine.getAllSessions())
      if (selectedSessionIdRef.current === sessionId) {
        setSelectedSession(engine.getSession(sessionId))
      }
    })

    const unsubStopped = engine.on('sessionStopped', () => {
      setSessions(engine.getAllSessions())
    })

    const unsubDeleted = engine.on('sessionDeleted', ({ sessionId }) => {
      setSessions(engine.getAllSessions())
      // Clear selection if deleted session was selected
      if (selectedSessionIdRef.current === sessionId) {
        setSelectedSession(null)
      }
    })

    const unsubTrade = engine.on('tradeExecuted', ({ sessionId }) => {
      if (selectedSessionIdRef.current === sessionId) {
        setSelectedSession(engine.getSession(sessionId))
      }
    })

    const unsubError = engine.on('sessionError', ({ sessionId }) => {
      setSessions(engine.getAllSessions())
      if (selectedSessionIdRef.current === sessionId) {
        setSelectedSession(engine.getSession(sessionId))
      }
    })

    return () => {
      unsubCreated()
      unsubUpdated()
      unsubStarted()
      unsubPaused()
      unsubStopped()
      unsubDeleted()
      unsubTrade()
      unsubError()
    }
  }, [engine]) // Only depends on engine, not selectedSession

  // Session controls
  const handleStart = useCallback(
    sessionId => {
      engine.start(sessionId)
    },
    [engine]
  )

  const handlePause = useCallback(
    sessionId => {
      engine.pause(sessionId)
    },
    [engine]
  )

  const handleStop = useCallback(
    sessionId => {
      if (
        window.confirm('Are you sure you want to stop this session? All positions will be closed.')
      ) {
        engine.stop(sessionId)
      }
    },
    [engine]
  )

  const handleDelete = useCallback(
    sessionId => {
      if (window.confirm('Are you sure you want to delete this session? This cannot be undone.')) {
        engine.delete(sessionId)
      }
    },
    [engine]
  )

  const handleSelectSession = useCallback(session => {
    setSelectedSession(session)
    setActiveTab('overview')
  }, [])

  // Handle broker connection
  const handleBrokerConnect = useCallback(connectionData => {
    setBrokerConnection(connectionData)
    setShowBrokerModal(false)
  }, [])

  // Handle broker disconnect
  const handleBrokerDisconnect = useCallback(() => {
    setBrokerConnection(null)
    setUseBrokerForSession(false)
  }, [])

  // Create a new paper trading session
  const handleCreateSession = useCallback(() => {
    const symbols = newSessionSymbols
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(s => s.length > 0)

    if (symbols.length === 0) {
      alert('Please enter at least one symbol')
      return
    }

    const capital = parseFloat(newSessionCapital)
    if (isNaN(capital) || capital <= 0) {
      alert('Please enter a valid capital amount')
      return
    }

    // Determine which strategy to use
    let strategy

    if (selectedStrategyId === 'default') {
      // Create simple momentum strategy for quick start
      strategy = {
        name: 'Simple Momentum',
        generateSignal: (_bar, indicators, position, _portfolio) => {
          if (!indicators.rsi14) return { action: 'hold' }

          // Buy when RSI < 30 (oversold)
          if (!position && indicators.rsi14 < 30) {
            return { action: 'buy', size: 0.25 }
          }
          // Sell when RSI > 70 (overbought)
          if (position && indicators.rsi14 > 70) {
            return { action: 'sell', size: 'all' }
          }
          return { action: 'hold' }
        },
      }
    } else {
      // Use a saved strategy
      const savedStrategy = userStrategies.find(s => s.id === selectedStrategyId)
      if (!savedStrategy) {
        alert('Strategy not found')
        return
      }

      try {
        // Compile the saved strategy into an executable form
        if (savedStrategy.type === 'code' && savedStrategy.code) {
          // For code strategies, create a wrapped generator function
          strategy = {
            name: savedStrategy.name,
            code: savedStrategy.code,
            generateSignal: (_bar, _indicators, _position, _portfolio) => {
              // Code strategies need to be evaluated - this is a simplified version
              // For full functionality, use the strategy compiler
              return { action: 'hold' }
            },
          }
        } else {
          // For visual strategies, compile them
          const compiled = compileStrategy(savedStrategy)
          strategy = {
            name: savedStrategy.name,
            sourceStrategy: savedStrategy,
            generateSignal: compiled.generateSignal,
          }
        }
      } catch (error) {
        // Failed to compile strategy
        alert(`Failed to load strategy: ${error.message}`)
        return
      }
    }

    const sessionId = engine.createSession({
      name: newSessionName || 'Paper Trading Session',
      symbols,
      initialCapital: capital,
      strategy,
      broker: useBrokerForSession && brokerConnection ? brokerConnection.adapter : null,
    })

    // Reset form and close modal
    setShowNewSessionModal(false)
    setNewSessionName('Paper Trading Session')
    setNewSessionCapital('10000')
    setNewSessionSymbols('AAPL, MSFT')
    setUseBrokerForSession(false)
    setSelectedStrategyId('default')

    // Select the new session
    const newSession = engine.getSession(sessionId)
    if (newSession) {
      setSelectedSession(newSession)
    }
  }, [
    engine,
    newSessionName,
    newSessionCapital,
    newSessionSymbols,
    useBrokerForSession,
    brokerConnection,
    selectedStrategyId,
    userStrategies,
  ])

  // Format status badge
  const getStatusBadge = status => {
    const statusConfig = {
      [SESSION_STATUS.RUNNING]: { color: 'green', label: 'Running', icon: Activity },
      [SESSION_STATUS.PAUSED]: { color: 'yellow', label: 'Paused', icon: PauseCircle },
      [SESSION_STATUS.STOPPED]: { color: 'gray', label: 'Stopped', icon: StopCircle },
      [SESSION_STATUS.ERROR]: { color: 'red', label: 'Error', icon: AlertTriangle },
    }

    const config = statusConfig[status] || statusConfig[SESSION_STATUS.PAUSED]
    const Icon = config.icon

    return (
      <span className={`status-badge status-${config.color}`}>
        <Icon size={12} />
        {config.label}
      </span>
    )
  }

  return (
    <div className="paper-trading-page">
      <div className="page-header">
        <div className="page-title">
          <Activity className="page-icon" />
          <div>
            <h1>Paper Trading</h1>
            <p className="page-subtitle">Test strategies with simulated trading</p>
          </div>
        </div>
        <div className="page-actions">
          {!brokerConnection && (
            <button className="btn btn-secondary" onClick={() => setShowBrokerModal(true)}>
              <Link size={16} />
              Connect Broker
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setShowNewSessionModal(true)}>
            <Plus size={16} />
            New Session
          </button>
        </div>
      </div>

      {/* Live Broker Dashboard */}
      {brokerConnection && (
        <div className="broker-section">
          <BrokerDashboard
            adapter={brokerConnection.adapter}
            account={brokerConnection.account}
            isPaper={brokerConnection.isPaper}
            brokerType={brokerConnection.brokerType}
            onDisconnect={handleBrokerDisconnect}
          />
        </div>
      )}

      <div className="paper-trading-layout">
        {/* Sessions List */}
        <div className="sessions-sidebar">
          <div className="sessions-header">
            <h3>Sessions</h3>
            <span className="session-count">{sessions.length}</span>
          </div>

          {sessions.length === 0 ? (
            <div className="empty-sessions">
              <Activity size={32} />
              <p>No paper trading sessions</p>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowNewSessionModal(true)}
              >
                Create Session
              </button>
            </div>
          ) : (
            <div className="sessions-list">
              {sessions.map(session => (
                <div
                  key={session.id}
                  className={`session-card ${selectedSession?.id === session.id ? 'selected' : ''}`}
                  onClick={() => handleSelectSession(session)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleSelectSession(session)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="session-card-header">
                    <span className="session-name">{session.name}</span>
                    {getStatusBadge(session.status)}
                  </div>
                  <div className="session-card-stats">
                    <div className="session-stat">
                      <DollarSign size={12} />
                      <span>
                        {formatCurrency(session.portfolio?.equity || session.initialCapital)}
                      </span>
                    </div>
                    <div
                      className={`session-stat ${session.metrics?.totalReturn >= 0 ? 'positive' : 'negative'}`}
                    >
                      {session.metrics?.totalReturn >= 0 ? (
                        <TrendingUp size={12} />
                      ) : (
                        <TrendingDown size={12} />
                      )}
                      <span>{session.metrics?.totalReturnPercent?.toFixed(2) || '0.00'}%</span>
                    </div>
                  </div>
                  <div className="session-card-meta">
                    <span>{session.symbols?.length || 0} symbols</span>
                    <span>{session.trades?.length || 0} trades</span>
                  </div>
                  {session.useBroker && (
                    <div className="session-broker-badge">
                      <Wifi size={10} />
                      <span>{session.brokerName || 'Broker'}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Session Detail */}
        <div className="session-detail">
          {selectedSession ? (
            <>
              {/* Session Header */}
              <div className="session-detail-header">
                <div className="session-info">
                  <h2>{selectedSession.name}</h2>
                  <div className="session-meta">
                    {getStatusBadge(selectedSession.status)}
                    <span className="session-created">
                      <Clock size={12} />
                      Created {new Date(selectedSession.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="session-controls">
                  {selectedSession.status === SESSION_STATUS.PAUSED && (
                    <button
                      className="btn btn-success btn-sm"
                      onClick={() => handleStart(selectedSession.id)}
                    >
                      <PlayCircle size={14} />
                      Start
                    </button>
                  )}
                  {selectedSession.status === SESSION_STATUS.RUNNING && (
                    <button
                      className="btn btn-warning btn-sm"
                      onClick={() => handlePause(selectedSession.id)}
                    >
                      <PauseCircle size={14} />
                      Pause
                    </button>
                  )}
                  {selectedSession.status !== SESSION_STATUS.STOPPED && (
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleStop(selectedSession.id)}
                    >
                      <StopCircle size={14} />
                      Stop
                    </button>
                  )}
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDelete(selectedSession.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Portfolio Summary */}
              <div className="portfolio-summary">
                <Card className="summary-card">
                  <div className="summary-label">Portfolio Value</div>
                  <div className="summary-value">
                    {formatCurrency(
                      selectedSession.portfolio?.equity || selectedSession.initialCapital
                    )}
                  </div>
                </Card>
                <Card className="summary-card">
                  <div className="summary-label">Total Return</div>
                  <div
                    className={`summary-value ${selectedSession.metrics?.totalReturn >= 0 ? 'positive' : 'negative'}`}
                  >
                    {selectedSession.metrics?.totalReturn >= 0 ? '+' : ''}
                    {formatCurrency(selectedSession.metrics?.totalReturn || 0)}
                    <span className="summary-percent">
                      ({selectedSession.metrics?.totalReturnPercent?.toFixed(2) || '0.00'}%)
                    </span>
                  </div>
                </Card>
                <Card className="summary-card">
                  <div className="summary-label">Cash</div>
                  <div className="summary-value">
                    {formatCurrency(
                      selectedSession.portfolio?.cash || selectedSession.initialCapital
                    )}
                  </div>
                </Card>
                <Card className="summary-card">
                  <div className="summary-label">Win Rate</div>
                  <div className="summary-value">
                    {selectedSession.metrics?.winRate?.toFixed(1) || '0.0'}%
                  </div>
                </Card>
              </div>

              {/* Tabs */}
              <div className="session-tabs">
                <button
                  className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  <BarChart2 size={14} />
                  Overview
                </button>
                <button
                  className={`tab-btn ${activeTab === 'positions' ? 'active' : ''}`}
                  onClick={() => setActiveTab('positions')}
                >
                  <Target size={14} />
                  Positions
                </button>
                <button
                  className={`tab-btn ${activeTab === 'trades' ? 'active' : ''}`}
                  onClick={() => setActiveTab('trades')}
                >
                  <List size={14} />
                  Trades
                </button>
              </div>

              {/* Tab Content */}
              <div className="tab-content">
                {activeTab === 'overview' && (
                  <div className="overview-tab">
                    {/* Equity Curve Placeholder */}
                    <Card className="equity-card">
                      <h4>Equity Curve</h4>
                      <div className="equity-chart-placeholder">
                        {selectedSession.equityCurve?.length > 1 ? (
                          <div className="simple-equity-chart">
                            {/* Simple line representation */}
                            <svg viewBox="0 0 100 50" preserveAspectRatio="none">
                              <polyline
                                fill="none"
                                stroke={
                                  selectedSession.metrics?.totalReturn >= 0
                                    ? 'var(--accent-green)'
                                    : 'var(--accent-red)'
                                }
                                strokeWidth="1"
                                points={selectedSession.equityCurve
                                  .map((p, i) => {
                                    const x = (i / (selectedSession.equityCurve.length - 1)) * 100
                                    const minVal = Math.min(
                                      ...selectedSession.equityCurve.map(e => e.value)
                                    )
                                    const maxVal = Math.max(
                                      ...selectedSession.equityCurve.map(e => e.value)
                                    )
                                    const range = maxVal - minVal || 1
                                    const y = 50 - ((p.value - minVal) / range) * 45
                                    return `${x},${y}`
                                  })
                                  .join(' ')}
                              />
                            </svg>
                          </div>
                        ) : (
                          <p className="text-muted">Not enough data to display chart</p>
                        )}
                      </div>
                    </Card>

                    {/* Metrics Grid */}
                    <div className="metrics-grid">
                      <Card className="metric-card">
                        <div className="metric-label">Max Drawdown</div>
                        <div className="metric-value negative">
                          -{selectedSession.metrics?.maxDrawdown?.toFixed(2) || '0.00'}%
                        </div>
                      </Card>
                      <Card className="metric-card">
                        <div className="metric-label">Total Trades</div>
                        <div className="metric-value">{selectedSession.trades?.length || 0}</div>
                      </Card>
                      <Card className="metric-card">
                        <div className="metric-label">Wins / Losses</div>
                        <div className="metric-value">
                          <span className="positive">{selectedSession.metrics?.winCount || 0}</span>
                          {' / '}
                          <span className="negative">
                            {selectedSession.metrics?.lossCount || 0}
                          </span>
                        </div>
                      </Card>
                      <Card className="metric-card">
                        <div className="metric-label">Symbols</div>
                        <div className="metric-value">
                          {selectedSession.symbols?.join(', ') || 'None'}
                        </div>
                      </Card>
                    </div>
                  </div>
                )}

                {activeTab === 'positions' && (
                  <div className="positions-tab">
                    {!selectedSession.portfolio?.positions ||
                    selectedSession.portfolio.positions.size === 0 ? (
                      <div className="empty-state">
                        <Target size={32} />
                        <p>No open positions</p>
                      </div>
                    ) : (
                      <div className="positions-table">
                        <div className="table-header">
                          <span>Symbol</span>
                          <span>Quantity</span>
                          <span>Avg Cost</span>
                          <span>Current</span>
                          <span>P&L</span>
                        </div>
                        {Array.from(selectedSession.portfolio.positions.entries()).map(
                          ([symbol, pos]) => {
                            const history = selectedSession.priceHistory?.get(symbol)
                            const currentPrice = history?.[history.length - 1]?.price || pos.avgCost
                            const pnl = (currentPrice - pos.avgCost) * pos.quantity
                            const pnlPercent = ((currentPrice - pos.avgCost) / pos.avgCost) * 100

                            return (
                              <div key={symbol} className="table-row">
                                <span className="symbol">{symbol}</span>
                                <span>{pos.quantity}</span>
                                <span>{formatCurrency(pos.avgCost)}</span>
                                <span>{formatCurrency(currentPrice)}</span>
                                <span className={pnl >= 0 ? 'positive' : 'negative'}>
                                  {pnl >= 0 ? '+' : ''}
                                  {formatCurrency(pnl)}
                                  <small>
                                    ({pnlPercent >= 0 ? '+' : ''}
                                    {pnlPercent.toFixed(2)}%)
                                  </small>
                                </span>
                              </div>
                            )
                          }
                        )}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'trades' && (
                  <div className="trades-tab">
                    {!selectedSession.trades || selectedSession.trades.length === 0 ? (
                      <div className="empty-state">
                        <List size={32} />
                        <p>No trades executed yet</p>
                      </div>
                    ) : (
                      <div className="trades-table">
                        <div className="table-header">
                          <span>Time</span>
                          <span>Symbol</span>
                          <span>Type</span>
                          <span>Qty</span>
                          <span>Price</span>
                          <span>P&L</span>
                        </div>
                        {[...selectedSession.trades]
                          .reverse()
                          .slice(0, 50)
                          .map(trade => (
                            <div key={trade.id} className="table-row">
                              <span className="time">
                                {new Date(trade.timestamp).toLocaleString()}
                              </span>
                              <span className="symbol">{trade.symbol}</span>
                              <span className={`type ${trade.type.toLowerCase()}`}>
                                {trade.type}
                              </span>
                              <span>{trade.quantity}</span>
                              <span>{formatCurrency(trade.price)}</span>
                              <span
                                className={
                                  trade.pnl >= 0 ? 'positive' : trade.pnl < 0 ? 'negative' : ''
                                }
                              >
                                {trade.pnl !== undefined ? (
                                  <>
                                    {trade.pnl >= 0 ? '+' : ''}
                                    {formatCurrency(trade.pnl)}
                                  </>
                                ) : (
                                  '-'
                                )}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="no-session-selected">
              <Activity size={48} />
              <h3>Select a Session</h3>
              <p>Choose a paper trading session from the list to view details</p>
            </div>
          )}
        </div>
      </div>

      {/* New Session Modal */}
      {showNewSessionModal && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          className="modal-overlay"
          onClick={() => setShowNewSessionModal(false)}
          onKeyDown={e => e.key === 'Escape' && setShowNewSessionModal(false)}
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
        >
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            role="document"
            aria-labelledby="new-session-title"
          >
            <div className="modal-header">
              <h3 id="new-session-title">New Paper Trading Session</h3>
              <button
                className="modal-close"
                onClick={() => setShowNewSessionModal(false)}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="session-name">Session Name</label>
                <input
                  id="session-name"
                  type="text"
                  className="form-input"
                  value={newSessionName}
                  onChange={e => setNewSessionName(e.target.value)}
                  placeholder="Paper Trading Session"
                />
              </div>

              <div className="form-group">
                <label htmlFor="session-symbols">Symbols (comma-separated)</label>
                <input
                  id="session-symbols"
                  type="text"
                  className="form-input"
                  value={newSessionSymbols}
                  onChange={e => setNewSessionSymbols(e.target.value)}
                  placeholder="AAPL, MSFT, GOOGL"
                />
                <span className="form-hint">Enter stock symbols to trade</span>
              </div>

              <div className="form-group">
                <label htmlFor="initial-capital">Initial Capital</label>
                <input
                  id="initial-capital"
                  type="number"
                  className="form-input"
                  value={newSessionCapital}
                  onChange={e => setNewSessionCapital(e.target.value)}
                  placeholder="10000"
                  min="100"
                  step="100"
                />
              </div>

              <div className="form-group">
                <label htmlFor="trading-strategy">Trading Strategy</label>
                <select
                  id="trading-strategy"
                  className="form-select"
                  value={selectedStrategyId}
                  onChange={e => setSelectedStrategyId(e.target.value)}
                >
                  <option value="default">Simple RSI Momentum (Default)</option>
                  {userStrategies.length > 0 && (
                    <optgroup label="My Strategies">
                      {userStrategies.map(strategy => (
                        <option key={strategy.id} value={strategy.id}>
                          {strategy.name} ({strategy.type === 'code' ? 'Code' : 'Visual'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <span className="form-hint">
                  {selectedStrategyId === 'default'
                    ? 'Buys when RSI < 30, sells when RSI > 70'
                    : 'Uses your saved strategy rules'}
                </span>
              </div>

              {brokerConnection && (
                <div className="form-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={useBrokerForSession}
                      onChange={e => setUseBrokerForSession(e.target.checked)}
                    />
                    <span>
                      Execute via {brokerConnection.brokerType || 'Alpaca'} (Paper Account)
                    </span>
                  </label>
                  <span className="form-hint">
                    {useBrokerForSession
                      ? "Trades will be sent to your broker's paper trading account"
                      : 'Trades will be simulated locally'}
                  </span>
                </div>
              )}

              {userStrategies.length === 0 && (
                <div className="info-box">
                  <Info size={14} />
                  <span>
                    No saved strategies found. Create strategies in the Backtest page to use them
                    here.
                  </span>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowNewSessionModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateSession}>
                <Plus size={14} />
                Create Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broker Connection Modal */}
      <BrokerConnectionModal
        isOpen={showBrokerModal}
        onClose={() => setShowBrokerModal(false)}
        onConnect={handleBrokerConnect}
        broker="alpaca"
      />
    </div>
  )
}
