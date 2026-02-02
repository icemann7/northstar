# Live Copy Trading Execution Guide

This guide provides detailed instructions for implementing live copy trading execution in NORTHSTAR Terminal.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────┐
│  Leader Trade   │────▶│  Copy Engine     │────▶│   Broker    │
│  (via webhook)  │     │  (validates &    │     │   Adapter   │
└─────────────────┘     │   transforms)    │     └─────────────┘
                        └──────────────────┘
                               │
                               ▼
                        ┌──────────────────┐
                        │  Risk Manager    │
                        │  (position size, │
                        │   stop loss)     │
                        └──────────────────┘
```

## Components Needed

### 1. Trade Signal Receiver

Create `src/services/social/tradeSignalReceiver.js`:

```javascript
/**
 * Trade Signal Receiver
 * Receives trade signals from leader strategies and routes them to followers
 */

import { EventEmitter } from '../EventEmitter'

class TradeSignalReceiver extends EventEmitter {
  constructor() {
    super()
    this.subscribers = new Map() // copyId -> callback
    this.leaderConnections = new Map() // leaderId -> WebSocket
  }

  /**
   * Subscribe to a leader's trade signals
   * @param {string} copyId - Copy trading configuration ID
   * @param {string} leaderId - Leader to follow
   * @param {Function} callback - Called when leader executes trade
   */
  subscribe(copyId, leaderId, callback) {
    this.subscribers.set(copyId, { leaderId, callback })

    // Establish connection to leader's signal source
    if (!this.leaderConnections.has(leaderId)) {
      this.connectToLeader(leaderId)
    }
  }

  /**
   * Unsubscribe from a leader
   * @param {string} copyId - Copy trading configuration ID
   */
  unsubscribe(copyId) {
    const sub = this.subscribers.get(copyId)
    this.subscribers.delete(copyId)

    // Check if any other copies follow this leader
    if (sub) {
      const stillFollowing = Array.from(this.subscribers.values())
        .some(s => s.leaderId === sub.leaderId)

      if (!stillFollowing) {
        this.disconnectFromLeader(sub.leaderId)
      }
    }
  }

  /**
   * Connect to leader's trade signal WebSocket
   * @param {string} leaderId - Leader ID
   */
  async connectToLeader(leaderId) {
    // In production, this would connect to a real-time signal service
    // For now, we simulate with polling or WebSocket mock

    const ws = new WebSocket(`wss://signals.northstar.io/leader/${leaderId}`)

    ws.onmessage = (event) => {
      const signal = JSON.parse(event.data)
      this.onLeaderTrade(leaderId, signal)
    }

    ws.onerror = (error) => {
      console.error(`Leader ${leaderId} connection error:`, error)
      this.emit('connection_error', { leaderId, error })
    }

    this.leaderConnections.set(leaderId, ws)
  }

  /**
   * Disconnect from leader's signal source
   * @param {string} leaderId - Leader ID
   */
  disconnectFromLeader(leaderId) {
    const ws = this.leaderConnections.get(leaderId)
    if (ws) {
      ws.close()
      this.leaderConnections.delete(leaderId)
    }
  }

  /**
   * Handle incoming trade signal from leader
   * @param {string} leaderId - Leader who executed the trade
   * @param {Object} trade - Trade details
   */
  onLeaderTrade(leaderId, trade) {
    // Find all active copies following this leader
    for (const [copyId, { leaderId: lid, callback }] of this.subscribers) {
      if (lid === leaderId) {
        try {
          callback(trade)
        } catch (error) {
          console.error(`Error processing trade for copy ${copyId}:`, error)
          this.emit('copy_error', { copyId, trade, error })
        }
      }
    }
  }
}

export const tradeSignalReceiver = new TradeSignalReceiver()
export default TradeSignalReceiver
```

### 2. Copy Execution Engine

Create `src/services/social/copyExecutionEngine.js`:

```javascript
/**
 * Copy Execution Engine
 * Transforms leader trades into follower trades and executes them
 */

import { EventEmitter } from '../EventEmitter'

