import { useState, useEffect, useCallback } from 'react'
import {
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  TrendingUp,
  TrendingDown,
  Activity,
  Volume2,
  X,
  Clock,
  PlayCircle,
  PauseCircle,
  Filter,
} from 'lucide-react'
import {
  getAlertEngine,
  ALERT_TYPES,
  ALERT_STATUS,
  ALERT_PRIORITY,
  NOTIFICATION_CHANNELS,
  playTestSound,
} from '../../services/alerts/AlertEngine'
import { fetchQuote } from '../../services/marketLookup'

/**
 * Alert Manager Component
 * Provides UI for creating, managing, and viewing alerts
 */
export default function AlertManager({ symbol: initialSymbol, onClose }) {
  const [engine] = useState(() => getAlertEngine())
  const [alerts, setAlerts] = useState([])
  const [triggeredHistory, setTriggeredHistory] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingAlert, setEditingAlert] = useState(null)
  const [activeTab, setActiveTab] = useState('active')
  const [filterSymbol, setFilterSymbol] = useState('')
  const [stats, setStats] = useState({})
  const [currentPrice, setCurrentPrice] = useState(null)
  const [fetchingPrice, setFetchingPrice] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    symbol: initialSymbol || '',
    name: '',
    type: ALERT_TYPES.PRICE_ABOVE,
    targetPrice: '',
    percentChange: '',
    multiplier: 2,
    indicator: 'rsi14',
    targetValue: '',
    direction: 'either',
    priority: ALERT_PRIORITY.MEDIUM,
    channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.BROWSER],
    repeat: false,
    expiresAt: '',
  })

  // Load data
  const loadData = useCallback(() => {
    setAlerts(engine.getAlerts())
    setTriggeredHistory(engine.getTriggeredAlerts())
    setStats(engine.getStats())
    setIsRunning(engine.isRunning)
  }, [engine])

  useEffect(() => {
    loadData()

    // Subscribe to events
    const unsubs = [
      engine.on('alert_created', loadData),
      engine.on('alert_updated', loadData),
      engine.on('alert_deleted', loadData),
      engine.on('alert_triggered', loadData),
      engine.on('alert_enabled', loadData),
      engine.on('alert_disabled', loadData),
      engine.on('engine_started', () => setIsRunning(true)),
      engine.on('engine_stopped', () => setIsRunning(false)),
    ]

    return () => unsubs.forEach(unsub => unsub())
  }, [engine, loadData])

  // Fetch current price when symbol changes
  useEffect(() => {
    const symbol = formData.symbol.trim().toUpperCase()
    if (symbol && symbol.length >= 1) {
      setFetchingPrice(true)
      fetchQuote(symbol, 'stock')
        .then(quote => {
          if (quote?.price) {
            setCurrentPrice(quote.price)
          } else {
            setCurrentPrice(null)
          }
        })
        .catch(() => setCurrentPrice(null))
        .finally(() => setFetchingPrice(false))
    } else {
      setCurrentPrice(null)
    }
  }, [formData.symbol])

  // Toggle engine
  const toggleEngine = () => {
    if (isRunning) {
      engine.stop()
    } else {
      engine.start()
    }
  }

  // Reset form
  const resetForm = () => {
    setFormData({
      symbol: initialSymbol || '',
      name: '',
      type: ALERT_TYPES.PRICE_ABOVE,
      targetPrice: '',
      percentChange: '',
      multiplier: 2,
      indicator: 'rsi14',
      targetValue: '',
      direction: 'either',
      priority: ALERT_PRIORITY.MEDIUM,
      channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.BROWSER],
      repeat: false,
      expiresAt: '',
    })
    setEditingAlert(null)
    setShowCreateForm(false)
  }

  // Handle form submit
  const handleSubmit = e => {
    e.preventDefault()

    try {
      const alertConfig = {
        symbol: formData.symbol.toUpperCase(),
        name: formData.name || `${formData.symbol} ${formData.type}`,
        type: formData.type,
        priority: formData.priority,
        channels: formData.channels,
        repeat: formData.repeat,
        expiresAt: formData.expiresAt || null,
      }

      // Add type-specific fields
      switch (formData.type) {
        case ALERT_TYPES.PRICE_ABOVE:
        case ALERT_TYPES.PRICE_BELOW:
        case ALERT_TYPES.PRICE_CROSS_ABOVE:
        case ALERT_TYPES.PRICE_CROSS_BELOW:
          alertConfig.targetPrice = parseFloat(formData.targetPrice)
          break
        case ALERT_TYPES.PERCENT_CHANGE:
          alertConfig.percentChange = parseFloat(formData.percentChange)
          alertConfig.direction = formData.direction
          break
        case ALERT_TYPES.VOLUME_SPIKE:
          alertConfig.multiplier = parseFloat(formData.multiplier)
          break
        case ALERT_TYPES.INDICATOR_VALUE:
          alertConfig.indicator = formData.indicator
          alertConfig.targetValue = parseFloat(formData.targetValue)
          break
      }

      if (editingAlert) {
        engine.updateAlert(editingAlert.id, alertConfig)
      } else {
        engine.createAlert(alertConfig)
      }

      resetForm()
    } catch (error) {
      alert(error.message)
    }
  }

  // Edit alert
  const handleEdit = alert => {
    setFormData({
      symbol: alert.symbol,
      name: alert.name || '',
      type: alert.type,
      targetPrice: alert.targetPrice || '',
      percentChange: alert.percentChange || '',
      multiplier: alert.multiplier || 2,
      indicator: alert.indicator || 'rsi14',
      targetValue: alert.targetValue || '',
      direction: alert.direction || 'either',
      priority: alert.priority,
      channels: alert.channels,
      repeat: alert.repeat || false,
      expiresAt: alert.expiresAt || '',
    })
    setEditingAlert(alert)
    setShowCreateForm(true)
  }

  // Filter alerts
  const filteredAlerts = alerts.filter(a => {
    if (filterSymbol && !a.symbol.includes(filterSymbol.toUpperCase())) {
      return false
    }
    if (activeTab === 'active') {
      return a.status === ALERT_STATUS.ACTIVE
    } else if (activeTab === 'triggered') {
      return a.status === ALERT_STATUS.TRIGGERED
    } else if (activeTab === 'disabled') {
      return a.status === ALERT_STATUS.DISABLED || a.status === ALERT_STATUS.EXPIRED
    }
    return true
  })

  // Get icon for alert type
  const getAlertIcon = type => {
    switch (type) {
      case ALERT_TYPES.PRICE_ABOVE:
      case ALERT_TYPES.PRICE_CROSS_ABOVE:
        return <TrendingUp size={14} className="text-success" />
      case ALERT_TYPES.PRICE_BELOW:
      case ALERT_TYPES.PRICE_CROSS_BELOW:
        return <TrendingDown size={14} className="text-danger" />
      case ALERT_TYPES.PERCENT_CHANGE:
        return <Activity size={14} className="text-warning" />
      case ALERT_TYPES.VOLUME_SPIKE:
        return <Volume2 size={14} className="text-info" />
      default:
        return <AlertTriangle size={14} />
    }
  }

  // Format alert condition
  const formatCondition = alert => {
    switch (alert.type) {
      case ALERT_TYPES.PRICE_ABOVE:
        return `Price >= $${alert.targetPrice}`
      case ALERT_TYPES.PRICE_BELOW:
        return `Price <= $${alert.targetPrice}`
      case ALERT_TYPES.PRICE_CROSS_ABOVE:
        return `Cross above $${alert.targetPrice}`
      case ALERT_TYPES.PRICE_CROSS_BELOW:
        return `Cross below $${alert.targetPrice}`
      case ALERT_TYPES.PERCENT_CHANGE:
        return `${alert.direction === 'up' ? '+' : alert.direction === 'down' ? '-' : ''}${alert.percentChange}% change`
      case ALERT_TYPES.VOLUME_SPIKE:
        return `Volume > ${alert.multiplier}x average`
      case ALERT_TYPES.INDICATOR_VALUE:
        return `${alert.indicator} = ${alert.targetValue}`
      default:
        return alert.type
    }
  }

  return (
    <div className="alert-manager">
      <div className="alert-manager-header">
        <div className="alert-manager-title">
          <AlertTriangle size={20} />
          <h2>Price Alerts</h2>
          <span className="alert-count">{stats.active || 0} active</span>
        </div>

        <div className="alert-manager-actions">
          <button
            className={`btn btn-sm ${isRunning ? 'btn-success' : 'btn-ghost'}`}
            onClick={toggleEngine}
            title={isRunning ? 'Monitoring active' : 'Start monitoring'}
          >
            {isRunning ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
            {isRunning ? 'Monitoring' : 'Paused'}
          </button>

          <button className="btn btn-primary btn-sm" onClick={() => setShowCreateForm(true)}>
            <Plus size={14} />
            New Alert
          </button>

          {onClose && (
            <button className="btn btn-ghost btn-sm" onClick={onClose}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Stats Bar */}
      <div className="alert-stats-bar">
        <div className="stat-item">
          <span className="stat-value">{stats.total || 0}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-success">{stats.active || 0}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stat-item">
          <span className="stat-value text-warning">{stats.triggered || 0}</span>
          <span className="stat-label">Triggered</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{stats.totalTriggered || 0}</span>
          <span className="stat-label">Total Triggers</span>
        </div>
      </div>

      {/* Create/Edit Form */}
      {showCreateForm && (
        <div className="alert-form-container">
          <form className="alert-form" onSubmit={handleSubmit}>
            <div className="form-header">
              <h3>{editingAlert ? 'Edit Alert' : 'Create Alert'}</h3>
              <button
                type="button"
                className="btn-icon"
                onClick={resetForm}
                aria-label="Close form"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="alert-symbol">Symbol</label>
                <input
                  id="alert-symbol"
                  type="text"
                  value={formData.symbol}
                  onChange={e => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="AAPL"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="alert-name">Alert Name (optional)</label>
                <input
                  id="alert-name"
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My Alert"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="alert-type">Alert Type</label>
                <select
                  id="alert-type"
                  value={formData.type}
                  onChange={e => setFormData({ ...formData, type: e.target.value })}
                >
                  <option value={ALERT_TYPES.PRICE_ABOVE}>Price Above</option>
                  <option value={ALERT_TYPES.PRICE_BELOW}>Price Below</option>
                  <option value={ALERT_TYPES.PRICE_CROSS_ABOVE}>Price Cross Above</option>
                  <option value={ALERT_TYPES.PRICE_CROSS_BELOW}>Price Cross Below</option>
                  <option value={ALERT_TYPES.PERCENT_CHANGE}>Percent Change</option>
                  <option value={ALERT_TYPES.VOLUME_SPIKE}>Volume Spike</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="alert-priority">Priority</label>
                <select
                  id="alert-priority"
                  value={formData.priority}
                  onChange={e => setFormData({ ...formData, priority: e.target.value })}
                >
                  <option value={ALERT_PRIORITY.LOW}>Low</option>
                  <option value={ALERT_PRIORITY.MEDIUM}>Medium</option>
                  <option value={ALERT_PRIORITY.HIGH}>High</option>
                  <option value={ALERT_PRIORITY.URGENT}>Urgent</option>
                </select>
              </div>
            </div>

            {/* Type-specific fields */}
            {(formData.type === ALERT_TYPES.PRICE_ABOVE ||
              formData.type === ALERT_TYPES.PRICE_BELOW ||
              formData.type === ALERT_TYPES.PRICE_CROSS_ABOVE ||
              formData.type === ALERT_TYPES.PRICE_CROSS_BELOW) && (
              <div className="form-group">
                <label htmlFor="alert-target-price">Target Price</label>
                <input
                  id="alert-target-price"
                  type="number"
                  step="0.01"
                  value={formData.targetPrice}
                  onChange={e => setFormData({ ...formData, targetPrice: e.target.value })}
                  placeholder="150.00"
                  required
                />

                {/* Price Preset Buttons */}
                {currentPrice && (
                  <div className="price-presets">
                    <div className="preset-header">
                      <span className="preset-label">Quick Set from Current:</span>
                      <span className="current-price">${currentPrice.toFixed(2)}</span>
                    </div>
                    <div className="preset-buttons">
                      {[-10, -5, -2, 2, 5, 10].map(percent => {
                        const targetValue = currentPrice * (1 + percent / 100)
                        const isNegative = percent < 0
                        return (
                          <button
                            key={percent}
                            type="button"
                            className={`preset-btn ${isNegative ? 'down' : 'up'}`}
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                targetPrice: targetValue.toFixed(2),
                                type: isNegative
                                  ? ALERT_TYPES.PRICE_BELOW
                                  : ALERT_TYPES.PRICE_ABOVE,
                              }))
                            }}
                            title={`Set target to $${targetValue.toFixed(2)}`}
                          >
                            {percent > 0 ? '+' : ''}
                            {percent}%
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
                {fetchingPrice && formData.symbol && (
                  <div className="price-loading">Fetching price...</div>
                )}
              </div>
            )}

            {formData.type === ALERT_TYPES.PERCENT_CHANGE && (
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="alert-percent-change">Percent Change</label>
                  <input
                    id="alert-percent-change"
                    type="number"
                    step="0.1"
                    value={formData.percentChange}
                    onChange={e => setFormData({ ...formData, percentChange: e.target.value })}
                    placeholder="5"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="alert-direction">Direction</label>
                  <select
                    id="alert-direction"
                    value={formData.direction}
                    onChange={e => setFormData({ ...formData, direction: e.target.value })}
                  >
                    <option value="either">Either</option>
                    <option value="up">Up Only</option>
                    <option value="down">Down Only</option>
                  </select>
                </div>
              </div>
            )}

            {formData.type === ALERT_TYPES.VOLUME_SPIKE && (
              <div className="form-group">
                <label htmlFor="alert-volume-multiplier">Volume Multiplier (x average)</label>
                <input
                  id="alert-volume-multiplier"
                  type="number"
                  step="0.5"
                  min="1.5"
                  value={formData.multiplier}
                  onChange={e => setFormData({ ...formData, multiplier: e.target.value })}
                  required
                />
              </div>
            )}

            <div className="form-row">
              <div className="form-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.repeat}
                    onChange={e => setFormData({ ...formData, repeat: e.target.checked })}
                  />
                  Repeat (trigger multiple times)
                </label>
              </div>

              <div className="form-group">
                <label htmlFor="alert-expires">Expires (optional)</label>
                <input
                  id="alert-expires"
                  type="datetime-local"
                  value={formData.expiresAt}
                  onChange={e => setFormData({ ...formData, expiresAt: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <span className="label-text">Notification Channels</span>
              <div className="channel-options">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.channels.includes(NOTIFICATION_CHANNELS.IN_APP)}
                    onChange={e => {
                      const channels = e.target.checked
                        ? [...formData.channels, NOTIFICATION_CHANNELS.IN_APP]
                        : formData.channels.filter(c => c !== NOTIFICATION_CHANNELS.IN_APP)
                      setFormData({ ...formData, channels })
                    }}
                  />
                  In-App
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={formData.channels.includes(NOTIFICATION_CHANNELS.BROWSER)}
                    onChange={e => {
                      const channels = e.target.checked
                        ? [...formData.channels, NOTIFICATION_CHANNELS.BROWSER]
                        : formData.channels.filter(c => c !== NOTIFICATION_CHANNELS.BROWSER)
                      setFormData({ ...formData, channels })
                    }}
                  />
                  Browser
                </label>
                <label className="channel-label-with-test">
                  <input
                    type="checkbox"
                    checked={formData.channels.includes(NOTIFICATION_CHANNELS.SOUND)}
                    onChange={e => {
                      const channels = e.target.checked
                        ? [...formData.channels, NOTIFICATION_CHANNELS.SOUND]
                        : formData.channels.filter(c => c !== NOTIFICATION_CHANNELS.SOUND)
                      setFormData({ ...formData, channels })
                    }}
                  />
                  Sound
                  {formData.channels.includes(NOTIFICATION_CHANNELS.SOUND) && (
                    <button
                      type="button"
                      className="btn-test-sound"
                      onClick={() => playTestSound(formData.priority)}
                      title="Test sound at current priority"
                    >
                      <Volume2 size={12} />
                      Test
                    </button>
                  )}
                </label>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {editingAlert ? 'Update Alert' : 'Create Alert'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabs and Filter */}
      <div className="alert-tabs-bar">
        <div className="alert-tabs">
          <button
            className={`tab ${activeTab === 'active' ? 'active' : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Active
          </button>
          <button
            className={`tab ${activeTab === 'triggered' ? 'active' : ''}`}
            onClick={() => setActiveTab('triggered')}
          >
            Triggered
          </button>
          <button
            className={`tab ${activeTab === 'disabled' ? 'active' : ''}`}
            onClick={() => setActiveTab('disabled')}
          >
            Disabled/Expired
          </button>
          <button
            className={`tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            History
          </button>
        </div>

        <div className="alert-filter">
          <Filter size={14} />
          <input
            type="text"
            placeholder="Filter by symbol..."
            value={filterSymbol}
            onChange={e => setFilterSymbol(e.target.value)}
          />
        </div>
      </div>

      {/* Alert List */}
      {activeTab !== 'history' && (
        <div className="alert-list">
          {filteredAlerts.length === 0 ? (
            <div className="empty-state">
              <AlertTriangle size={32} className="text-muted" />
              <p>No {activeTab} alerts</p>
              {activeTab === 'active' && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowCreateForm(true)}>
                  Create your first alert
                </button>
              )}
            </div>
          ) : (
            filteredAlerts.map(alert => (
              <div key={alert.id} className={`alert-item priority-${alert.priority}`}>
                <div className="alert-item-icon">{getAlertIcon(alert.type)}</div>

                <div className="alert-item-content">
                  <div className="alert-item-header">
                    <span className="alert-symbol">{alert.symbol}</span>
                    <span className="alert-name">{alert.name}</span>
                    {alert.repeat && <span className="badge badge-info">Repeat</span>}
                    <span className={`badge badge-${alert.status}`}>{alert.status}</span>
                  </div>
                  <div className="alert-item-condition">{formatCondition(alert)}</div>
                  <div className="alert-item-meta">
                    <span>
                      <Clock size={10} /> {new Date(alert.createdAt).toLocaleDateString()}
                    </span>
                    {alert.triggeredCount > 0 && <span>Triggered {alert.triggeredCount}x</span>}
                  </div>
                </div>

                <div className="alert-item-actions">
                  {alert.status === ALERT_STATUS.ACTIVE && (
                    <button
                      className="btn-icon"
                      onClick={() => engine.disableAlert(alert.id)}
                      title="Disable"
                      aria-label="Disable alert"
                    >
                      <AlertTriangle size={14} className="text-muted" aria-hidden="true" />
                    </button>
                  )}
                  {(alert.status === ALERT_STATUS.DISABLED ||
                    alert.status === ALERT_STATUS.TRIGGERED) && (
                    <button
                      className="btn-icon"
                      onClick={() => engine.enableAlert(alert.id)}
                      title="Enable"
                      aria-label="Enable alert"
                    >
                      <AlertTriangle size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    className="btn-icon"
                    onClick={() => handleEdit(alert)}
                    title="Edit"
                    aria-label="Edit alert"
                  >
                    <Edit2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    className="btn-icon text-danger"
                    onClick={() => {
                      if (window.confirm('Delete this alert?')) {
                        engine.deleteAlert(alert.id)
                      }
                    }}
                    title="Delete"
                    aria-label="Delete alert"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Triggered History */}
      {activeTab === 'history' && (
        <div className="alert-history">
          {triggeredHistory.length === 0 ? (
            <div className="empty-state">
              <Clock size={32} />
              <p>No alert history yet</p>
            </div>
          ) : (
            <>
              <div className="history-header">
                <span>Recent Triggers</span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    if (window.confirm('Clear all history?')) {
                      engine.clearTriggeredAlerts()
                    }
                  }}
                >
                  Clear History
                </button>
              </div>
              {triggeredHistory.map((record, index) => (
                <div key={`${record.alertId}-${index}`} className="history-item">
                  <div className="history-icon">{getAlertIcon(record.type)}</div>
                  <div className="history-content">
                    <div className="history-header-row">
                      <span className="history-symbol">{record.symbol}</span>
                      <span className="history-time">
                        {new Date(record.triggeredAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="history-message">{record.message}</div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
