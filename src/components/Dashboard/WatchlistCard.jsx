import { TrendingUp, TrendingDown, Star, MoreHorizontal } from 'lucide-react'
import Card from '../common/Card'
import { formatCurrency, formatPercent, formatPriceChange } from '../../utils/formatters'

function WatchlistCard({ title, icon: Icon, data, isCrypto = false }) {
  return (
    <Card>
      <Card.Header
        title={title}
        icon={Icon}
        actions={
          <button className="icon-btn">
            <MoreHorizontal size={18} />
          </button>
        }
      />
      <Card.Body noPadding>
        <div className="watchlist-table">
          {/* Header row */}
          <div className="watchlist-row watchlist-header">
            <span>Asset</span>
            <span>Price</span>
            <span>24h Change</span>
            <span>Volume</span>
            <span></span>
          </div>

          {/* Data rows */}
          {data.map((item) => {
            const isPositive = item.change >= 0

            return (
              <div key={item.symbol} className="watchlist-row">
                <div className="watchlist-symbol">
                  <div className="watchlist-symbol-icon">
                    {item.symbol.slice(0, 2)}
                  </div>
                  <div className="watchlist-symbol-info">
                    <span className="watchlist-symbol-name">{item.symbol}</span>
                    <span className="watchlist-symbol-full">{item.name}</span>
                  </div>
                </div>

                <span className="watchlist-price">
                  {isCrypto && item.price >= 1
                    ? formatCurrency(item.price, { maximumFractionDigits: 2 })
                    : isCrypto && item.price < 1
                    ? `$${item.price.toFixed(4)}`
                    : formatCurrency(item.price)
                  }
                </span>

                <div className={`watchlist-change price-change ${isPositive ? 'up' : 'down'}`}>
                  {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  <span>{formatPercent(item.changePercent)}</span>
                </div>

                <span className="text-muted">{item.volume}</span>

                <div className="watchlist-actions">
                  <button className="icon-btn" title="Remove from watchlist">
                    <Star size={16} fill="var(--accent-warning)" color="var(--accent-warning)" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </Card.Body>
    </Card>
  )
}

export default WatchlistCard