export const EXECUTION_STATUS = {
  PENDING: 'pending',
  EXECUTED: 'executed',
  FAILED: 'failed',
  SKIPPED: 'skipped'
}

class CopyExecutionEngine extends EventEmitter {
  constructor(brokerAdapter) {
    super()
    this.broker = brokerAdapter
    this.executionHistory = []
  }

  /**
   * Execute a copy trade based on leader's trade
   * @param {Object} copyConfig - Copy trading configuration
   * @param {Object} leaderTrade - Leader's executed trade
   * @returns {Promise<Object>} Execution result
   */
  async executeCopyTrade(copyConfig, leaderTrade) {
    const execution = {
      id: crypto.randomUUID(),
      copyId: copyConfig.id,
      leaderTradeId: leaderTrade.id,
      timestamp: new Date().toISOString(),
      status: EXECUTION_STATUS.PENDING
    }

    try {
      // Step 1: Validate copy is active
      if (copyConfig.status !== 'active') {
        execution.status = EXECUTION_STATUS.SKIPPED
        execution.reason = 'Copy trading is paused'
        return execution
      }

      // Step 2: Check if symbol is excluded
      if (copyConfig.excludeSymbols?.includes(leaderTrade.symbol)) {
        execution.status = EXECUTION_STATUS.SKIPPED
        execution.reason = `Symbol ${leaderTrade.symbol} is excluded`
        return execution
      }

      // Step 3: Transform trade based on copy settings
      const followerTrade = this.transformTrade(leaderTrade, copyConfig)

      if (!followerTrade) {
        execution.status = EXECUTION_STATUS.SKIPPED
        execution.reason = 'Trade does not meet copy criteria'
        return execution
      }

      // Step 4: Validate risk limits
      await this.validateRiskLimits(copyConfig, followerTrade)

      // Step 5: Execute via broker
      const order = await this.broker.placeOrder({
        symbol: followerTrade.symbol,
        side: followerTrade.side,
        quantity: followerTrade.quantity,
        type: copyConfig.orderType || 'market',
        timeInForce: 'day'
      })

      // Step 6: Record successful execution
      execution.status = EXECUTION_STATUS.EXECUTED
      execution.orderId = order.id
      execution.trade = followerTrade
      execution.fillPrice = order.fillPrice
      execution.fillQuantity = order.fillQuantity

      this.emit('trade_executed', execution)

    } catch (error) {
      execution.status = EXECUTION_STATUS.FAILED
      execution.error = error.message
      this.emit('trade_failed', execution)
    }

    this.executionHistory.push(execution)
    return execution
  }

  /**
   * Transform leader's trade to follower's trade
   * @param {Object} leaderTrade - Leader's trade
   * @param {Object} copyConfig - Copy configuration
   * @returns {Object|null} Transformed trade or null if skipped
   */
  transformTrade(leaderTrade, copyConfig) {
    const {
      allocation,
      mode,
      maxPositionSize,
      minTradeSize = 1
    } = copyConfig

    // Calculate scaled quantity based on allocation mode
    let scaledQuantity

    if (mode === 'fixed_amount') {
      // Fixed dollar amount per trade
      const tradeValue = allocation
      scaledQuantity = Math.floor(tradeValue / leaderTrade.price)
    } else {
      // Percentage of leader's position
      const scaleFactor = allocation / 100
      scaledQuantity = Math.floor(leaderTrade.quantity * scaleFactor)
    }

    // Enforce minimum trade size
    if (scaledQuantity < minTradeSize) {
      return null
    }

    // Enforce maximum position size
    if (maxPositionSize) {
      const positionValue = scaledQuantity * leaderTrade.price
      const maxValue = copyConfig.portfolioValue * (maxPositionSize / 100)

      if (positionValue > maxValue) {
        scaledQuantity = Math.floor(maxValue / leaderTrade.price)
      }
    }

    return {
      symbol: leaderTrade.symbol,
      side: leaderTrade.side,
      quantity: scaledQuantity,
      price: leaderTrade.price,
      originalLeaderQuantity: leaderTrade.quantity
    }
  }

