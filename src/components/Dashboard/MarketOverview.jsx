import { useState, useEffect, useCallback } from 'react'
import { TrendingUp, TrendingDown, RefreshCcw } from 'lucide-react'
import Card from '../common/Card'
import { formatCurrency, formatPercent, getPriceChangeClass } from '../../utils/formatters'
import { refreshStockPrices, refreshCryptoPrices } from '../../services/marketLookup'

// Market indices to track
const STOCK_INDICES = [
  { symbol: 'SPY', name: 'S&P 500' },
  { symbol: 'QQQ', name: 'NASDAQ' },
  { symbol: 'DIA', name: 'Dow Jones' }
]
const CRYPTO_INDICES = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' }
]

const REFRESH_INTERVAL = 60000 // 1 minute

function MarketOverview() {
  const [indices, setIndices] = useState([])
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchMarketData = useCallback(async () => {
    setLoading(true)
    try {
      // Fetch stock indices
      const stockSymbols = STOCK_INDICES.map(i => i.symbol)
      const stockQuotes = await refreshStockPrices(stockSymbols)

      // Fetch crypto
      const cryptoIds = CRYPTO_INDICES.map(i => i.id)
      const cryptoQuotes = await refreshCryptoPrices(cryptoIds)

      const newIndices = []

      // Process stock quotes
      for (const idx of STOCK_INDICES) {
        const quote = stockQuotes?.[idx.symbol]
        newIndices.push({
          symbol: idx.symbol,
          name: idx.name,
          price: quote?.price || 0,
          change: quote?.change || 0,
          changePercent: quote?.changePercent || 0
        })
      }

      // Process crypto quotes
      for (const idx of CRYPTO_INDICES) {
        const quote = cryptoQuotes?.[idx.id]
        newIndices.push({
          symbol: idx.symbol,
          name: idx.name,
          price: quote?.usd || 0,
          change: 0,
          changePercent: quote?.usd_24h_change || 0
        })
      }

      setIndices(newIndices)
      setLastUpdated(new Date())
    } catch (error) {
      console.error('[MarketOverview] Failed to fetch market data:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMarketData()
    const interval = setInterval(fetchMarketData, REFRESH_INTERVAL)
    return () => clearInterval(interval)
  }, [fetchMarketData])

  return (
    <Card>
      <Card.Header
        title="Market Overview"
        icon={TrendingUp}
        action={
          <button
            className="icon-btn"
            onClick={fetchMarketData}
            disabled={loading}
            title="Refresh"
          >
            <RefreshCcw size={14} className={loading ? 'spinning' : ''} />
          </button>
        }
      />
      <Card.Body>
        <div className="market-overview-grid">
          {indices.map((index) => {
            const isPositive = index.changePercent >= 0
            const changeClass = getPriceChangeClass(index.change)

            return (
              <div key={index.symbol} className="market-item">
                <div className="market-item-header">
                  <span className="market-item-symbol">{index.symbol}</span>
                  <span className="market-item-name">{index.name}</span>
                </div>
                <div className="market-item-price">
                  {index.symbol === 'BTC'
                    ? formatCurrency(index.price, { maximumFractionDigits: 0 })
                    : formatCurrency(index.price, { maximumFractionDigits: 2 })
                  }
                </div>
                <div className="market-item-change">
                  <span className={`price-change ${isPositive ? 'up' : 'down'}`}>
                    {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span>{formatPercent(index.changePercent)}</span>
                  </span>
                </div>
              </div>
            )
          })}
          {indices.length === 0 && !loading && (
            <div className="empty-state compact">
              <p>Unable to load market data</p>
            </div>
          )}
        </div>
      </Card.Body>
    </Card>
  )
}

export default MarketOverview
