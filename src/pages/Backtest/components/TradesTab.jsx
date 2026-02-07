import { useState, useMemo, useEffect, useCallback, useRef, memo } from 'react'
import { ChevronUp, ChevronDown, Filter, Info, Columns, X } from 'lucide-react'
import { formatCurrency, formatSlippage } from '../../../utils/formatters'

/**
 * All available columns with their configs
 */
const ALL_COLUMNS = [
  { key: 'symbol', label: 'Symbol', sortable: true, width: '10%', defaultVisible: true },
  { key: 'type', label: 'Type', sortable: true, width: '8%', defaultVisible: true },
  { key: 'date', label: 'Date', sortable: true, width: '13%', defaultVisible: true },
  { key: 'price', label: 'Price', sortable: true, width: '10%', defaultVisible: true },
  { key: 'shares', label: 'Shares', sortable: true, width: '8%', defaultVisible: true },
  { key: 'pnl', label: 'P&L', sortable: true, width: '16%', defaultVisible: true },
  { key: 'commission', label: 'Commission', sortable: false, width: '10%', defaultVisible: true },
  { key: 'exitReason', label: 'Exit Reason', sortable: false, width: '13%', defaultVisible: true },
  {
    key: 'slippage',
    label: 'Slippage',
    sortable: false,
    width: '10%',
    defaultVisible: true,
    requiresSlippage: true,
  },
]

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
 * TradeRow - Individual trade row component
 */
