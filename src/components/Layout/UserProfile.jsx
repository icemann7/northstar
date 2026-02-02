import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  ChevronDown,
  CreditCard,
  LogIn,
  LogOut,
  Settings,
  Sliders,
  User,
  Wifi,
  WifiOff,
  Cloud,
  CloudOff,
  Eye
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useUser } from '../../hooks/useUser'
import AuthModal from '../Auth/AuthModal'

/**
 * Apply colorblind mode to the document
 */
function applyColorblindMode(enabled) {
  if (enabled) {
    document.documentElement.classList.add('colorblind-mode')
  } else {
    document.documentElement.classList.remove('colorblind-mode')
  }
  localStorage.setItem('colorblind-mode', enabled ? 'true' : 'false')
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
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [colorblindMode, setColorblindMode] = useState(() => {
    return localStorage.getItem('colorblind-mode') === 'true'
  })
  const containerRef = useRef(null)

  const { isAuthenticated, isOnline, logout, isConfigured } = useAuth()
  const { displayName, initials, email, plan, riskProfile, loading } = useUser()

  // Apply colorblind mode on mount and changes
  useEffect(() => {
    applyColorblindMode(colorblindMode)
  }, [colorblindMode])

  const toggleColorblindMode = () => {
    setColorblindMode(prev => !prev)
  }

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

  const handleSignOut = async () => {
    setOpen(false)
    try {
      await logout()
    } catch (err) {
      console.error('Sign out failed:', err)
    }
  }

  const handleSignIn = () => {
    setOpen(false)
    setShowAuthModal(true)
  }

  // Not authenticated - show sign in button
  if (!isAuthenticated) {
    return (
      <>
        <div className="user-profile" ref={containerRef}>
          <button
            type="button"
            className="user-profile-trigger signin"
            onClick={handleSignIn}
          >
            <span className="user-avatar guest">
              <User size={16} />
            </span>
            <span className="user-summary">
              <span className="user-name">Sign In</span>
              <span className="user-role">
                {isConfigured ? 'Access your account' : 'Offline mode'}
              </span>
            </span>
            <LogIn size={16} className="user-chevron" />
          </button>
        </div>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          initialView="login"
        />
      </>
    )
  }

  // Authenticated - show profile dropdown
  const syncStatus = !isOnline ? 'Offline' : loading ? 'Syncing...' : 'Synced'
  const SyncIcon = !isOnline ? CloudOff : Cloud

  return (
    <>
      <div className="user-profile" ref={containerRef}>
        <button
          type="button"
          className={`user-profile-trigger ${open ? 'active' : ''}`}
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls="user-profile-menu"
        >
          <span className="user-avatar">{initials}</span>
          <span className="user-summary">
            <span className="user-name">{displayName}</span>
            <span className="user-role">
              {plan === 'pro' ? 'Pro' : plan === 'enterprise' ? 'Enterprise' : 'Free'} Account
            </span>
          </span>
          <ChevronDown size={16} className="user-chevron" />
        </button>

        {open && (
          <div className="user-menu" id="user-profile-menu" role="menu">
            <div className="user-menu-header">
              <div className="user-avatar large">{initials}</div>
              <div className="user-menu-info">
                <div className="user-menu-name">{displayName}</div>
                <div className="user-menu-email">{email}</div>
              </div>
              <span className="user-plan-badge">
                {plan === 'pro' ? 'Pro' : plan === 'enterprise' ? 'Enterprise' : 'Free'}
              </span>
            </div>

            <div className="user-menu-meta">
              <div className="meta-item">
                <span className="meta-label">Risk</span>
                <span className="meta-value" style={{ textTransform: 'capitalize' }}>
                  {riskProfile}
                </span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Status</span>
                <span className={`meta-value ${!isOnline ? 'offline' : ''}`}>
                  <SyncIcon size={12} style={{ marginRight: 4 }} />
                  {syncStatus}
                </span>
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

              {/* Colorblind Mode Toggle */}
              <button
                type="button"
                className={`user-menu-item toggle ${colorblindMode ? 'active' : ''}`}
                onClick={toggleColorblindMode}
                role="menuitem"
              >
                <span className="user-menu-icon">
                  <Eye size={16} />
                </span>
                <span className="user-menu-text">
                  <span className="menu-item-label">Colorblind Mode</span>
                  <span className="menu-item-hint">
                    {colorblindMode ? 'Enabled - Blue/Orange' : 'Standard colors'}
                  </span>
                </span>
                <span className={`toggle-indicator ${colorblindMode ? 'on' : ''}`} />
              </button>
            </div>

            <div className="user-menu-divider" />

            <button
              type="button"
              className="user-menu-item danger"
              onClick={handleSignOut}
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

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        initialView="login"
      />
    </>
  )
}

export default UserProfile
