import { TrendingUp, TrendingDown } from 'lucide-react'
import Card from '../common/Card'
import { formatCurrency, formatPercent, getPriceChangeClass } from '../../utils/formatters'
import { marketIndices } from '../../data/dummyData'

function MarketOverview() {
  return (
    <Card>
      <Card.Header title="Market Overview" icon={TrendingUp} />
      <Card.Body>
        <div className="market-overview-grid">
          {marketIndices.map((index) => {
            const isPositive = index.change >= 0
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
        </div>
      </Card.Body>
    </Card>
  )
}

export default MarketOverview