const TradeRow = memo(function TradeRow({
  trade,
  visibleColumns,
  slippagePercent,
  formatExitReason,
  style,
  gridColumns,
}) {
  if (!trade) return null
  const rowStyle = style
    ? { ...style, gridTemplateColumns: gridColumns }
    : { gridTemplateColumns: gridColumns }
  return (
    <div className="trades-row" style={rowStyle}>
      {visibleColumns.map(col => {
        switch (col.key) {
          case 'symbol':
            return (
              <span key={col.key} className="trade-symbol">
                {trade.symbol || '—'}
              </span>
            )
          case 'type':
            return (
              <span key={col.key} className={`trade-type ${(trade.type || '').toLowerCase()}`}>
                {trade.type || '—'}
              </span>
            )
          case 'date':
            return (
              <span key={col.key} className="trade-date">
                {trade.date}
              </span>
            )
          case 'price':
            return (
              <span key={col.key} className="trade-price">
                {formatCurrency(trade.price)}
              </span>
            )
          case 'shares':
            return (
              <span key={col.key} className="trade-shares">
                {trade.shares}
              </span>
            )
          case 'pnl':
            return (
              <span
                key={col.key}
                className={`trade-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}
              >
                {trade.pnl >= 0 ? '+' : ''}
                {formatCurrency(trade.pnl)}
                <small>
                  ({trade.pnlPercent >= 0 ? '+' : ''}
                  {Number(trade.pnlPercent).toFixed(2)}%)
                </small>
              </span>
            )
          case 'commission':
            return (
              <span
                key={col.key}
                className="trade-commission"
                title={
                  trade.entryCommission > 0
                    ? `Entry: ${formatCurrency(trade.entryCommission)}, Exit: ${formatCurrency(trade.commission || 0)}`
                    : `Exit: ${formatCurrency(trade.commission || 0)}`
                }
              >
                -{formatCurrency((trade.entryCommission || 0) + (trade.commission || 0))}
              </span>
            )
          case 'exitReason':
            return (
              <span key={col.key} className={`trade-exit-reason ${trade.exitReason || 'signal'}`}>
                {formatExitReason(trade)}
              </span>
            )
          case 'slippage':
            if (parseFloat(slippagePercent) <= 0) return null
            return (
              <span
                key={col.key}
                className="trade-slippage negative"
                title={`Slippage: ${(trade.slippagePct || 0).toFixed(3)}%`}
              >
                -{formatSlippage(Math.abs(trade.slippage || 0))}
              </span>
            )
          default:
            return null
        }
      })}
    </div>
  )
})

/**
 * TradesTab - Trade log display with sorting, filtering, pagination, and column customization
 */
export const TradesTab = memo(function TradesTab({ results, rawResults, slippagePercent }) {
  // Sorting state
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' })

  // Filter state
  const [filters, setFilters] = useState({
    symbol: 'all',
    outcome: 'all',
    pnlMin: '',
    pnlMax: '',
    dateFrom: '',
    dateTo: '',
  })
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)

  // Column visibility
  const [columnVisibility, setColumnVisibility] = useState(() => {
    const vis = {}
    ALL_COLUMNS.forEach(col => {
      vis[col.key] = col.defaultVisible
    })
    return vis
  })
  const [showColumnMenu, setShowColumnMenu] = useState(false)
  const columnMenuRef = useRef(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)

  const tableContainerRef = useRef(null)

  const hasSlippage = parseFloat(slippagePercent) > 0

  // Close column menu on click outside
  useEffect(() => {
    if (!showColumnMenu) return
    const handleClickOutside = e => {
      if (columnMenuRef.current && !columnMenuRef.current.contains(e.target)) {
        setShowColumnMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showColumnMenu])

  // Visible columns based on user selection
  const visibleColumns = useMemo(() => {
    return ALL_COLUMNS.filter(col => {
      if (col.requiresSlippage && !hasSlippage) return false
      return columnVisibility[col.key]
    })
  }, [columnVisibility, hasSlippage])

  // Grid template columns string based on visible columns
  const gridColumns = useMemo(() => {
    return visibleColumns.map(c => c.width).join(' ')
  }, [visibleColumns])

  // Use same data source as CSV export (rawResults.allTrades) for consistency
  // Maps raw trade fields defensively to prevent crashes on missing properties
  const allTrades = useMemo(() => {
    try {
      const source = rawResults?.allTrades || rawResults?.trades || results?.trades || []
      if (!Array.isArray(source)) return []
      return source
        .filter(t => t != null && typeof t === 'object')
        .map((trade, index) => ({
          id: trade.id || index + 1,
          symbol: trade.symbol || 'N/A',
          type: trade.type || 'UNKNOWN',
          date: trade.executionDate || trade.date || '',
          price: trade.executionPrice || trade.price || 0,
          shares: trade.shares || 0,
          pnl: trade.pnl || 0,
          pnlPercent: trade.pnlPercent || 0,
          slippage: trade.slippage || 0,
          slippagePct: trade.slippagePct || 0,
          exitReason: trade.exitReason || null,
          commission: trade.commission || 0,
          entryCommission: trade.entryCommission || 0,
        }))
    } catch (err) {
      console.error('[TradesTab] Error processing trades:', err)
      return []
    }
  }, [rawResults?.allTrades, rawResults?.trades, results?.trades])

  // Get unique symbols for filter dropdown
  const uniqueSymbols = useMemo(() => {
    if (!allTrades || allTrades.length === 0) return []
    return [...new Set(allTrades.filter(t => t?.symbol).map(t => t.symbol))].sort()
  }, [allTrades])

  // Format exit reason for display
  const formatExitReason = useCallback(trade => {
    if (trade.exitReason) return trade.exitReason.replace(/_/g, ' ').toUpperCase()
    if (trade.type === 'SELL') return 'SIGNAL EXIT'
    if (trade.type === 'BUY') return '—'
    return 'STRATEGY SIGNAL'
  }, [])

  // Sort and filter trades
  const processedTrades = useMemo(() => {
    if (!allTrades || allTrades.length === 0) return []
    // First filter
    const filtered = allTrades.filter(trade => {
      if (filters.symbol !== 'all' && trade.symbol !== filters.symbol) return false
      if (filters.outcome === 'win' && trade.pnl < 0) return false
      if (filters.outcome === 'loss' && trade.pnl >= 0) return false
      // P&L range filter
      if (filters.pnlMin !== '' && trade.pnl < parseFloat(filters.pnlMin)) return false
      if (filters.pnlMax !== '' && trade.pnl > parseFloat(filters.pnlMax)) return false
      // Date range filter
      if (filters.dateFrom && trade.date < filters.dateFrom) return false
      if (filters.dateTo && trade.date > filters.dateTo) return false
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
  }, [allTrades, sortConfig, filters])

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

  // Clear advanced filters
  const clearAdvancedFilters = () => {
    setFilters(prev => ({ ...prev, pnlMin: '', pnlMax: '', dateFrom: '', dateTo: '' }))
  }

  const hasAdvancedFilters =
    filters.pnlMin !== '' ||
    filters.pnlMax !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== ''

  if (!allTrades || allTrades.length === 0) {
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

        <button
          className={`filter-advanced-toggle ${showAdvancedFilters ? 'active' : ''} ${hasAdvancedFilters ? 'has-filters' : ''}`}
          onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
        >
          <Columns size={14} />
          Advanced
          {hasAdvancedFilters && <span className="filter-dot" />}
        </button>

        {/* Column visibility toggle */}
        <div className="column-menu-container" ref={columnMenuRef}>
          <button
            className={`filter-advanced-toggle ${showColumnMenu ? 'active' : ''}`}
            onClick={() => setShowColumnMenu(!showColumnMenu)}
            aria-label="Toggle column visibility"
          >
            <Columns size={14} />
            Columns
          </button>
          {showColumnMenu && (
            <div className="column-menu-dropdown">
              {ALL_COLUMNS.filter(col => !(col.requiresSlippage && !hasSlippage)).map(col => (
                <label key={col.key} className="column-menu-item">
                  <input
                    type="checkbox"
                    checked={columnVisibility[col.key]}
                    onChange={() =>
                      setColumnVisibility(prev => ({ ...prev, [col.key]: !prev[col.key] }))
                    }
                  />
                  {col.label}
                </label>
              ))}
            </div>
          )}
        </div>

        <span className="filter-count">
          Showing {processedTrades.length} of {allTrades?.length || 0} trades
        </span>
      </div>

      {/* Advanced Filter Panel */}
      {showAdvancedFilters && (
        <div className="advanced-filters-panel">
          <div className="advanced-filter-group">
            <label className="advanced-filter-label">Date Range</label>
            <div className="advanced-filter-inputs">
              <input
                type="date"
                value={filters.dateFrom}
                onChange={e => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                className="filter-input"
                aria-label="Date from"
              />
              <span className="filter-separator">to</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={e => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                className="filter-input"
                aria-label="Date to"
              />
            </div>
          </div>
          <div className="advanced-filter-group">
            <label className="advanced-filter-label">P&L Range ($)</label>
            <div className="advanced-filter-inputs">
              <input
                type="number"
                value={filters.pnlMin}
                onChange={e => setFilters(prev => ({ ...prev, pnlMin: e.target.value }))}
                placeholder="Min"
                className="filter-input"
                aria-label="Minimum P&L"
              />
              <span className="filter-separator">to</span>
              <input
                type="number"
                value={filters.pnlMax}
                onChange={e => setFilters(prev => ({ ...prev, pnlMax: e.target.value }))}
                placeholder="Max"
                className="filter-input"
                aria-label="Maximum P&L"
              />
            </div>
          </div>
          {hasAdvancedFilters && (
            <button className="clear-filters-btn" onClick={clearAdvancedFilters}>
              <X size={12} /> Clear
            </button>
          )}
        </div>
      )}

      <div className="trades-table" ref={tableContainerRef}>
        <div className="trades-header" style={{ gridTemplateColumns: gridColumns }}>
          {visibleColumns.map(col =>
            col.sortable ? (
              <span
                key={col.key}
                className="sortable-header"
                onClick={() => handleSort(col.key)}
                onKeyDown={e => e.key === 'Enter' && handleSort(col.key)}
                role="button"
                tabIndex={0}
              >
                {col.label} <SortIndicator sortConfig={sortConfig} columnKey={col.key} />
              </span>
            ) : (
              <span
                key={col.key}
                title={col.key === 'commission' ? 'Total commission (entry + exit)' : undefined}
              >
                {col.label}
              </span>
            )
          )}
        </div>

        {paginatedTrades.map(trade => (
          <TradeRow
            key={trade.id}
            trade={trade}
            visibleColumns={visibleColumns}
            slippagePercent={slippagePercent}
            formatExitReason={formatExitReason}
            gridColumns={gridColumns}
          />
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
