import { useState, useEffect, useCallback } from 'react'
import {
  Activity,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Target,
  List,
  RefreshCcw,
  X,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader,
  Power,
  Zap
} from 'lucide-react'
import Card from '../common/Card'
import { formatCurrency } from '../../utils/formatters'
import { CONNECTION_STATUS, ORDER_STATUS } from '../../services/brokers/base/BrokerAdapter'

// Broker name mapping
const BROKER_NAMES = {
  alpaca: 'Alpaca',
  ibkr: 'Interactive Brokers',
  coinbase: 'Coinbase'
}

const getBrokerName = (type) => BROKER_NAMES[type] || type

/**
 * Broker Dashboard Component
 * Displays live account info, positions, and orders from connected broker
 */
export default function BrokerDashboard({
  adapter,
  account: initialAccount,
  isPaper,
  onDisconnect,
  brokerType = 'alpaca'
}) {
  const [account, setAccount] = useState(initialAccount)
  const [positions, setPositions] = useState([])
  const [orders, setOrders] = useState([])
  const [activeTab, setActiveTab] = useState('positions')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(new Date())
  const [error, setError] = useState(null)
  const [connectionStatus, setConnectionStatus] = useState(CONNECTION_STATUS.CONNECTED)

  // Refresh data
  const refreshData = useCallback(async () => {
    if (!adapter) return

    setIsRefreshing(true)
    setError(null)

    try {
      const [accountData, positionsData, ordersData] = await Promise.all([
        adapter.getAccount(),
        adapter.getPositions(),
        adapter.getOpenOrders()
      ])

      setAccount(accountData)
      setPositions(positionsData)
      setOrders(ordersData)
      setLastUpdate(new Date())
      setConnectionStatus(CONNECTION_STATUS.CONNECTED)
    } catch (err) {
      console.error('Error refreshing broker data:', err)
      setError(err.message)
      setConnectionStatus(CONNECTION_STATUS.ERROR)
    } finally {
      setIsRefreshing(false)
    }
  }, [adapter])

  // Initial load and periodic refresh
  useEffect(() => {
    refreshData()

    // Auto-refresh every 30 seconds
    const interval = setInterval(refreshData, 30000)

    return () => clearInterval(interval)
  }, [refreshData])

  // Subscribe to real-time updates
  useEffect(() => {
    if (!adapter) return

    const unsubscribe = adapter.subscribeToUpdates({
      onOrderUpdate: (order) => {
        setOrders(prev => {
          const index = prev.findIndex(o => o.id === order.id)
          if (index >= 0) {
            const updated = [...prev]
            updated[index] = order
            return updated
          }
          return [order, ...prev]
        })
      },
      onPositionUpdate: (position) => {
        setPositions(prev => {
          const index = prev.findIndex(p => p.symbol === position.symbol)
          if (index >= 0) {
            const updated = [...prev]
            updated[index] = position
            return updated
          }
          return [...prev, position]
        })
      },
      onAccountUpdate: (accountData) => {
        setAccount(accountData)
      }
    })

    return () => unsubscribe && unsubscribe()
  }, [adapter])

  // Handle disconnect
  const handleDisconnect = async () => {
    if (adapter) {
      await adapter.disconnect()
    }
    onDisconnect()
  }

  // Cancel an order
  const handleCancelOrder = async (orderId) => {
    try {
      await adapter.cancelOrder(orderId)
      setOrders(prev => prev.filter(o => o.id !== orderId))
    } catch (err) {
      console.error('Error canceling order:', err)
      setError(`Failed to cancel order: ${err.message}`)
    }
  }

  // Close a position
  const handleClosePosition = async (symbol) => {
    if (!window.confirm(`Close entire position in ${symbol}?`)) return

    try {
      await adapter.closePosition(symbol)
      refreshData()
    } catch (err) {
      console.error('Error closing position:', err)
      setError(`Failed to close position: ${err.message}`)
    }
  }

  // Get status badge
  const getOrderStatusBadge = (status) => {
    const statusConfig = {
      [ORDER_STATUS.PENDING]: { color: 'yellow', label: 'Pending', icon: Clock },
      [ORDER_STATUS.OPEN]: { color: 'blue', label: 'Open', icon: Activity },
      [ORDER_STATUS.FILLED]: { color: 'green', label: 'Filled', icon: CheckCircle },
      [ORDER_STATUS.CANCELLED]: { color: 'gray', label: 'Cancelled', icon: XCircle },
      [ORDER_STATUS.REJECTED]: { color: 'red', label: 'Rejected', icon: AlertTriangle },
      [ORDER_STATUS.PARTIAL]: { color: 'purple', label: 'Partial', icon: Activity }
    }

    const config = statusConfig[status] || statusConfig[ORDER_STATUS.PENDING]
    const Icon = config.icon

    return (
      <span className={`status-badge status-${config.color}`}>
        <Icon size={12} />
        {config.label}
      </span>
    )
  }

  if (!adapter || !account) {
    return (
      <div className="broker-dashboard empty-state">
        <Loader size={32} className="spin" />
        <p>Loading broker data...</p>
      </div>
    )
  }

  return (
    <div className="broker-dashboard">
      {/* Header */}
      <div className="broker-header">
        <div className="broker-info">
          <div className="broker-title">
            <Zap size={20} className={isPaper ? 'paper' : 'live'} />
            <h3>{getBrokerName(brokerType)} {isPaper ? 'Paper' : 'Live'} Trading</h3>
            <span className={`connection-status ${connectionStatus.toLowerCase()}`}>
              {connectionStatus === CONNECTION_STATUS.CONNECTED && <span className="status-dot green" />}
              {connectionStatus === CONNECTION_STATUS.ERROR && <span className="status-dot red" />}
              {connectionStatus}
            </span>
          </div>
          <div className="broker-meta">
            <span className="last-update">
              <Clock size={12} />
              Updated {lastUpdate.toLocaleTimeString()}
            </span>
          </div>
        </div>
        <div className="broker-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={refreshData}
            disabled={isRefreshing}
          >
            <RefreshCcw size={14} className={isRefreshing ? 'spin' : ''} />
            Refresh
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={handleDisconnect}
          >
            <Power size={14} />
            Disconnect
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="broker-error">
          <AlertTriangle size={16} />
          <span>{error}</span>
          <button onClick={() => setError(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Account Summary */}
      <div className="account-summary">
        <Card className="summary-card">
          <div className="summary-label">Portfolio Value</div>
          <div className="summary-value">
            {formatCurrency(account.equity)}
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-label">Buying Power</div>
          <div className="summary-value">
            {formatCurrency(account.buyingPower)}
          </div>
        </Card>
        <Card className="summary-card">
          <div className="summary-label">Cash</div>
          <div className="summary-value">
            {formatCurrency(account.cash)}
          </div>
        </Card>
        <Card className={`summary-card ${account.pnl >= 0 ? 'positive' : 'negative'}`}>
          <div className="summary-label">Day P&L</div>
          <div className={`summary-value ${account.pnl >= 0 ? 'positive' : 'negative'}`}>
            {account.pnl >= 0 ? '+' : ''}{formatCurrency(account.pnl || 0)}
            <span className="summary-percent">
              ({account.pnlPercent >= 0 ? '+' : ''}{(account.pnlPercent || 0).toFixed(2)}%)
            </span>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="broker-tabs">
        <button
          className={`tab-btn ${activeTab === 'positions' ? 'active' : ''}`}
          onClick={() => setActiveTab('positions')}
        >
          <Target size={14} />
          Positions ({positions.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <List size={14} />
          Open Orders ({orders.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="broker-tab-content">
        {activeTab === 'positions' && (
          <div className="positions-tab">
            {positions.length === 0 ? (
              <div className="empty-state">
                <Target size={32} />
                <p>No open positions</p>
              </div>
            ) : (
              <div className="positions-table">
                <div className="table-header">
                  <span>Symbol</span>
                  <span>Qty</span>
                  <span>Avg Cost</span>
                  <span>Market</span>
                  <span>P&L</span>
                  <span>Action</span>
                </div>
                {positions.map(pos => (
                  <div key={pos.symbol} className="table-row">
                    <span className="symbol">
                      {pos.side === 'short' && <span className="short-badge">S</span>}
                      {pos.symbol}
                    </span>
                    <span className={pos.quantity < 0 ? 'negative' : ''}>
                      {Math.abs(pos.quantity)}
                    </span>
                    <span>{formatCurrency(pos.avgCost)}</span>
                    <span>{formatCurrency(pos.currentPrice)}</span>
                    <span className={pos.unrealizedPnL >= 0 ? 'positive' : 'negative'}>
                      {pos.unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(pos.unrealizedPnL)}
                      <small>
                        ({pos.unrealizedPnLPercent >= 0 ? '+' : ''}
                        {pos.unrealizedPnLPercent.toFixed(2)}%)
                      </small>
                    </span>
                    <span>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => handleClosePosition(pos.symbol)}
                        title="Close position"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="orders-tab">
            {orders.length === 0 ? (
              <div className="empty-state">
                <List size={32} />
                <p>No open orders</p>
              </div>
            ) : (
              <div className="orders-table">
                <div className="table-header">
                  <span>Symbol</span>
                  <span>Side</span>
                  <span>Type</span>
                  <span>Qty</span>
                  <span>Price</span>
                  <span>Status</span>
                  <span>Action</span>
                </div>
                {orders.map(order => (
                  <div key={order.id} className="table-row">
                    <span className="symbol">{order.symbol}</span>
                    <span className={order.side === 'buy' ? 'positive' : 'negative'}>
                      {order.side.toUpperCase()}
                    </span>
                    <span className="order-type">{order.type}</span>
                    <span>{order.quantity}</span>
                    <span>
                      {order.limitPrice ? formatCurrency(order.limitPrice) : 'Market'}
                    </span>
                    <span>{getOrderStatusBadge(order.status)}</span>
                    <span>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => handleCancelOrder(order.id)}
                        title="Cancel order"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
