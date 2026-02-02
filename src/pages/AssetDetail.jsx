import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Star,
  StarOff,
  Play,
  FileText,
  Bell,
  RefreshCcw,
  ExternalLink,
  BarChart3,
  Calendar,
  DollarSign,
  Activity,
  Layers,
  Clock
} from 'lucide-react'
import { createChart } from 'lightweight-charts'
import Card from '../components/common/Card'
import { formatCurrency, formatCompact, formatPercent } from '../utils/formatters'
import { refreshStockPrices, refreshCryptoPrices } from '../services/marketLookup'
import { fetchHistoricalData } from '../services/historicalData'
import { marketCatalogCrypto } from '../data/dummyData'

// Storage keys for watchlists (shared with Watchlists page)
const WATCHLIST_STOCKS_KEY = 'northstar_watchlist_stocks'
const WATCHLIST_CRYPTO_KEY = 'northstar_watchlist_crypto'

// Load watchlist from localStorage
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
  } catch (err) {
    console.warn('Failed to save watchlist:', err)
  }
}

// Map crypto symbols to CoinGecko IDs
const CRYPTO_ID_MAP = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  AVAX: 'avalanche-2',
  MATIC: 'matic-network',
  LINK: 'chainlink',
  UNI: 'uniswap',
  ATOM: 'cosmos',
  LTC: 'litecoin',
}

// Get crypto ID from symbol
function getCryptoId(symbol) {
  const upperSymbol = symbol.toUpperCase()
  if (CRYPTO_ID_MAP[upperSymbol]) {
    return CRYPTO_ID_MAP[upperSymbol]
  }
  // Try to find in market catalog
  const found = marketCatalogCrypto.find(c => c.symbol.toUpperCase() === upperSymbol)
  return found?.id || symbol.toLowerCase()
}

