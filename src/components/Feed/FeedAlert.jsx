/**
 * FeedAlert Component
 * Displays a suggested price alert with quick-create buttons
 */

import { useState, useEffect } from 'react'
import { Bell, TrendingUp, TrendingDown, Plus, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchQuote } from '../../services/marketLookup'
import { formatCurrency } from '../../utils/formatters'

export function FeedAlert({ alert, onCreateAlert }) {
  const { symbol: rawSymbol, presets, reason } = alert
  // Normalize symbol - handle object or string input
  const symbol = typeof rawSymbol === 'string'
    ? rawSymbol
    : rawSymbol?.symbol || rawSymbol?.ticker || rawSymbol?.id || 'UNKNOWN'

  const [price, setPrice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [createdAlert, setCreatedAlert] = useState(null)

  // Fetch current price
  useEffect(() => {
    const loadPrice = async () => {
      try {
        const quote = await fetchQuote(symbol, 'stock')
        setPrice(quote?.price || null)
      } catch (error) {
        console.warn(`[FeedAlert] Failed to fetch price for ${symbol}:`, error)
      } finally {
        setLoading(false)
      }
    }

    loadPrice()
  }, [symbol])

  const handleCreateAlert = (preset) => {
    if (!price) return

    const isNegative = preset.startsWith('-')
    const percent = parseFloat(preset.replace('%', '')) / 100
    const targetPrice = price * (1 + percent)
    const alertType = isNegative ? 'PRICE_BELOW' : 'PRICE_ABOVE'

    // Show confirmation
    setCreatedAlert({ preset, targetPrice, alertType })

    // In production, this would call the alerts service
    if (onCreateAlert) {
      onCreateAlert({
        symbol,
        targetPrice,
        alertType,
        condition: isNegative ? 'below' : 'above'
      })
    }

    // Reset after 3 seconds
    setTimeout(() => setCreatedAlert(null), 3000)
  }

  const getPresetColor = (preset) => {
    return preset.startsWith('-') ? 'red' : 'green'
  }

  return (
    <div className="feed-alert">
      <div className="feed-alert-header">
        <div className="feed-alert-icon">
          <Bell size={16} />
        </div>
        <div className="feed-alert-info">
          <span className="feed-alert-badge">Alert Suggestion</span>
          <span className="feed-alert-reason">{reason}</span>
        </div>
      </div>

      <div className="feed-alert-symbol">
        <Link to={`/asset/${symbol.toLowerCase()}`} className="feed-alert-symbol-link">
          {symbol.toUpperCase()}
        </Link>
        {loading ? (
          <span className="feed-alert-price loading">Loading...</span>
        ) : price ? (
          <span className="feed-alert-price">{formatCurrency(price)}</span>
        ) : (
          <span className="feed-alert-price">Price unavailable</span>
        )}
      </div>

      {createdAlert ? (
        <div className="feed-alert-created">
          <Check size={16} />
          <span>Alert created: {symbol} {createdAlert.alertType === 'PRICE_ABOVE' ? 'above' : 'below'} {formatCurrency(createdAlert.targetPrice)}</span>
        </div>
      ) : (
        <div className="feed-alert-presets">
          {presets.map(preset => (
            <button
              key={preset}
              className={`feed-alert-preset ${getPresetColor(preset)}`}
              onClick={() => handleCreateAlert(preset)}
              disabled={!price || loading}
            >
              {preset.startsWith('-') ? (
                <TrendingDown size={12} />
              ) : (
                <TrendingUp size={12} />
              )}
              {preset}
            </button>
          ))}
        </div>
      )}

      <Link to={`/alerts?symbol=${symbol}`} className="feed-alert-custom">
        <Plus size={12} />
        Custom alert
      </Link>
    </div>
  )
}

export default FeedAlert
