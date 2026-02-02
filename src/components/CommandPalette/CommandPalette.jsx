import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  BarChart3,
  Bitcoin,
  Home,
  Newspaper,
  Play,
  FileText,
  Users,
  Bell,
  ArrowRight,
  X,
} from 'lucide-react'
import { searchStocks, searchCrypto } from '../../services/marketLookup'
import { formatCurrency } from '../../utils/formatters'

// Navigation items for quick actions
const navigationItems = [
  { id: 'dashboard', name: 'Dashboard', icon: Home, path: '/dashboard', category: 'Navigation' },
  {
    id: 'watchlists',
    name: 'Watchlists',
    icon: BarChart3,
    path: '/watchlists',
    category: 'Navigation',
  },
  { id: 'news', name: 'News', icon: Newspaper, path: '/news', category: 'Navigation' },
  { id: 'backtest', name: 'Backtest', icon: Play, path: '/backtest', category: 'Navigation' },
  {
    id: 'paper-trading',
    name: 'Paper Trading',
    icon: FileText,
    path: '/paper-trading',
    category: 'Navigation',
  },
  { id: 'social', name: 'Social Strategies', icon: Users, path: '/social', category: 'Navigation' },
  { id: 'alerts', name: 'Alerts', icon: Bell, path: '/notifications', category: 'Navigation' },
]

// Quick action commands
const quickActions = [
  {
    id: 'new-backtest',
    name: 'Start New Backtest',
    icon: Play,
    path: '/backtest',
    category: 'Actions',
  },
  {
    id: 'create-alert',
    name: 'Create Price Alert',
    icon: Bell,
    path: '/notifications',
    category: 'Actions',
  },
  {
    id: 'paper-trade',
    name: 'Start Paper Trading',
    icon: FileText,
    path: '/paper-trading',
    category: 'Actions',
  },
]