  /**
   * Validate trade against risk limits
   * @param {Object} copyConfig - Copy configuration
   * @param {Object} trade - Trade to validate
   * @throws {Error} If risk limit exceeded
   */
  async validateRiskLimits(copyConfig, trade) {
    const { stopLossPercent, maxDailyLoss, maxOpenPositions } = copyConfig

    // Check daily loss limit
    if (maxDailyLoss) {
      const todayLoss = await this.getTodayLoss(copyConfig.id)
      if (todayLoss >= maxDailyLoss) {
        throw new Error(`Daily loss limit (${maxDailyLoss}%) reached`)
      }
    }

    // Check max open positions
    if (maxOpenPositions) {
      const openPositions = await this.getOpenPositions(copyConfig.id)
      if (openPositions.length >= maxOpenPositions) {
        throw new Error(`Maximum open positions (${maxOpenPositions}) reached`)
      }
    }

    // Stop loss will be managed separately via position monitoring
    if (stopLossPercent) {
      this.scheduleStopLossMonitor(copyConfig.id, trade, stopLossPercent)
    }
  }

  /**
   * Schedule stop loss monitoring for a position
   * @param {string} copyId - Copy ID
   * @param {Object} trade - Trade to monitor
   * @param {number} stopLossPercent - Stop loss percentage
   */
  scheduleStopLossMonitor(copyId, trade, stopLossPercent) {
    const stopPrice = trade.side === 'buy'
      ? trade.price * (1 - stopLossPercent / 100)
      : trade.price * (1 + stopLossPercent / 100)

    this.emit('stop_loss_set', {
      copyId,
      symbol: trade.symbol,
      stopPrice,
      originalPrice: trade.price
    })
  }

  /**
   * Get today's realized loss for a copy configuration
   * @param {string} copyId - Copy ID
   * @returns {number} Today's loss as percentage
   */
  async getTodayLoss(copyId) {
    const today = new Date().toISOString().split('T')[0]
    const todayExecutions = this.executionHistory.filter(e =>
      e.copyId === copyId &&
      e.timestamp.startsWith(today) &&
      e.status === EXECUTION_STATUS.EXECUTED
    )

    // Calculate realized P&L from closed positions
    // This would query actual positions from broker
    return 0 // Placeholder
  }

  /**
   * Get open positions for a copy configuration
   * @param {string} copyId - Copy ID
   * @returns {Array} Open positions
   */
  async getOpenPositions(copyId) {
    // Query broker for positions opened by this copy config
    const positions = await this.broker.getPositions()
    return positions.filter(p => p.metadata?.copyId === copyId)
  }

  /**
   * Get execution history for a copy configuration
   * @param {string} copyId - Copy ID
   * @param {number} limit - Maximum entries to return
   * @returns {Array} Execution history
   */
  getExecutionHistory(copyId, limit = 50) {
    return this.executionHistory
      .filter(e => e.copyId === copyId)
      .slice(-limit)
  }

  /**
   * Clear execution history
   */
  clearHistory() {
    this.executionHistory = []
  }
}

export default CopyExecutionEngine
```

### 3. Integration with Social Page

Update `src/pages/Social.jsx` to connect copy trading with real execution:

```javascript
import CopyExecutionEngine from '../services/social/copyExecutionEngine'
import { tradeSignalReceiver } from '../services/social/tradeSignalReceiver'
import { getBrokerAdapter } from '../services/brokers'

// In component
const handleConfirmCopy = async (config) => {
  const broker = getBrokerAdapter()

  // Check if broker is connected
  if (!broker || !broker.isConnected()) {
    // Show broker connection modal
    setShowBrokerModal(true)
    setPendingCopyConfig(config)
    return
  }

  // Create execution engine with broker
  const engine = new CopyExecutionEngine(broker)

  // Subscribe to leader's signals
  tradeSignalReceiver.subscribe(
    config.id,
    config.leaderId,
    async (leaderTrade) => {
      // Execute copy trade
      const result = await engine.executeCopyTrade(config, leaderTrade)

      // Update UI with result
      if (result.status === 'executed') {
        toast.success(`Copied trade: ${result.trade.side} ${result.trade.quantity} ${result.trade.symbol}`)
      } else if (result.status === 'failed') {
        toast.error(`Copy trade failed: ${result.error}`)
      }
    }
  )

  // Save copy configuration
  await saveCopyConfig(config)

  toast.success('Copy trading started!')
}

