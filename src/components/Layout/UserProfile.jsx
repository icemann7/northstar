import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  ChevronDown,
  CreditCard,
  LogOut,
  Settings,
  Sliders,
  User
} from 'lucide-react'

const userProfile = {
  name: 'Alex Morgan',
  role: 'Account Owner',
  email: 'alex@northstar.app',
  plan: 'Pro',
  initials: 'AM',
  risk: 'Balanced',
  sync: 'Just now'
}

const menuItems = [
  {
    id: 'profile',
    label: 'View Profile',
    hint: 'Performance & history',
    icon: User
  },
  {
    id: 'settings',
    label: 'Account Settings',
    hint: 'Security & access',
    icon: Settings
  },
  {
    id: 'preferences',
    label: 'Preferences',
    hint: 'Layout & defaults',
    icon: Sliders
  },
  {
    id: 'notifications',
    label: 'Notifications',
    hint: 'Alerts & digests',
    icon: Bell
  },
  {
    id: 'billing',
    label: 'Billing & Plan',
    hint: 'Usage & invoices',
    icon: CreditCard
  },
]

function UserProfile() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleKeydown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleKeydown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeydown)
    }
  }, [open])

  return (
    <div className="user-profile" ref={containerRef}>
      <button
        type="button"
        className={`user-profile-trigger ${open ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="user-profile-menu"
      >
        <span className="user-avatar">{userProfile.initials}</span>
        <span className="user-summary">
          <span className="user-name">{userProfile.name}</span>
          <span className="user-role">{userProfile.role}</span>
        </span>
        <ChevronDown size={16} className="user-chevron" />
      </button>

      {open && (
        <div className="user-menu" id="user-profile-menu" role="menu">
          <div className="user-menu-header">
            <div className="user-avatar large">{userProfile.initials}</div>
            <div className="user-menu-info">
              <div className="user-menu-name">{userProfile.name}</div>
              <div className="user-menu-email">{userProfile.email}</div>
            </div>
            <span className="user-plan-badge">{userProfile.plan}</span>
          </div>

          <div className="user-menu-meta">
            <div className="meta-item">
              <span className="meta-label">Risk</span>
              <span className="meta-value">{userProfile.risk}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Sync</span>
              <span className="meta-value">{userProfile.sync}</span>
            </div>
          </div>

          <div className="user-menu-divider" />

          <div className="user-menu-items">
            {menuItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  className="user-menu-item"
                  onClick={() => setOpen(false)}
                  role="menuitem"
                >
                  <span className="user-menu-icon">
                    <Icon size={16} />
                  </span>
                  <span className="user-menu-text">
                    <span className="menu-item-label">{item.label}</span>
                    <span className="menu-item-hint">{item.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="user-menu-divider" />

          <button
            type="button"
            className="user-menu-item danger"
            onClick={() => setOpen(false)}
            role="menuitem"
          >
            <span className="user-menu-icon">
              <LogOut size={16} />
            </span>
            <span className="user-menu-text">
              <span className="menu-item-label">Sign out</span>
              <span className="menu-item-hint">End this session</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

export default UserProfile
