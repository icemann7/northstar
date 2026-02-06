import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronDown,
  CreditCard,
  LogIn,
  LogOut,
  Settings,
  Sliders,
  User,
  Cloud,
  CloudOff,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useUser } from '../../hooks/useUser'
import AuthModal from '../Auth/AuthModal'
import NorthstarLogo from '../common/NorthstarLogo'

const menuItems = [
  {
    id: 'profile',
    label: 'View Profile',
    hint: 'Performance & history',
    icon: User,
    path: '/profile',
  },
  {
    id: 'settings',
    label: 'Account Settings',
    hint: 'Security & access',
    icon: Settings,
    path: '/settings',
  },
  {
    id: 'preferences',
    label: 'Preferences',
    hint: 'Layout & defaults',
    icon: Sliders,
    path: '/preferences',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    hint: 'Alerts & digests',
    icon: Bell,
    path: '/notifications',
  },
  {
    id: 'billing',
    label: 'Billing & Plan',
    hint: 'Usage & invoices',
    icon: CreditCard,
    path: '/billing',
  },
]

function UserProfile() {
  const [open, setOpen] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const containerRef = useRef(null)
  const navigate = useNavigate()

  const { isAuthenticated, isOnline, logout, isConfigured } = useAuth()
  const { displayName, avatarUrl, bio, plan, riskProfile, loading } = useUser()

  useEffect(() => {
    if (!open) return

    const handleClickOutside = event => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleKeydown = event => {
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
          <button type="button" className="user-profile-trigger signin" onClick={handleSignIn}>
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
          onClick={() => setOpen(prev => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls="user-profile-menu"
        >
          <span className="user-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="user-avatar-img" />
            ) : (
              <NorthstarLogo size={18} variant="white" />
            )}
          </span>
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
              <div className="user-avatar large">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="user-avatar-img" />
                ) : (
                  <NorthstarLogo size={24} variant="white" />
                )}
              </div>
              <div className="user-menu-info">
                <div className="user-menu-name">{displayName}</div>
                <div className="user-menu-bio">{bio || 'No bio yet'}</div>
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
              {menuItems.map(item => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="user-menu-item"
                    onClick={() => {
                      navigate(item.path)
                      setOpen(false)
                    }}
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
