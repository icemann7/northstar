import { BarChart3, Bitcoin } from 'lucide-react'
import QuickStats from '../components/Dashboard/QuickStats'
import MarketOverview from '../components/Dashboard/MarketOverview'
import WatchlistCard from '../components/Dashboard/WatchlistCard'
import NewsCard from '../components/Dashboard/NewsCard'
import { useWatchlist } from '../contexts/WatchlistContext'

function Dashboard() {
  const { getEnrichedStocks, getEnrichedCrypto } = useWatchlist()

  // Get watchlist data with live prices
  const stocksData = getEnrichedStocks()
  const cryptoData = getEnrichedCrypto()

  return (
    <div className="dashboard">
      <h1 className="visually-hidden">Dashboard</h1>

      {/* Quick Stats - Full Width */}
      <div className="dashboard-col-12">
        <QuickStats />
      </div>

      {/* Market Overview - Full Width */}
      <div className="dashboard-col-12">
        <MarketOverview />
      </div>

      {/* Watchlists and News - Split Layout */}
      <div className="dashboard-col-8">
        {/* Stock Watchlist */}
        <WatchlistCard
          title="Stock Watchlist"
          icon={BarChart3}
          data={stocksData}
        />

        {/* Crypto Watchlist - with margin top */}
        <div style={{ marginTop: 'var(--spacing-lg)' }}>
          <WatchlistCard
            title="Crypto Watchlist"
            icon={Bitcoin}
            data={cryptoData}
            isCrypto
          />
        </div>
      </div>

      {/* News Feed - Sidebar */}
      <div className="dashboard-col-4">
        <NewsCard />
      </div>
    </div>
  )
}

export default Dashboard
