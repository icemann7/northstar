import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  List,
  Newspaper,
  FlaskConical,
  PlayCircle,
  Users,
  Bell,
  Star,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  TrendingUp,
  User,
  Sparkles
} from 'lucide-react'

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'for-you', label: 'For You', icon: Sparkles, path: '/for-you' },
  { id: 'watchlists', label: 'Watchlists', icon: List, path: '/watchlists' },
  { id: 'news', label: 'News', icon: Newspaper, path: '/news' },
  { id: 'backtest', label: 'Backtest', icon: FlaskConical, path: '/backtest' },
  { id: 'research', label: 'Research', icon: BookOpen, path: '/research' },
  { id: 'options', label: 'Options', icon: TrendingUp, path: '/options' },
  { id: 'paper-trading', label: 'Paper Trading', icon: PlayCircle, path: '/paper-trading' },
  { id: 'social', label: 'Social Strategies', icon: Users, path: '/social' },
  { id: 'notifications', label: 'Notifications', icon: Bell, path: '/notifications' },
  { id: 'profile', label: 'Profile', icon: User, path: '/profile' },
]

function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true'
  })

  // Persist collapsed state
  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', collapsed ? 'true' : 'false')
    // Update CSS variable for layout
    document.documentElement.style.setProperty(
      '--sidebar-width',
      collapsed ? '64px' : '240px'
    )
  }, [collapsed])

  const handleNavClick = (item) => {
    navigate(item.path)
  }

  const toggleCollapse = () => {
    setCollapsed(prev => !prev)
  }

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <Star size={18} color="#fff" />
          </div>
          {!collapsed && (
            <div>
              <div className="sidebar-logo-text">.northstar</div>
              <div className="sidebar-logo-subtitle">Trading Platform</div>
            </div>
          )}
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path

          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(item)}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="nav-item-icon" size={20} aria-hidden="true" />
              {!collapsed && (
                <span className="nav-item-label">{item.label}</span>
              )}
              {item.badge && !collapsed && (
                <span className="nav-item-badge">{item.badge}</span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          className="sidebar-collapse-btn"
          onClick={toggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronLeft size={16} aria-hidden="true" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
