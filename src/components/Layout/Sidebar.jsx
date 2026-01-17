import { useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  List,
  Newspaper,
  FlaskConical,
  Users,
  Bell,
  Settings,
  Star
} from 'lucide-react'

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'watchlists', label: 'Watchlists', icon: List, path: '/watchlists' },
  { id: 'news', label: 'News', icon: Newspaper, path: '/news' },
  { id: 'backtest', label: 'Backtest', icon: FlaskConical, path: '/backtest' },
  { id: 'social', label: 'Social Strategies', icon: Users, path: '/social' },
  { id: 'notifications', label: 'Notifications', icon: Bell, path: '/notifications' },
]

function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()

  const handleNavClick = (item) => {
    navigate(item.path)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <Star size={18} color="#fff" />
          </div>
          <div>
            <div className="sidebar-logo-text">.northstar</div>
            <div className="sidebar-logo-subtitle">Trading Platform</div>
          </div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path

          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(item)}
            >
              <Icon className="nav-item-icon" size={20} />
              <span className="nav-item-label">{item.label}</span>
              {item.badge && (
                <span className="nav-item-badge">{item.badge}</span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer" style={{
        padding: 'var(--spacing-md) var(--spacing-lg)',
        borderTop: '1px solid var(--border-color)'
      }}>
        <button className="nav-item">
          <Settings className="nav-item-icon" size={20} />
          <span className="nav-item-label">Settings</span>
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
