import { useState, useMemo, useEffect, memo } from 'react'
import { ChevronUp, ChevronDown, Filter, Info } from 'lucide-react'
import { formatCurrency, formatSlippage } from '../../../utils/formatters'

/**
 * SortIndicator - Shows sort direction icon for table headers
 */
function SortIndicator({ columnKey, sortConfig }) {
  if (sortConfig.key !== columnKey) return null
  return sortConfig.direction === 'asc' ? (
    <ChevronUp size={12} className="sort-icon" />
  ) : (
    <ChevronDown size={12} className="sort-icon" />
  )
}

/**
 * TradesTab - Trade log display with sorting and filtering
 */
export const TradesTab = memo(function TradesTab({ results, slippagePercent }) {
  // Sorting state
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' })

  // Filter state
  const [filters, setFilters] = useState({
    symbol: 'all',
    outcome: 'all',
  })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  // Get unique symbols for filter dropdown
  const uniqueSymbols = useMemo(() => {
    return [...new Set(results.trades.map(t => t.symbol))].sort()
  }, [results.trades])

  // Format exit reason for display
  const formatExitReason = trade => {
    if (trade.exitReason) return trade.exitReason.replace(/_/g, ' ').toUpperCase()
    if (trade.type === 'SELL') return 'SIGNAL EXIT'
    if (trade.type === 'BUY') return '—'
    return 'STRATEGY SIGNAL'
  }

  // Sort and filter trades
  const processedTrades = useMemo(() => {
    // First filter
    const filtered = results.trades.filter(trade => {
      if (filters.symbol !== 'all' && trade.symbol !== filters.symbol) return false
      if (filters.outcome === 'win' && trade.pnl < 0) return false
      if (filters.outcome === 'loss' && trade.pnl >= 0) return false
      return true
    })

    // Then sort
    return [...filtered].sort((a, b) => {
      const modifier = sortConfig.direction === 'asc' ? 1 : -1

      switch (sortConfig.key) {
        case 'pnl':
          return (a.pnl - b.pnl) * modifier
        case 'price':
          return (a.price - b.price) * modifier
        case 'shares':
          return (a.shares - b.shares) * modifier
        case 'date':
          return (new Date(a.date) - new Date(b.date)) * modifier
        case 'symbol':
        case 'type':
        default:
          return (
            String(a[sortConfig.key] || '').localeCompare(String(b[sortConfig.key] || '')) *
            modifier
          )
      }
    })
  }, [results.trades, sortConfig, filters])

  // Handle sort column click
  const handleSort = key => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  // Pagination calculations
  const totalPages = Math.ceil(processedTrades.length / pageSize)
  const paginatedTrades = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return processedTrades.slice(startIndex, startIndex + pageSize)
  }, [processedTrades, currentPage, pageSize])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [filters, sortConfig])

  if (results.trades.length === 0) {
    return (
      <div className="trades-tab">
        <div className="no-trades-message">
          <Info size={24} />
          <h4>No Trades Generated</h4>
          <p>
            The strategy did not generate any trade signals during this period. This can happen when
            market conditions don&apos;t trigger the strategy&apos;s buy/sell rules.
          </p>
          <ul>
            <li>RSI Momentum: Only trades when RSI drops below 30 or rises above 70</li>
            <li>MA Crossover: Only trades when 50-day MA crosses the 200-day MA</li>
            <li>Try a longer date range or different symbols to see more signals</li>
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="trades-tab">
      {/* Filters */}
      <div className="trades-filters">
        <div className="filter-group">
          <Filter size={14} />
          <select
            value={filters.symbol}
            onChange={e => setFilters(prev => ({ ...prev, symbol: e.target.value }))}
            className="filter-select"
            aria-label="Filter by symbol"
          >
            <option value="all">All Symbols</option>
            {uniqueSymbols.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <select
            value={filters.outcome}
            onChange={e => setFilters(prev => ({ ...prev, outcome: e.target.value }))}
            className="filter-select"
            aria-label="Filter by trade outcome"
          >
            <option value="all">All Trades</option>
            <option value="win">Winners Only</option>
            <option value="loss">Losers Only</option>
          </select>
        </div>
        <span className="filter-count">
          Showing {processedTrades.length} of {results.trades.length} trades
        </span>
      </div>

      <div className="trades-table">
        <div className="trades-header">
          <span
            className="sortable-header"
            onClick={() => handleSort('symbol')}
            onKeyDown={e => e.key === 'Enter' && handleSort('symbol')}
            role="button"
            tabIndex={0}
          >
            Symbol <SortIndicator sortConfig={sortConfig} columnKey="symbol" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('type')}
            onKeyDown={e => e.key === 'Enter' && handleSort('type')}
            role="button"
            tabIndex={0}
          >
            Type <SortIndicator sortConfig={sortConfig} columnKey="type" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('date')}
            onKeyDown={e => e.key === 'Enter' && handleSort('date')}
            role="button"
            tabIndex={0}
          >
            Date <SortIndicator sortConfig={sortConfig} columnKey="date" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('price')}
            onKeyDown={e => e.key === 'Enter' && handleSort('price')}
            role="button"
            tabIndex={0}
          >
            Price <SortIndicator sortConfig={sortConfig} columnKey="price" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('shares')}
            onKeyDown={e => e.key === 'Enter' && handleSort('shares')}
            role="button"
            tabIndex={0}
          >
            Shares <SortIndicator sortConfig={sortConfig} columnKey="shares" />
          </span>
          <span
            className="sortable-header"
            onClick={() => handleSort('pnl')}
            onKeyDown={e => e.key === 'Enter' && handleSort('pnl')}
            role="button"
            tabIndex={0}
          >
            P&L <SortIndicator sortConfig={sortConfig} columnKey="pnl" />
          </span>
          <span title="Total commission (entry + exit)">Commission</span>
          <span>Exit Reason</span>
          {parseFloat(slippagePercent) > 0 && <span>Slippage</span>}
        </div>
        {paginatedTrades.map(trade => (
          <div key={trade.id} className="trades-row">
            <span className="trade-symbol">{trade.symbol}</span>
            <span className={`trade-type ${trade.type.toLowerCase()}`}>{trade.type}</span>
            <span className="trade-date">{trade.date}</span>
            <span className="trade-price">{formatCurrency(trade.price)}</span>
            <span className="trade-shares">{trade.shares}</span>
            <span className={`trade-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}>
              {trade.pnl >= 0 ? '+' : ''}
              {formatCurrency(trade.pnl)}
              <small>
                ({trade.pnlPercent >= 0 ? '+' : ''}
                {Number(trade.pnlPercent).toFixed(2)}%)
              </small>
            </span>
            <span
              className="trade-commission"
              title={
                trade.entryCommission > 0
                  ? `Entry: ${formatCurrency(trade.entryCommission)}, Exit: ${formatCurrency(trade.commission || 0)}`
                  : `Exit: ${formatCurrency(trade.commission || 0)}`
              }
            >
              -{formatCurrency((trade.entryCommission || 0) + (trade.commission || 0))}
            </span>
            <span className={`trade-exit-reason ${trade.exitReason || 'signal'}`}>
              {formatExitReason(trade)}
            </span>
            {parseFloat(slippagePercent) > 0 && (
              <span
                className="trade-slippage negative"
                title={`Slippage: ${(trade.slippagePct || 0).toFixed(3)}%`}
              >
                -{formatSlippage(Math.abs(trade.slippage || 0))}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {processedTrades.length > pageSize && (
        <div className="trades-pagination">
          <button
            className="btn btn-sm"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(p => p - 1)}
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="btn btn-sm"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(p => p + 1)}
          >
            Next
          </button>
          <select
            className="pagination-size"
            value={pageSize}
            aria-label="Trades per page"
            onChange={e => {
              setPageSize(Number(e.target.value))
              setCurrentPage(1)
            }}
          >
            <option value={10}>10 per page</option>
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
          </select>
        </div>
      )}
    </div>
  )
})