function CommandPalette({ isOpen, onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [stockResults, setStockResults] = useState([])
  const [cryptoResults, setCryptoResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  // Focus input when palette opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
      setQuery('')
      setSelectedIndex(0)
      setStockResults([])
      setCryptoResults([])
    }
  }, [isOpen])

  // Search for stocks and crypto when query changes
  useEffect(() => {
    if (!query || query.length < 2) {
      setStockResults([])
      setCryptoResults([])
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const [stocks, crypto] = await Promise.all([
          searchStocks(query, { signal: controller.signal }),
          searchCrypto(query, { signal: controller.signal }),
        ])
        if (!controller.signal.aborted) {
          setStockResults(stocks.slice(0, 5))
          setCryptoResults(crypto.slice(0, 5))
        }
      } catch {
        // Ignore abort errors
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false)
        }
      }
    }, 200)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [query])

  // Build combined results list
  const allResults = (() => {
    const results = []

    // Add matching navigation items
    const matchingNav = navigationItems.filter(item =>
      item.name.toLowerCase().includes(query.toLowerCase())
    )
    if (matchingNav.length > 0 && query) {
      results.push(...matchingNav.map(item => ({ ...item, type: 'nav' })))
    }

    // Add matching quick actions
    const matchingActions = quickActions.filter(item =>
      item.name.toLowerCase().includes(query.toLowerCase())
    )
    if (matchingActions.length > 0 && query) {
      results.push(...matchingActions.map(item => ({ ...item, type: 'action' })))
    }

    // Add stock results
    if (stockResults.length > 0) {
      results.push(
        ...stockResults.map(item => ({
          id: `stock-${item.symbol}`,
          name: item.symbol,
          description: item.name,
          price: item.price,
          changePercent: item.changePercent,
          icon: BarChart3,
          type: 'stock',
          category: 'Stocks',
        }))
      )
    }

    // Add crypto results
    if (cryptoResults.length > 0) {
      results.push(
        ...cryptoResults.map(item => ({
          id: `crypto-${item.symbol}`,
          name: item.symbol,
          description: item.name,
          price: item.price,
          changePercent: item.changePercent,
          icon: Bitcoin,
          type: 'crypto',
          category: 'Crypto',
        }))
      )
    }

    // If no query, show default navigation
    if (!query) {
      return [
        ...navigationItems.map(item => ({ ...item, type: 'nav' })),
        ...quickActions.map(item => ({ ...item, type: 'action' })),
      ]
    }

    return results
  })()

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    e => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex(prev => Math.min(prev + 1, allResults.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex(prev => Math.max(prev - 1, 0))
      } else if (e.key === 'Enter' && allResults[selectedIndex]) {
        e.preventDefault()
        handleSelect(allResults[selectedIndex])
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps -- handleSelect uses navigate which is stable from useNavigate
    },
    [allResults, selectedIndex, onClose]
  )

  // Handle selection
  const handleSelect = item => {
    if (item.type === 'stock') {
      navigate(`/asset/${item.name}?type=stock`)
    } else if (item.type === 'crypto') {
      navigate(`/asset/${item.name}?type=crypto`)
    } else if (item.path) {
      navigate(item.path)
    }
    onClose()
  }

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.querySelector(`[data-index="${selectedIndex}"]`)
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [selectedIndex])

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!isOpen) return null

  // Group results by category
  const groupedResults = allResults.reduce((groups, item) => {
    const category = item.category || 'Results'
    if (!groups[category]) {
      groups[category] = []
    }
    groups[category].push(item)
    return groups
  }, {})

  let flatIndex = 0

  return (
    <div className="command-palette-overlay" onClick={onClose} role="presentation">
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="command-palette"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        {/* Search Input */}
        <div className="command-palette-header">
          <Search size={20} className="command-palette-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="command-palette-input"
            placeholder="Search stocks, crypto, or type a command..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {isSearching && <div className="command-palette-spinner" />}
          <button
            className="command-palette-close"
            onClick={onClose}
            aria-label="Close command palette"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Results List */}
        <div className="command-palette-results" ref={listRef}>
          {Object.entries(groupedResults).map(([category, items]) => (
            <div key={category} className="command-palette-group">
              <div className="command-palette-group-title">{category}</div>
              {items.map(item => {
                const Icon = item.icon
                const currentIndex = flatIndex++
                const isSelected = currentIndex === selectedIndex
                const isAsset = item.type === 'stock' || item.type === 'crypto'

                return (
                  <div
                    key={item.id}
                    data-index={currentIndex}
                    className={`command-palette-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(item)}
                    onKeyDown={e => e.key === 'Enter' && handleSelect(item)}
                    onMouseEnter={() => setSelectedIndex(currentIndex)}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                  >
                    <div className="command-palette-item-icon">
                      <Icon size={18} />
                    </div>
                    <div className="command-palette-item-content">
                      <span className="command-palette-item-name">{item.name}</span>
                      {item.description && (
                        <span className="command-palette-item-description">{item.description}</span>
                      )}
                    </div>
                    {isAsset && item.price != null && (
                      <div className="command-palette-item-price">
                        <span className="price">
                          {formatCurrency(item.price, { maximumFractionDigits: 4 })}
                        </span>
                        {item.changePercent != null && (
                          <span
                            className={`change ${item.changePercent >= 0 ? 'positive' : 'negative'}`}
                          >
                            {item.changePercent >= 0 ? '+' : ''}
                            {item.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    )}
                    {isSelected && (
                      <div className="command-palette-item-hint">
                        <ArrowRight size={14} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}

          {allResults.length === 0 && query && !isSearching && (
            <div className="command-palette-empty">
              <Search size={32} />
              <span>No results found for &quot;{query}&quot;</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="command-palette-footer">
          <div className="command-palette-shortcut">
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            <span>Navigate</span>
          </div>
          <div className="command-palette-shortcut">
            <kbd>↵</kbd>
            <span>Select</span>
          </div>
          <div className="command-palette-shortcut">
            <kbd>esc</kbd>
            <span>Close</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CommandPalette
