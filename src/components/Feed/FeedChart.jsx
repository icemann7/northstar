/**
 * FeedChart Component
 * Displays a mini price chart card
 */

import { useState, useEffect } from 'react'
import { TrendingUp, TrendingDown, ExternalLink, Bell, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchQuote } from '../../services/marketLookup'
import { formatCurrency, formatPercent } from '../../utils/formatters'

export function FeedChart({ chart }) {
  const { symbol, assetType } = chart
  const [quote, setQuote] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Fetch quote data
  useEffect(() => {
    const loadQuote = async () => {
      try {
        setLoading(true)
        const data = await fetchQuote(symbol, assetType)
        setQuote(data)
      } catch (err) {
        console.warn(`[FeedChart] Failed to fetch ${symbol}:`, err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadQuote()
  }, [symbol, assetType])

  // Generate sparkline data (mock for now)
  const generateSparkline = () => {
    const points = []
    const basePrice = quote?.price || 100
    let current = basePrice

    for (let i = 0; i < 20; i++) {
      current = current * (1 + (Math.random() - 0.5) * 0.02)
      points.push(current)
    }

    // Normalize to 0-100 range
    const min = Math.min(...points)
    const max = Math.max(...points)
    const range = max - min || 1

    return points.map((p, i) => ({
      x: (i / (points.length - 1)) * 100,
      y: 100 - ((p - min) / range) * 80 - 10
    }))
  }

  if (loading) {
    return (
      <div className="feed-chart loading">
        <div className="feed-chart-skeleton">
          <div className="skeleton-symbol" />
          <div className="skeleton-price" />
          <div className="skeleton-sparkline" />
        </div>
      </div>
    )
  }

  if (error || !quote) {
    return null // Don't show errored charts
  }

  const isPositive = (quote.changePercent || 0) >= 0
  const sparklinePoints = generateSparkline()
  const sparklinePath = sparklinePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ')

  return (
    <div className="feed-chart">
      <div className="feed-chart-header">
        <div className="feed-chart-symbol">
          <Link to={`/asset/${symbol.toLowerCase()}`}>
            {symbol.toUpperCase()}
          </Link>
          {quote.name && (
            <span className="feed-chart-name">{quote.name}</span>
          )}
        </div>

        <div className={`feed-chart-change ${isPositive ? 'positive' : 'negative'}`}>
          {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          <span>{formatPercent(quote.changePercent)}</span>
        </div>
      </div>

      <div className="feed-chart-price">
        {formatCurrency(quote.price)}
      </div>

      <div className="feed-chart-sparkline">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path
            d={sparklinePath}
            fill="none"
            stroke={isPositive ? 'var(--accent-green)' : 'var(--accent-red)'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="feed-chart-footer">
        <Link to={`/asset/${symbol.toLowerCase()}`} className="feed-chart-action">
          <ExternalLink size={12} />
          View
        </Link>
        <Link to={`/alerts?symbol=${symbol}`} className="feed-chart-action">
          <Bell size={12} />
          Alert
        </Link>
        <Link to={`/watchlists?add=${symbol}`} className="feed-chart-action">
          <Plus size={12} />
          Watch
        </Link>
      </div>
    </div>
  )
}

export default FeedChart
