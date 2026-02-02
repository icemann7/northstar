import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Zap, Bell, Command } from 'lucide-react'
import UserProfile from './UserProfile'
import CommandPalette from '../CommandPalette/CommandPalette'

function Header() {
  const location = useLocation()
  const navigate = useNavigate()
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)

  // Get current page name from path
  const getPageName = () => {
    const path = location.pathname.slice(1) // Remove leading slash
    if (!path) return 'Dashboard'
    // Handle asset detail pages
    if (path.startsWith('asset/')) {
      return 'Asset Detail'
    }
    return path.charAt(0).toUpperCase() + path.slice(1).replace(/-/g, ' ')
  }

  // Check if market is open (simplified - real implementation would check actual market hours)
  const isMarketOpen = () => {
    const now = new Date()
    const day = now.getDay()
    const hours = now.getHours()
    const minutes = now.getMinutes()
    const time = hours * 60 + minutes

    // Market hours: Mon-Fri, 9:30 AM - 4:00 PM EST
    const isWeekday = day >= 1 && day <= 5
    const isMarketHours = time >= 570 && time <= 960 // 9:30 = 570min, 16:00 = 960min

    return isWeekday && isMarketHours
  }

  // Handle keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      // ⌘K or Ctrl+K to open command palette
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsCommandPaletteOpen(true)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const marketOpen = isMarketOpen()

  return (
    <>
      <header className="header">
        <div className="header-left">
          <div className="header-breadcrumb">
            <span className="header-breadcrumb-item">northstar</span>
            <span className="header-breadcrumb-separator">/</span>
            <span className="header-breadcrumb-current">{getPageName()}</span>
          </div>
        </div>

        <div className="header-right">
          <div className="market-status">
            <div className={`market-status-indicator ${marketOpen ? '' : 'closed'}`} />
            <span className="market-status-text">
              {marketOpen ? 'Markets Open' : 'Markets Closed'}
            </span>
            <span className="market-status-hours">
              · EST 9:30 AM - 4:00 PM
            </span>
          </div>

          <button
            className="header-button"
            onClick={() => setIsCommandPaletteOpen(true)}
          >
            <Command size={14} />
            <span>Search</span>
            <kbd style={{
              marginLeft: '8px',
              padding: '2px 6px',
              background: 'var(--bg-primary)',
              borderRadius: '4px',
              fontSize: '11px'
            }}>⌘K</kbd>
          </button>

          <button
            className="header-button primary"
            onClick={() => navigate('/paper-trading')}
          >
            <Zap size={14} />
            <span>Quick Trade</span>
          </button>

          <button
            className="header-notification"
            aria-label="Notifications"
            title="View notifications"
          >
            <Bell size={20} />
            <div className="header-notification-badge" />
          </button>

          <UserProfile />
        </div>
      </header>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </>
  )
}

export default Header
