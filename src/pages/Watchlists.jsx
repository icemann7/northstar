import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  TrendingUp,
  TrendingDown,
  Star,
  Search,
  Plus,
  BarChart3,
  Bitcoin,
  RefreshCcw,
} from 'lucide-react'
import Card from '../components/common/Card'
import { formatCompact, formatCurrency, formatPercent } from '../utils/formatters'
import {
  getDefaultMarketList,
  getDefaultMarketListWithPrices,
  refreshCryptoPrices,
  refreshStockPrices,
  searchCrypto,
  searchStocks,
} from '../services/marketLookup'

// Storage keys for persisting watchlists
const WATCHLIST_STOCKS_KEY = 'northstar_watchlist_stocks'
const WATCHLIST_CRYPTO_KEY = 'northstar_watchlist_crypto'

// Load saved watchlist from localStorage
function loadWatchlist(key) {
  try {
    const saved = localStorage.getItem(key)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

// Save watchlist to localStorage
function saveWatchlist(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Failed to save watchlist - silently ignore
  }
}

function Watchlists() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('stocks')
  const [searchQuery, setSearchQuery] = useState('')
  const [stocks, setStocks] = useState(() => loadWatchlist(WATCHLIST_STOCKS_KEY))
  const [crypto, setCrypto] = useState(() => loadWatchlist(WATCHLIST_CRYPTO_KEY))
  const [lookupTab, setLookupTab] = useState('stocks')
  const [lookupQuery, setLookupQuery] = useState('')
  const [lookupResults, setLookupResults] = useState(() => getDefaultMarketList('stocks'))
  const [lookupStatus, setLookupStatus] = useState('idle')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const stocksRef = useRef(stocks)
  const cryptoRef = useRef(crypto)

  const currentList = activeTab === 'stocks' ? stocks : crypto
  const filteredList = currentList.filter(
    item =>
      item.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleRemove = symbol => {
    if (activeTab === 'stocks') {
      setStocks(stocks.filter(s => s.symbol !== symbol))
    } else {
      setCrypto(crypto.filter(c => c.symbol !== symbol))
    }
  }

  const handleAddFromLookup = result => {
    if (lookupTab === 'stocks') {
      setStocks(prev => {
        if (prev.some(item => item.symbol === result.symbol)) return prev
        return [
          ...prev,
          {
            symbol: result.symbol,
            name: result.name,
            price: Number.isFinite(result.price) ? result.price : null,
            change: Number.isFinite(result.change) ? result.change : 0,
            changePercent: Number.isFinite(result.changePercent) ? result.changePercent : 0,
            volume: Number.isFinite(result.volume) ? result.volume : null,
            marketCap: Number.isFinite(result.marketCap) ? result.marketCap : null,
          },
        ]
      })
    } else {
      setCrypto(prev => {
        if (prev.some(item => item.symbol === result.symbol)) return prev
        return [
          ...prev,
          {
            symbol: result.symbol,
            name: result.name,
            price: Number.isFinite(result.price) ? result.price : null,
            change: 0,
            changePercent: Number.isFinite(result.changePercent) ? result.changePercent : 0,
            volume: null,
            marketCap: null,
            id: result.id,
          },
        ]
      })
    }
  }

  // Keep refs in sync with state
  useEffect(() => {
    stocksRef.current = stocks
    saveWatchlist(WATCHLIST_STOCKS_KEY, stocks)
  }, [stocks])

  useEffect(() => {
    cryptoRef.current = crypto
    saveWatchlist(WATCHLIST_CRYPTO_KEY, crypto)
  }, [crypto])

  const refreshPrices = useCallback(async () => {
    setIsRefreshing(true)
    const controller = new AbortController()

    try {
      const stockSymbols = stocksRef.current.map(item => item.symbol)
      const cryptoIds = cryptoRef.current.map(item => item.id).filter(Boolean)

      const [stockQuotes, cryptoQuotes] = await Promise.all([
        refreshStockPrices(stockSymbols, { signal: controller.signal }),
        refreshCryptoPrices(cryptoIds, { signal: controller.signal }),
      ])

      if (stockQuotes) {
        setStocks(prev =>
          prev.map(item => {
            const quote = stockQuotes[item.symbol]
            if (!quote) return item
            return {
              ...item,
              name: quote.name || item.name,
              price: Number.isFinite(quote.price) ? quote.price : item.price,
              change: Number.isFinite(quote.change) ? quote.change : item.change,
              changePercent: Number.isFinite(quote.changePercent)
                ? quote.changePercent
                : item.changePercent,
              volume: Number.isFinite(quote.volume) ? quote.volume : item.volume,
              marketCap: Number.isFinite(quote.marketCap) ? quote.marketCap : item.marketCap,
            }
          })
        )
      }

      if (cryptoQuotes) {
        setCrypto(prev =>
          prev.map(item => {
            const key = item.id
            const quote = cryptoQuotes[key]
            if (!quote) return item
            return {
              ...item,
              price: Number.isFinite(quote.usd) ? quote.usd : item.price,
              changePercent: Number.isFinite(quote.usd_24h_change)
                ? quote.usd_24h_change
                : item.changePercent,
            }
          })
        )
      }

      setLastUpdated(new Date())
    } finally {
      setIsRefreshing(false)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const trimmed = lookupQuery.trim()
    const controller = new AbortController()

    if (!trimmed || trimmed.length < 2) {
      // Fetch default list with prices for trending view
      setLookupStatus('loading')
      getDefaultMarketListWithPrices(lookupTab)
        .then(results => {
          if (!controller.signal.aborted) {
            setLookupResults(results)
            setLookupStatus('idle')
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setLookupResults(getDefaultMarketList(lookupTab))
            setLookupStatus('idle')
          }
        })
      return () => controller.abort()
    }

    const timer = setTimeout(async () => {
      setLookupStatus('loading')
      const fetcher = lookupTab === 'stocks' ? searchStocks : searchCrypto

      const results = await fetcher(trimmed, { signal: controller.signal })
      if (!controller.signal.aborted) {
        setLookupResults(results)
        setLookupStatus('idle')
      }
    }, 350)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [lookupQuery, lookupTab])

  useEffect(() => {
    refreshPrices()
    const interval = setInterval(refreshPrices, 120000)

    return () => clearInterval(interval)
  }, [refreshPrices])

  const trimmedLookup = lookupQuery.trim()
  const shouldPromptMore = trimmedLookup.length > 0 && trimmedLookup.length < 2

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Watchlists</h1>
        <p className="page-subtitle">Track your favorite stocks and cryptocurrencies</p>
      </div>

      <Card className="market-lookup-card">
        <div className="market-lookup-header">
          <div>
            <h2 className="market-lookup-title">Market Lookup</h2>
            <p className="market-lookup-subtitle">
              Search live markets and add symbols to your watchlist.
            </p>
          </div>
          <div className="market-lookup-tabs">
            <button
              className={`market-lookup-tab ${lookupTab === 'stocks' ? 'active' : ''}`}
              onClick={() => setLookupTab('stocks')}
            >
              <BarChart3 size={16} />
              Stocks
            </button>
            <button
              className={`market-lookup-tab ${lookupTab === 'crypto' ? 'active' : ''}`}
              onClick={() => setLookupTab('crypto')}
            >
              <Bitcoin size={16} />
              Crypto
            </button>
          </div>
        </div>

        <div className="market-lookup-controls">
          <div className="search-input-wrapper">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder={`Search ${lookupTab === 'stocks' ? 'tickers' : 'coins'}...`}
              value={lookupQuery}
              onChange={e => setLookupQuery(e.target.value)}
            />
          </div>
          <div className="market-lookup-status">
            {lookupStatus === 'loading' ? (
              <span className="lookup-loading">
                <span className="loading-spinner" style={{ width: 16, height: 16 }} />
                Fetching live results
              </span>
            ) : (
              <span className="lookup-note">
                {shouldPromptMore
                  ? 'Type 2+ characters'
                  : trimmedLookup
                    ? 'Live results'
                    : 'Trending list'}
              </span>
            )}
          </div>
        </div>

        <div className="market-results">
          {lookupResults.map(result => {
            const list = lookupTab === 'stocks' ? stocks : crypto
            const isAdded = list.some(item => item.symbol === result.symbol)
            const hasPrice = Number.isFinite(result.price)
            const changePercent = Number.isFinite(result.changePercent)
              ? result.changePercent
              : null

            return (
              <div key={`${result.symbol}-${result.name}`} className="market-result-row">
                <div className="market-result-main">
                  <span className="result-ticker">{result.symbol}</span>
                  <span className="result-name">{result.name}</span>
                </div>
                <div className="market-result-meta">
                  {lookupTab === 'stocks' ? (
                    <span className="result-pill">{result.exchange || 'Market'}</span>
                  ) : (
                    <span className="result-pill">Rank {result.marketCapRank || '--'}</span>
                  )}
                </div>
                <div className="market-result-price">
                  {hasPrice ? formatCurrency(result.price, { maximumFractionDigits: 4 }) : '--'}
                  {changePercent !== null && (
                    <span
                      className={`result-change ${changePercent >= 0 ? 'positive' : 'negative'}`}
                    >
                      {changePercent >= 0 ? '+' : ''}
                      {changePercent.toFixed(2)}%
                    </span>
                  )}
                </div>
                <button
                  className={`btn btn-secondary btn-sm ${isAdded ? 'is-added' : ''}`}
                  onClick={() => handleAddFromLookup(result)}
                  disabled={isAdded}
                >
                  {isAdded ? (
                    'Added'
                  ) : (
                    <>
                      <Plus size={14} />
                      Add
                    </>
                  )}
                </button>
              </div>
            )
          })}

          {lookupResults.length === 0 && (
            <div className="empty-state compact">
              <Search size={32} />
              <h3 className="empty-state-title">No matches found</h3>
              <p className="empty-state-text">Try a different search term.</p>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="watchlist-controls">
          <div className="watchlist-tabs">
            <button
              className={`watchlist-tab ${activeTab === 'stocks' ? 'active' : ''}`}
              onClick={() => setActiveTab('stocks')}
            >
              <BarChart3 size={16} />
              Stocks ({stocks.length})
            </button>
            <button
              className={`watchlist-tab ${activeTab === 'crypto' ? 'active' : ''}`}
              onClick={() => setActiveTab('crypto')}
            >
              <Bitcoin size={16} />
              Crypto ({crypto.length})
            </button>
          </div>

          <div className="watchlist-actions">
            <div className="search-input-wrapper">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Search..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={refreshPrices}
              disabled={isRefreshing}
              title="Refresh live prices"
            >
              <RefreshCcw size={14} />
              {isRefreshing ? 'Refreshing' : 'Refresh'}
            </button>
            {lastUpdated && (
              <span className="watchlist-updated">
                Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>

        <Card.Body noPadding>
          <div className="watchlist-table">
            <div className="watchlist-row watchlist-header">
              <span>Asset</span>
              <span>Price</span>
              <span>24h Change</span>
              <span>Volume</span>
              <span>Market Cap</span>
              <span></span>
            </div>

            {filteredList.map(item => {
              const isPositive = item.change >= 0
              const isCrypto = activeTab === 'crypto'
              const hasPrice = Number.isFinite(item.price)
              const changePercent = Number.isFinite(item.changePercent) ? item.changePercent : null
              const volumeDisplay = Number.isFinite(item.volume)
                ? formatCompact(item.volume)
                : item.volume || '--'
              const marketCapDisplay = Number.isFinite(item.marketCap)
                ? formatCompact(item.marketCap)
                : item.marketCap || '--'

              const handleRowClick = () => {
                const type = isCrypto ? 'crypto' : 'stock'
                navigate(`/asset/${item.symbol}?type=${type}`)
              }

              return (
                <div
                  key={item.symbol}
                  className="watchlist-row clickable"
                  onClick={handleRowClick}
                  onKeyDown={e => e.key === 'Enter' && handleRowClick()}
                  role="button"
                  tabIndex={0}
                >
                  <div className="watchlist-symbol">
                    <div className="watchlist-symbol-icon">{item.symbol.slice(0, 2)}</div>
                    <div className="watchlist-symbol-info">
                      <span className="watchlist-symbol-name">{item.symbol}</span>
                      <span className="watchlist-symbol-full">{item.name}</span>
                    </div>
                  </div>

                  <span className="watchlist-price">
                    {!hasPrice
                      ? '--'
                      : isCrypto && item.price >= 1
                        ? formatCurrency(item.price, { maximumFractionDigits: 2 })
                        : isCrypto && item.price < 1
                          ? `$${item.price.toFixed(4)}`
                          : formatCurrency(item.price)}
                  </span>

                  <div className={`watchlist-change price-change ${isPositive ? 'up' : 'down'}`}>
                    {changePercent === null ? (
                      <span className="text-muted">--</span>
                    ) : (
                      <>
                        {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        <span>{formatPercent(changePercent)}</span>
                      </>
                    )}
                  </div>

                  <span className="text-muted">{volumeDisplay}</span>
                  <span className="text-muted">{marketCapDisplay}</span>

                  <div className="watchlist-actions-cell">
                    <button
                      className="icon-btn"
                      title="Remove from watchlist"
                      aria-label={`Remove ${item.symbol} from watchlist`}
                      onClick={e => {
                        e.stopPropagation()
                        handleRemove(item.symbol)
                      }}
                    >
                      <Star
                        size={16}
                        fill="var(--accent-warning)"
                        color="var(--accent-warning)"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              )
            })}

            {filteredList.length === 0 && (
              <div className="empty-state">
                {currentList.length === 0 ? (
                  <>
                    <Plus size={48} />
                    <h3 className="empty-state-title">No {activeTab} in watchlist</h3>
                    <p className="empty-state-text">Use Market Lookup above to add {activeTab}</p>
                  </>
                ) : (
                  <>
                    <Search size={48} />
                    <h3 className="empty-state-title">No results found</h3>
                    <p className="empty-state-text">Try a different search term</p>
                  </>
                )}
              </div>
            )}
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}

export default Watchlists
