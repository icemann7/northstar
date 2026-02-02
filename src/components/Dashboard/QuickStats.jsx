import { Wallet, TrendingUp, TrendingDown, PieChart, DollarSign } from 'lucide-react'
import { formatCurrency, formatPercent } from '../../utils/formatters'
import { usePortfolio } from '../../contexts/PortfolioContext'

function QuickStats() {
  const {
    totalValue,
    totalCash,
    totalGain,
    totalGainPercent,
    dayChange,
    dayChangePercent,
    positionsCount,
    loading: _loading,
  } = usePortfolio()

  // Check if we have any real portfolio data
  const hasData = totalValue > 0 || totalCash > 0 || positionsCount > 0

  // Format value with fallback for empty state
  const formatValue = value => {
    if (!hasData && value === 0) return '--'
    return formatCurrency(value)
  }

  const stats = [
    {
      id: 'portfolio-value',
      label: 'Portfolio Value',
      value: formatValue(totalValue),
      change: hasData ? dayChangePercent : undefined,
      icon: Wallet,
      iconColor: 'blue',
    },
    {
      id: 'day-change',
      label: "Today's Change",
      value: formatValue(dayChange),
      change: hasData ? dayChangePercent : undefined,
      icon: dayChange >= 0 ? TrendingUp : TrendingDown,
      iconColor: dayChange >= 0 ? 'green' : 'red',
    },
    {
      id: 'total-gain',
      label: 'Total Gain',
      value: formatValue(totalGain),
      change: hasData ? totalGainPercent : undefined,
      icon: PieChart,
      iconColor: 'purple',
    },
    {
      id: 'cash',
      label: 'Cash Balance',
      value: formatValue(totalCash),
      subtext: hasData ? `${positionsCount} positions` : 'Start paper trading',
      icon: DollarSign,
      iconColor: 'orange',
    },
  ]

  return (
    <div className="quick-stats">
      {stats.map(stat => {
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
                <span
                  className={`stat-change ${isPositive ? 'positive' : 'negative'}`}
                  style={{ marginLeft: '8px' }}
                >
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
