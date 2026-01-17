import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PieChart,
  DollarSign
} from 'lucide-react'
import { formatCurrency, formatPercent } from '../../utils/formatters'
import { portfolioStats, topMovers } from '../../data/dummyData'

function QuickStats() {
  const stats = [
    {
      id: 'portfolio-value',
      label: 'Portfolio Value',
      value: formatCurrency(portfolioStats.totalValue),
      change: portfolioStats.dayChangePercent,
      icon: Wallet,
      iconColor: 'blue'
    },
    {
      id: 'day-change',
      label: "Today's Change",
      value: formatCurrency(portfolioStats.dayChange),
      change: portfolioStats.dayChangePercent,
      icon: portfolioStats.dayChange >= 0 ? TrendingUp : TrendingDown,
      iconColor: portfolioStats.dayChange >= 0 ? 'green' : 'red'
    },
    {
      id: 'total-gain',
      label: 'Total Gain',
      value: formatCurrency(portfolioStats.totalGain),
      change: portfolioStats.totalGainPercent,
      icon: PieChart,
      iconColor: 'purple'
    },
    {
      id: 'cash',
      label: 'Cash Balance',
      value: formatCurrency(portfolioStats.cashBalance),
      subtext: `${portfolioStats.positions} positions`,
      icon: DollarSign,
      iconColor: 'orange'
    }
  ]

  return (
    <div className="quick-stats">
      {stats.map((stat) => {
        const Icon = stat.icon
        const isPositive = stat.change >= 0

        return (
          <div key={stat.id} className="quick-stat-card">
            <div className="quick-stat-header">
              <div className={`quick-stat-icon ${stat.iconColor}`}>
                <Icon size={20} />
              </div>
            </div>
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label">
              {stat.label}
              {stat.change !== undefined && (
                <span className={`stat-change ${isPositive ? 'positive' : 'negative'}`} style={{ marginLeft: '8px' }}>
                  {isPositive ? '↑' : '↓'} {formatPercent(Math.abs(stat.change))}
                </span>
              )}
              {stat.subtext && (
                <span style={{ marginLeft: '8px', color: 'var(--text-muted)' }}>
                  · {stat.subtext}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default QuickStats
