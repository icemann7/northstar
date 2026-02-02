import { useNavigate, Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Star, ExternalLink } from 'lucide-react'
import Card from '../common/Card'
import { formatCurrency, formatPercent, formatCompact } from '../../utils/formatters'
import { useWatchlist } from '../../contexts/WatchlistContext'

function WatchlistCard({ title, icon: Icon, data, isCrypto = false }) {
  const navigate = useNavigate()
  const { removeStock, removeCrypto } = useWatchlist()

  const handleRemove = symbol => {
    if (isCrypto) {
      removeCrypto(symbol)
    } else {
      removeStock(symbol)
    }
  }

  return (
    <Card>
      <Card.Header
        title={title}
        icon={Icon}
        action={
          <Link to="/watchlists" className="icon-btn" title="View all">
            <ExternalLink size={16} />
          </Link>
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

          {/* Data rows - show top 5 */}
          {data.slice(0, 5).map(item => {
            const changePercent = item.changePercent || 0
            const isPositive = changePercent >= 0
            const handleRowClick = () => {
              const type = isCrypto ? 'crypto' : 'stock'
              navigate(`/asset/${item.symbol}?type=${type}`)
            }

            return (
              <div
                key={item.symbol}
                className="watchlist-row clickable"
                role="button"
                tabIndex={0}
                onClick={handleRowClick}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleRowClick()
                  }
                }}
              >
                <div className="watchlist-symbol">
                  <div className="watchlist-symbol-icon">{item.symbol.slice(0, 2)}</div>
                  <div className="watchlist-symbol-info">
                    <span className="watchlist-symbol-name">{item.symbol}</span>
                    <span className="watchlist-symbol-full">{item.name}</span>
                  </div>
                </div>

                <span className="watchlist-price">
                  {item.price == null
                    ? '--'
                    : isCrypto && item.price >= 1
                      ? formatCurrency(item.price, { maximumFractionDigits: 2 })
                      : isCrypto && item.price < 1
                        ? `$${item.price.toFixed(4)}`
                        : formatCurrency(item.price)}
                </span>

                <div className={`watchlist-change price-change ${isPositive ? 'up' : 'down'}`}>
                  {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  <span>{formatPercent(changePercent)}</span>
                </div>

                <span className="text-muted">
                  {item.volume != null ? formatCompact(item.volume) : '--'}
                </span>

                <div className="watchlist-actions">
                  <button
                    className="icon-btn"
                    title="Remove from watchlist"
                    onClick={e => {
                      e.stopPropagation()
                      handleRemove(item.symbol)
                    }}
                  >
                    <Star size={16} fill="var(--accent-warning)" color="var(--accent-warning)" />
                  </button>
                </div>
              </div>
            )
          })}

          {data.length === 0 && (
            <div className="empty-state compact">
              <p>No items in watchlist</p>
              <Link to="/watchlists" className="btn btn-primary btn-sm">
                Add symbols
              </Link>
            </div>
          )}
        </div>
      </Card.Body>
    </Card>
  )
}

export default WatchlistCard