// Stop copy trading
const handleStopCopy = async (copyId) => {
  tradeSignalReceiver.unsubscribe(copyId)
  await updateCopyConfig(copyId, { status: 'paused' })
  toast.info('Copy trading paused')
}
```

---

## Database Schema Updates

Add these tables to track copy executions:

```sql
-- Track individual copy executions
CREATE TABLE copy_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  copy_id UUID REFERENCES copy_trading(id) ON DELETE CASCADE,
  leader_trade_id UUID,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
  quantity NUMERIC NOT NULL,
  price NUMERIC NOT NULL,
  fill_price NUMERIC,
  fill_quantity NUMERIC,
  broker_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for efficient querying
CREATE INDEX idx_copy_executions_copy_id ON copy_executions(copy_id);
CREATE INDEX idx_copy_executions_status ON copy_executions(status);
CREATE INDEX idx_copy_executions_executed_at ON copy_executions(executed_at);

-- Track daily P&L for each copy configuration
CREATE TABLE copy_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  copy_id UUID REFERENCES copy_trading(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  realized_pnl NUMERIC DEFAULT 0,
  unrealized_pnl NUMERIC DEFAULT 0,
  trades_count INT DEFAULT 0,
  win_count INT DEFAULT 0,
  loss_count INT DEFAULT 0,
  UNIQUE(copy_id, date)
);

-- Update trigger for performance tracking
CREATE OR REPLACE FUNCTION update_copy_performance()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO copy_performance (copy_id, date, trades_count)
  VALUES (NEW.copy_id, CURRENT_DATE, 1)
  ON CONFLICT (copy_id, date)
  DO UPDATE SET trades_count = copy_performance.trades_count + 1;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER after_copy_execution
AFTER INSERT ON copy_executions
FOR EACH ROW
WHEN (NEW.status = 'executed')
EXECUTE FUNCTION update_copy_performance();
```

---

## Safety Mechanisms

### 1. Paper Trading Mode

Default to paper trading until user explicitly enables live:

```javascript
const EXECUTION_MODES = {
  PAPER: 'paper',
  LIVE: 'live'
}

class CopyExecutionEngine {
  constructor(brokerAdapter, mode = EXECUTION_MODES.PAPER) {
    this.broker = brokerAdapter
    this.mode = mode
    this.paperPortfolio = new Map() // For paper trading
  }

  async executeCopyTrade(copyConfig, leaderTrade) {
    if (this.mode === EXECUTION_MODES.PAPER) {
      return this.executePaperTrade(copyConfig, leaderTrade)
    }
    return this.executeLiveTrade(copyConfig, leaderTrade)
  }

  async executePaperTrade(copyConfig, leaderTrade) {
    const followerTrade = this.transformTrade(leaderTrade, copyConfig)

    // Simulate execution without real broker
    const execution = {
      id: crypto.randomUUID(),
      status: 'executed',
      mode: 'paper',
      trade: followerTrade,
      fillPrice: leaderTrade.price * (1 + Math.random() * 0.001), // Simulate slippage
      timestamp: new Date().toISOString()
    }

    // Track in paper portfolio
    this.updatePaperPortfolio(copyConfig.id, execution)

    return execution
  }
}
```

### 2. Daily Loss Limits

```javascript
async validateDailyLoss(copyConfig) {
  const { maxDailyLoss, portfolioValue } = copyConfig

  if (!maxDailyLoss) return true

  const todayPnL = await this.getTodayPnL(copyConfig.id)
  const lossPercent = (todayPnL / portfolioValue) * 100

  if (lossPercent <= -maxDailyLoss) {
    // Pause copy trading for the day
    await this.pauseCopyTrading(copyConfig.id, 'Daily loss limit reached')
    return false
  }

  return true
}
```

### 3. Trade Confirmation (Optional)

```javascript
// In UI component
const executeWithConfirmation = async (copyConfig, trade, engine) => {
  if (copyConfig.requireConfirmation) {
    const confirmed = await showTradeConfirmation(trade)
    if (!confirmed) {
      return { status: 'skipped', reason: 'User cancelled' }
    }
  }

  return engine.executeCopyTrade(copyConfig, trade)
}

