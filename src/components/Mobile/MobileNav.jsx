import { useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  List,
  FlaskConical,
  Bell,
  Menu,
  X
} from 'lucide-react'
import { useState } from 'react'

/**
 * Primary navigation items for bottom nav bar
 */
const primaryNavItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'watchlists', label: 'Watchlists', icon: List, path: '/watchlists' },
  { id: 'backtest', label: 'Backtest', icon: FlaskConical, path: '/backtest' },
  { id: 'notifications', label: 'Alerts', icon: Bell, path: '/notifications' },
]

/**
 * MobileNav - Bottom navigation bar for mobile devices
 * Shows 4 primary nav items + expandable menu for more options
 */
export default function MobileNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const [showMenu, setShowMenu] = useState(false)

  const handleNavClick = (path) => {
    navigate(path)
    setShowMenu(false)
  }

  // Check if current path matches any primary nav item
  const isActiveRoute = (path) => {
    if (path === '/dashboard' && location.pathname === '/') return true
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      <div className="mobile-nav-container">
        {primaryNavItems.map((item) => {
          const Icon = item.icon
          const isActive = isActiveRoute(item.path)

          return (
            <button
              key={item.id}
              className={`mobile-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(item.path)}
              aria-label={item.label}
            >
              <Icon className="mobile-nav-icon" size={22} />
              <span className="mobile-nav-label">{item.label}</span>
            </button>
          )
        })}

        <button
          className={`mobile-nav-item ${showMenu ? 'active' : ''}`}
          onClick={() => setShowMenu(!showMenu)}
          aria-label="More options"
        >
          {showMenu ? (
            <X className="mobile-nav-icon" size={22} />
          ) : (
            <Menu className="mobile-nav-icon" size={22} />
          )}
          <span className="mobile-nav-label">More</span>
        </button>
      </div>

      {/* Expanded Menu Overlay */}
      {showMenu && (
        <MobileMenuOverlay
          currentPath={location.pathname}
          onNavigate={handleNavClick}
          onClose={() => setShowMenu(false)}
        />
      )}
    </nav>
  )
}

/**
 * Extended navigation items for the menu overlay
 */
import {
  Newspaper,
  PlayCircle,
  Users,
  BookOpen,
  TrendingUp,
  Star,
  Settings,
  HelpCircle,
  LogOut
} from 'lucide-react'

const extendedNavItems = [
  { id: 'news', label: 'News', icon: Newspaper, path: '/news' },
  { id: 'research', label: 'Research', icon: BookOpen, path: '/research' },
  { id: 'options', label: 'Options', icon: TrendingUp, path: '/options' },
  { id: 'paper-trading', label: 'Paper Trading', icon: PlayCircle, path: '/paper-trading' },
  { id: 'social', label: 'Social Strategies', icon: Users, path: '/social' },
]

const utilityItems = [
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
  { id: 'help', label: 'Help & Support', icon: HelpCircle, path: '/help' },
]

/**
 * MobileMenuOverlay - Full-screen menu for additional navigation
 */
function MobileMenuOverlay({ currentPath, onNavigate, onClose }) {
  const isActiveRoute = (path) => currentPath === path || currentPath.startsWith(path + '/')

  return (
    <>
      <div className="mobile-menu-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="mobile-menu-overlay" role="dialog" aria-label="Navigation menu">
        <div className="mobile-menu-header">
          <div className="mobile-menu-logo">
            <div className="mobile-menu-logo-icon">
              <Star size={18} color="#fff" />
            </div>
            <div className="mobile-menu-logo-text">.northstar</div>
          </div>
        </div>

        <div className="mobile-menu-section">
          <div className="mobile-menu-section-title">Navigation</div>
          <div className="mobile-menu-items">
            {extendedNavItems.map((item) => {
              const Icon = item.icon
              const isActive = isActiveRoute(item.path)

              return (
                <button
                  key={item.id}
                  className={`mobile-menu-item ${isActive ? 'active' : ''}`}
                  onClick={() => onNavigate(item.path)}
                >
                  <Icon className="mobile-menu-item-icon" size={20} />
                  <span className="mobile-menu-item-label">{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mobile-menu-section">
          <div className="mobile-menu-section-title">Settings</div>
          <div className="mobile-menu-items">
            {utilityItems.map((item) => {
              const Icon = item.icon

              return (
                <button
                  key={item.id}
                  className={`mobile-menu-item`}
                  onClick={() => onNavigate(item.path)}
                >
                  <Icon className="mobile-menu-item-icon" size={20} />
                  <span className="mobile-menu-item-label">{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mobile-menu-footer">
          <button className="mobile-menu-signout">
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </>
  )
}

export { MobileMenuOverlay }