function AssetDetail() {
  const { symbol } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const assetType = searchParams.get('type') || 'stock'

  const [quote, setQuote] = useState(null)
  const [historicalData, setHistoricalData] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [chartPeriod, setChartPeriod] = useState('1Y')
  const [isInWatchlist, setIsInWatchlist] = useState(false)
  const [error, setError] = useState(null)

  const chartContainerRef = useRef(null)
  const chartRef = useRef(null)

  // Check if symbol is in watchlist (load from localStorage)
  useEffect(() => {
    const key = assetType === 'crypto' ? WATCHLIST_CRYPTO_KEY : WATCHLIST_STOCKS_KEY
    const list = loadWatchlist(key)
    const found = list.some(item => item.symbol.toUpperCase() === symbol.toUpperCase())
    setIsInWatchlist(found)
  }, [symbol, assetType])

  // Toggle watchlist and persist to localStorage
  const toggleWatchlist = useCallback(() => {
    const key = assetType === 'crypto' ? WATCHLIST_CRYPTO_KEY : WATCHLIST_STOCKS_KEY
    const list = loadWatchlist(key)
    const upperSymbol = symbol.toUpperCase()

    if (isInWatchlist) {
      // Remove from watchlist
      const updated = list.filter(item => item.symbol.toUpperCase() !== upperSymbol)
      saveWatchlist(key, updated)
      setIsInWatchlist(false)
    } else {
      // Add to watchlist with current quote data
      const newItem = {
        symbol: upperSymbol,
        name: quote?.name || upperSymbol,
        price: quote?.price ?? null,
        change: quote?.change ?? 0,
        changePercent: quote?.changePercent ?? 0,
        volume: quote?.volume ?? null,
        marketCap: quote?.marketCap ?? null,
        ...(assetType === 'crypto' ? { id: getCryptoId(symbol) } : {})
      }
      saveWatchlist(key, [...list, newItem])
      setIsInWatchlist(true)
    }
  }, [symbol, assetType, isInWatchlist, quote])

  // Calculate date range based on period
  const getDateRange = useCallback((period) => {
    const endDate = new Date()
    const startDate = new Date()

    switch (period) {
      case '1D':
        startDate.setDate(endDate.getDate() - 1)
        break
      case '1W':
        startDate.setDate(endDate.getDate() - 7)
        break
      case '1M':
        startDate.setMonth(endDate.getMonth() - 1)
        break
      case '3M':
        startDate.setMonth(endDate.getMonth() - 3)
        break
      case '6M':
        startDate.setMonth(endDate.getMonth() - 6)
        break
      case '1Y':
        startDate.setFullYear(endDate.getFullYear() - 1)
        break
      case 'YTD':
        startDate.setMonth(0, 1)
        break
      default:
        startDate.setFullYear(endDate.getFullYear() - 1)
    }

    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      isIntraday: period === '1D'
    }
  }, [])

  // Fetch quote data
  const fetchQuote = useCallback(async () => {
    setIsRefreshing(true)
    try {
      if (assetType === 'crypto') {
        const cryptoId = getCryptoId(symbol)
        const prices = await refreshCryptoPrices([cryptoId])
        if (prices && prices[cryptoId]) {
          const data = prices[cryptoId]
          setQuote({
            symbol: symbol.toUpperCase(),
            name: marketCatalogCrypto.find(c => c.id === cryptoId)?.name || symbol,
            price: data.usd,
            change: 0,
            changePercent: data.usd_24h_change || 0,
            volume: null,
            marketCap: null,
          })
        }
      } else {
        const quotes = await refreshStockPrices([symbol.toUpperCase()])
        if (quotes && quotes[symbol.toUpperCase()]) {
          setQuote(quotes[symbol.toUpperCase()])
        }
      }
    } catch (err) {
      console.error('Failed to fetch quote:', err)
    } finally {
      setIsRefreshing(false)
    }
  }, [symbol, assetType])

  // Fetch historical data for chart
  const fetchChartData = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const { startDate, endDate, isIntraday } = getDateRange(chartPeriod)
      const symbolToFetch = assetType === 'crypto' ? getCryptoId(symbol) : symbol.toUpperCase()

      const data = await fetchHistoricalData(symbolToFetch, startDate, endDate, {
        assetType: assetType === 'crypto' ? 'crypto' : 'stock',
        interval: isIntraday ? '5min' : '1day'
      })

      if (data && data.data && data.data.length > 0) {
        setHistoricalData(data.data)
      } else {
        setError('No historical data available for this period')
      }
    } catch (err) {
      console.error('Failed to fetch historical data:', err)
      setError(err.message || 'Failed to load chart data')
    } finally {
      setIsLoading(false)
    }
  }, [symbol, assetType, chartPeriod, getDateRange])

  // Initial data fetch
  useEffect(() => {
    fetchQuote()
    fetchChartData()
  }, [fetchQuote, fetchChartData])

  // Create/update chart
  useEffect(() => {
    if (!chartContainerRef.current || historicalData.length === 0) return

    // Clean up previous chart
    if (chartRef.current) {
      chartRef.current.remove()
      chartRef.current = null
    }

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 400,
      layout: {
        background: { type: 'solid', color: 'transparent' },
        textColor: '#848d97',
        fontSize: 12
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.05)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.05)' }
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: 'rgba(88, 166, 255, 0.5)',
          width: 1,
          style: 2
        },
        horzLine: {
          color: 'rgba(88, 166, 255, 0.5)',
          width: 1,
          style: 2
        }
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.1)',
        scaleMargins: {
          top: 0.1,
          bottom: 0.2
        }
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.1)',
        timeVisible: true,
        secondsVisible: false
      },
      handleScale: {
        mouseWheel: true,
        pinch: true
      },
      handleScroll: {
        mouseMove: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false
      }
    })

    // Add candlestick series
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#3fb950',
      downColor: '#f85149',
      borderUpColor: '#3fb950',
      borderDownColor: '#f85149',
      wickUpColor: '#3fb950',
      wickDownColor: '#f85149'
    })

    // Format and set data
    const chartData = historicalData.map(bar => ({
      time: bar.date,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close
    })).sort((a, b) => a.time.localeCompare(b.time))

    candlestickSeries.setData(chartData)

    // Add volume series
    const volumeSeries = chart.addHistogramSeries({
      color: '#58a6ff',
      priceFormat: {
        type: 'volume'
      },
      priceScaleId: '',
      scaleMargins: {
        top: 0.85,
        bottom: 0
      }
    })

    const volumeData = historicalData.map(bar => ({
      time: bar.date,
      value: bar.volume,
      color: bar.close >= bar.open ? 'rgba(63, 185, 80, 0.3)' : 'rgba(248, 81, 73, 0.3)'
    })).sort((a, b) => a.time.localeCompare(b.time))

    volumeSeries.setData(volumeData)

    // Fit content
    chart.timeScale().fitContent()

    chartRef.current = chart

    // Handle resize
    const handleResize = () => {
      if (chartRef.current && chartContainerRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth
        })
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }
    }
  }, [historicalData])

  // Calculate stats from historical data
  const stats = (() => {
    if (!historicalData || historicalData.length === 0) {
      return {
        high52w: null,
        low52w: null,
        avgVolume: null,
        volatility: null
      }
    }

    const prices = historicalData.map(d => d.close)
    const highs = historicalData.map(d => d.high)
    const lows = historicalData.map(d => d.low)
    const volumes = historicalData.map(d => d.volume).filter(v => v > 0)

    // Calculate volatility (standard deviation of daily returns)
    const returns = []
    for (let i = 1; i < prices.length; i++) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1])
    }
    const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
    const dailyVol = Math.sqrt(variance)
    const annualizedVol = dailyVol * Math.sqrt(252) * 100

    return {
      high52w: Math.max(...highs),
      low52w: Math.min(...lows),
      avgVolume: volumes.length > 0 ? volumes.reduce((a, b) => a + b, 0) / volumes.length : null,
      volatility: annualizedVol
    }
  })()

  const isPositive = (quote?.changePercent || 0) >= 0

  return (
    <div className="page-container asset-detail-page">
      {/* Back Navigation */}
      <button className="back-button" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} />
        Back
      </button>

      {/* Asset Header */}
      <div className="asset-header">
        <div className="asset-title-section">
          <div className="asset-icon">
            {symbol.slice(0, 2).toUpperCase()}
          </div>
          <div className="asset-title-info">
            <h1 className="asset-symbol">{symbol.toUpperCase()}</h1>
            <span className="asset-name">{quote?.name || 'Loading...'}</span>
            <span className="asset-type-badge">{assetType === 'crypto' ? 'Cryptocurrency' : 'Stock'}</span>
          </div>
        </div>

        <div className="asset-price-section">
          <div className="asset-current-price">
            {quote?.price != null ? (
              assetType === 'crypto' && quote.price < 1
                ? `$${quote.price.toFixed(6)}`
                : formatCurrency(quote.price, { maximumFractionDigits: 2 })
            ) : (
              <span className="loading-placeholder">--</span>
            )}
          </div>
          <div className={`asset-price-change ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            <span>
              {quote?.changePercent != null
                ? `${isPositive ? '+' : ''}${quote.changePercent.toFixed(2)}%`
                : '--'
              }
            </span>
            <span className="change-period">24h</span>
          </div>
        </div>

        <div className="asset-actions">
          <button
            className={`btn ${isInWatchlist ? 'btn-secondary' : 'btn-primary'}`}
            onClick={toggleWatchlist}
          >
            {isInWatchlist ? <StarOff size={16} /> : <Star size={16} />}
            {isInWatchlist ? 'Remove' : 'Watchlist'}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/backtest?symbol=${symbol}&type=${assetType}`)}
          >
            <Play size={16} />
            Backtest
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/notifications?symbol=${symbol}`)}
          >
            <Bell size={16} />
            Alert
          </button>
          <button
            className="btn btn-secondary icon-only"
            onClick={fetchQuote}
            disabled={isRefreshing}
            title="Refresh quote"
          >
            <RefreshCcw size={16} className={isRefreshing ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="asset-content-grid">
        {/* Chart Section */}
        <Card className="asset-chart-card">
          <div className="chart-header">
            <h2 className="chart-title">Price Chart</h2>
            <div className="chart-period-selector">
              {['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y'].map(period => (
                <button
                  key={period}
                  className={`period-btn ${chartPeriod === period ? 'active' : ''}`}
                  onClick={() => setChartPeriod(period)}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div className="chart-container">
            {isLoading ? (
              <div className="chart-loading">
                <div className="loading-spinner" />
                <span>Loading chart data...</span>
              </div>
            ) : error ? (
              <div className="chart-error">
                <Activity size={32} />
                <span>{error}</span>
                <button className="btn btn-secondary btn-sm" onClick={fetchChartData}>
                  Retry
                </button>
              </div>
            ) : (
              <div ref={chartContainerRef} className="chart-wrapper" />
            )}
          </div>
        </Card>

        {/* Stats Sidebar */}
        <div className="asset-stats-sidebar">
          {/* Key Stats Card */}
          <Card className="stats-card">
            <Card.Header title="Key Statistics" icon={BarChart3} />
            <Card.Body>
              <div className="stats-list">
                <div className="stat-row">
                  <span className="stat-label">
                    <DollarSign size={14} />
                    Current Price
                  </span>
                  <span className="stat-value">
                    {quote?.price != null ? formatCurrency(quote.price) : '--'}
                  </span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">
                    <TrendingUp size={14} />
                    52W High
                  </span>
                  <span className="stat-value">
                    {stats.high52w != null ? formatCurrency(stats.high52w) : '--'}
                  </span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">
                    <TrendingDown size={14} />
                    52W Low
                  </span>
                  <span className="stat-value">
                    {stats.low52w != null ? formatCurrency(stats.low52w) : '--'}
                  </span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">
                    <Activity size={14} />
                    Volatility
                  </span>
                  <span className="stat-value">
                    {stats.volatility != null ? `${stats.volatility.toFixed(1)}%` : '--'}
                  </span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">
                    <Layers size={14} />
                    Avg Volume
                  </span>
                  <span className="stat-value">
                    {stats.avgVolume != null ? formatCompact(stats.avgVolume) : '--'}
                  </span>
                </div>
                {quote?.marketCap && (
                  <div className="stat-row">
                    <span className="stat-label">
                      <DollarSign size={14} />
                      Market Cap
                    </span>
                    <span className="stat-value">
                      {formatCompact(quote.marketCap)}
                    </span>
                  </div>
                )}
              </div>
            </Card.Body>
          </Card>

          {/* Quick Actions Card */}
          <Card className="quick-actions-card">
            <Card.Header title="Quick Actions" icon={Play} />
            <Card.Body>
              <div className="quick-actions-list">
                <button
                  className="quick-action-btn"
                  onClick={() => navigate(`/backtest?symbol=${symbol}&type=${assetType}`)}
                >
                  <Play size={18} />
                  <div className="quick-action-info">
                    <span className="quick-action-title">Run Backtest</span>
                    <span className="quick-action-desc">Test strategies on this asset</span>
                  </div>
                </button>
                <button
                  className="quick-action-btn"
                  onClick={() => navigate(`/paper-trading?symbol=${symbol}`)}
                >
                  <FileText size={18} />
                  <div className="quick-action-info">
                    <span className="quick-action-title">Paper Trade</span>
                    <span className="quick-action-desc">Practice trading without risk</span>
                  </div>
                </button>
                <button
                  className="quick-action-btn"
                  onClick={() => navigate(`/notifications?symbol=${symbol}`)}
                >
                  <Bell size={18} />
                  <div className="quick-action-info">
                    <span className="quick-action-title">Set Price Alert</span>
                    <span className="quick-action-desc">Get notified on price moves</span>
                  </div>
                </button>
              </div>
            </Card.Body>
          </Card>

          {/* External Links Card */}
          <Card className="external-links-card">
            <Card.Header title="Research" icon={ExternalLink} />
            <Card.Body>
              <div className="external-links-list">
                {assetType === 'stock' ? (
                  <>
                    <a
                      href={`https://finance.yahoo.com/quote/${symbol}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      Yahoo Finance
                      <ExternalLink size={14} />
                    </a>
                    <a
                      href={`https://www.tradingview.com/symbols/${symbol}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      TradingView
                      <ExternalLink size={14} />
                    </a>
                    <a
                      href={`https://seekingalpha.com/symbol/${symbol}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      Seeking Alpha
                      <ExternalLink size={14} />
                    </a>
                  </>
                ) : (
                  <>
                    <a
                      href={`https://www.coingecko.com/en/coins/${getCryptoId(symbol)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      CoinGecko
                      <ExternalLink size={14} />
                    </a>
                    <a
                      href={`https://coinmarketcap.com/currencies/${getCryptoId(symbol)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      CoinMarketCap
                      <ExternalLink size={14} />
                    </a>
                    <a
                      href={`https://www.tradingview.com/symbols/${symbol}USD`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link"
                    >
                      TradingView
                      <ExternalLink size={14} />
                    </a>
                  </>
                )}
              </div>
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default AssetDetail