// Confirmation modal
function TradeConfirmationModal({ trade, onConfirm, onCancel, timeout = 30 }) {
  const [remaining, setRemaining] = useState(timeout)

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) {
          onCancel() // Auto-cancel if not confirmed
          return 0
        }
        return r - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [onCancel])

  return (
    <div className="trade-confirmation-modal">
      <h3>Confirm Copy Trade</h3>
      <div className="trade-details">
        <span>{trade.side.toUpperCase()}</span>
        <span>{trade.quantity} shares</span>
        <span>{trade.symbol}</span>
        <span>@ ${trade.price}</span>
      </div>
      <div className="countdown">Auto-cancel in {remaining}s</div>
      <div className="actions">
        <button onClick={onCancel}>Cancel</button>
        <button onClick={onConfirm} className="primary">Confirm</button>
      </div>
    </div>
  )
}
```

### 4. Emergency Stop

```javascript
// One-click emergency stop
const emergencyStopAllCopies = async () => {
  // Unsubscribe from all signals
  for (const [copyId] of tradeSignalReceiver.subscribers) {
    tradeSignalReceiver.unsubscribe(copyId)
  }

  // Update all copy configs to paused
  await supabase
    .from('copy_trading')
    .update({ status: 'paused', paused_reason: 'Emergency stop' })
    .eq('user_id', currentUser.id)
    .eq('status', 'active')

  // Close all open positions (optional)
  const confirm = await showConfirmation(
    'Close all positions?',
    'This will close all positions opened by copy trading.'
  )

  if (confirm) {
    await closeAllCopyPositions()
  }

  toast.warning('All copy trading stopped')
}
```

---

## Monitoring Dashboard

Add real-time monitoring for active copies:

```jsx
function CopyMonitoringDashboard({ activeCopies }) {
  const [liveData, setLiveData] = useState({})

  useEffect(() => {
    // Subscribe to real-time updates
    const channel = supabase
      .channel('copy_updates')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'copy_executions'
      }, (payload) => {
        setLiveData(prev => ({
          ...prev,
          [payload.new.copy_id]: payload.new
        }))
      })
      .subscribe()

    return () => channel.unsubscribe()
  }, [])

  return (
    <div className="copy-monitoring">
      <h3>Active Copy Trading</h3>
      {activeCopies.map(copy => (
        <div key={copy.id} className="copy-status-card">
          <div className="copy-header">
            <span>{copy.leaderName}</span>
            <span className={`status ${copy.status}`}>{copy.status}</span>
          </div>
          <div className="copy-metrics">
            <div className="metric">
              <span className="label">Today P&L</span>
              <span className={`value ${copy.todayPnL >= 0 ? 'positive' : 'negative'}`}>
                ${copy.todayPnL?.toFixed(2)}
              </span>
            </div>
            <div className="metric">
              <span className="label">Trades Today</span>
              <span className="value">{copy.tradesToday}</span>
            </div>
            <div className="metric">
              <span className="label">Last Signal</span>
              <span className="value">{formatTimeAgo(liveData[copy.id]?.executed_at)}</span>
            </div>
          </div>
          <div className="copy-actions">
            <button onClick={() => pauseCopy(copy.id)}>Pause</button>
            <button onClick={() => viewHistory(copy.id)}>History</button>
          </div>
        </div>
      ))}
    </div>
  )
}
```

---

## Testing Checklist

- [ ] Paper trading mode works correctly
- [ ] Position sizing matches configuration
- [ ] Excluded symbols are skipped
- [ ] Stop loss orders are placed
- [ ] Daily loss limits pause trading
- [ ] Emergency stop halts all copies
- [ ] Trade confirmations work (if enabled)
- [ ] Real-time updates appear in UI
- [ ] Execution history is recorded
- [ ] P&L calculations are accurate
