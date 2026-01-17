import { useLocation } from 'react-router-dom'
import { Search, Zap, Bell, Command } from 'lucide-react'
import UserProfile from './UserProfile'

function Header() {
  const location = useLocation()

  // Get current page name from path
  const getPageName = () => {
    const path = location.pathname.slice(1) // Remove leading slash
    if (!path) return 'Dashboard'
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

  const marketOpen = isMarketOpen()

  return (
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

        <button className="header-button">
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

        <button className="header-button primary">
          <Zap size={14} />
          <span>Quick Trade</span>
        </button>

        <button className="header-notification">
          <Bell size={20} />
          <div className="header-notification-badge" />
        </button>

        <UserProfile />
      </div>
    </header>
  )
}

export default Header
