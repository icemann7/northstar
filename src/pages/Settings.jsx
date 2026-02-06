/**
 * Account Settings Page
 *
 * Profile editing, security options, and privacy settings.
 * Data syncs to Supabase when authenticated.
 */

import { useState, useEffect } from 'react'
import {
  User,
  Shield,
  Lock,
  Mail,
  Save,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
} from 'lucide-react'
import Card from '../components/common/Card'
import ToggleSwitch from '../components/common/ToggleSwitch'
import { useAuth } from '../contexts/AuthContext'
import { useUser } from '../hooks/useUser'
import { updateProfile } from '../services/supabase/profiles'

const tabs = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'privacy', label: 'Privacy', icon: Lock },
]

function Settings() {
  const { user, isAuthenticated, sendPasswordReset } = useAuth()
  const { displayName: _displayName, email, riskProfile, refresh } = useUser()
  const [activeTab, setActiveTab] = useState('account')

  // Form state
  const [formData, setFormData] = useState({
    displayName: '',
    bio: '',
    avatarUrl: '',
  })
  const [profilePublic, setProfilePublic] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setFormData({
        displayName: user.user_metadata?.display_name || '',
        bio: user.user_metadata?.bio || '',
        avatarUrl: user.user_metadata?.avatar_url || '',
      })
      setProfilePublic(user.user_metadata?.profile_public !== false)
    }
  }, [user])

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError('')
    setSuccess('')
  }

  const handleSaveProfile = async () => {
    if (!isAuthenticated || !user) {
      setError('You must be logged in to update your profile')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      await updateProfile(user.id, {
        display_name: formData.displayName.trim(),
        bio: formData.bio.trim(),
        avatar_url: formData.avatarUrl.trim(),
      })
      await refresh()
      setSuccess('Profile updated successfully')
    } catch (err) {
      setError(err.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordReset = async () => {
    if (!email) {
      setError('No email address found')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      await sendPasswordReset(email)
      setSuccess('Password reset email sent! Check your inbox.')
    } catch (err) {
      setError(err.message || 'Failed to send password reset email')
    } finally {
      setLoading(false)
    }
  }

  const handleSavePrivacy = async () => {
    if (!isAuthenticated || !user) {
      setError('You must be logged in to update privacy settings')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      await updateProfile(user.id, {
        profile_public: profilePublic,
      })
      await refresh()
      setSuccess('Privacy settings updated')
    } catch (err) {
      setError(err.message || 'Failed to update privacy settings')
    } finally {
      setLoading(false)
    }
  }

  // Show sign-in prompt if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="settings-page">
        <div className="settings-header">
          <h1>Account Settings</h1>
          <p>Manage your account and security preferences</p>
        </div>

        <div className="settings-content">
          <Card>
            <Card.Body>
              <div className="settings-auth-prompt">
                <User size={48} />
                <h2>Sign in Required</h2>
                <p>Please sign in to access your account settings.</p>
              </div>
            </Card.Body>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Account Settings</h1>
        <p>Manage your account and security preferences</p>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="settings-message error">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}
      {success && (
        <div className="settings-message success">
          <CheckCircle size={16} />
          {success}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="settings-tabs">
        {tabs.map(tab => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      <div className="settings-content">
        {/* Account Tab */}
        {activeTab === 'account' && (
          <Card>
            <Card.Header title="Profile Information" icon={User} />
            <Card.Body>
              <div className="settings-form">
                <div className="settings-form-group">
                  <label htmlFor="email">Email Address</label>
                  <div className="input-with-icon">
                    <Mail size={16} />
                    <input
                      id="email"
                      type="email"
                      value={email || ''}
                      disabled
                      className="input-disabled"
                    />
                  </div>
                  <span className="settings-form-hint">Email cannot be changed</span>
                </div>

                <div className="settings-form-group">
                  <label htmlFor="displayName">Display Name</label>
                  <div className="input-with-icon">
                    <User size={16} />
                    <input
                      id="displayName"
                      type="text"
                      value={formData.displayName}
                      onChange={e => handleInputChange('displayName', e.target.value)}
                      placeholder="Enter your display name"
                      maxLength={50}
                    />
                  </div>
                </div>

                <div className="settings-form-group">
                  <label htmlFor="bio">Bio</label>
                  <textarea
                    id="bio"
                    value={formData.bio}
                    onChange={e => handleInputChange('bio', e.target.value)}
                    placeholder="Tell us about yourself..."
                    rows={3}
                    maxLength={200}
                  />
                  <span className="settings-form-hint">{formData.bio.length}/200 characters</span>
                </div>

                <div className="settings-form-group">
                  <label htmlFor="avatarUrl">Avatar URL</label>
                  <input
                    id="avatarUrl"
                    type="url"
                    value={formData.avatarUrl}
                    onChange={e => handleInputChange('avatarUrl', e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                  />
                  <span className="settings-form-hint">Direct link to your profile picture</span>
                </div>

                <div className="settings-form-group">
                  <label>Risk Profile</label>
                  <span className="settings-value-badge" style={{ textTransform: 'capitalize' }}>
                    {riskProfile || 'balanced'}
                  </span>
                  <span className="settings-form-hint">Set during onboarding</span>
                </div>

                <button className="btn btn-primary" onClick={handleSaveProfile} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </Card.Body>
          </Card>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <Card>
            <Card.Header title="Security Settings" icon={Shield} />
            <Card.Body>
              <div className="settings-section">
                <div className="settings-row">
                  <div className="settings-row-info">
                    <Lock size={18} />
                    <div>
                      <span className="settings-row-label">Change Password</span>
                      <span className="settings-row-hint">
                        Send a password reset link to your email
                      </span>
                    </div>
                  </div>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={handlePasswordReset}
                    disabled={loading}
                  >
                    {loading ? 'Sending...' : 'Reset Password'}
                  </button>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <Shield size={18} />
                    <div>
                      <span className="settings-row-label">Two-Factor Authentication</span>
                      <span className="settings-row-hint">Add an extra layer of security</span>
                    </div>
                  </div>
                  <span className="settings-badge coming-soon">Coming Soon</span>
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <ExternalLink size={18} />
                    <div>
                      <span className="settings-row-label">Active Sessions</span>
                      <span className="settings-row-hint">You are currently signed in</span>
                    </div>
                  </div>
                  <span className="settings-badge active">1 Active</span>
                </div>
              </div>
            </Card.Body>
          </Card>
        )}

        {/* Privacy Tab */}
        {activeTab === 'privacy' && (
          <Card>
            <Card.Header title="Privacy Settings" icon={Lock} />
            <Card.Body>
              <div className="settings-section">
                <div className="settings-row">
                  <div className="settings-row-info">
                    {profilePublic ? <Eye size={18} /> : <EyeOff size={18} />}
                    <div>
                      <span className="settings-row-label">Public Profile</span>
                      <span className="settings-row-hint">
                        Allow others to see your strategies on Social
                      </span>
                    </div>
                  </div>
                  <ToggleSwitch
                    id="profile-public"
                    checked={profilePublic}
                    onChange={setProfilePublic}
                  />
                </div>

                <div className="settings-row">
                  <div className="settings-row-info">
                    <Shield size={18} />
                    <div>
                      <span className="settings-row-label">Export My Data</span>
                      <span className="settings-row-hint">Download all your data</span>
                    </div>
                  </div>
                  <span className="settings-badge coming-soon">Coming Soon</span>
                </div>

                <div className="settings-form-actions">
                  <button
                    className="btn btn-primary"
                    onClick={handleSavePrivacy}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save size={16} />
                        Save Privacy Settings
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Danger Zone */}
              <div className="settings-danger-zone">
                <h3>
                  <AlertTriangle size={18} />
                  Danger Zone
                </h3>
                <p>Permanently delete your account and all associated data.</p>
                <button className="btn btn-danger btn-sm" disabled>
                  Delete Account (Contact Support)
                </button>
              </div>
            </Card.Body>
          </Card>
        )}
      </div>
    </div>
  )
}

export default Settings
