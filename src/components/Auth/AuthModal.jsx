/**
 * Authentication Modal
 *
 * Modal dialog for login, signup, and password reset.
 * Handles all authentication flows in a unified interface.
 */

import { useState } from 'react'
import { X, Mail, Lock, User, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

export default function AuthModal({ isOpen, onClose, initialView = 'login' }) {
  const [view, setView] = useState(initialView) // 'login' | 'signup' | 'reset'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [localError, setLocalError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const { login, register, sendPasswordReset, loading, error, clearError, isConfigured } = useAuth()

  if (!isOpen) return null

  const resetForm = () => {
    setEmail('')
    setPassword('')
    setDisplayName('')
    setConfirmPassword('')
    setLocalError(null)
    setSuccessMessage(null)
    clearError()
  }

  const switchView = newView => {
    resetForm()
    setView(newView)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleLogin = async e => {
    e.preventDefault()
    setLocalError(null)

    if (!email || !password) {
      setLocalError('Please fill in all fields')
      return
    }

    try {
      await login(email, password)
      handleClose()
    } catch (_err) {
      // Error is handled by auth context
    }
  }

  const handleSignup = async e => {
    e.preventDefault()
    setLocalError(null)

    if (!email || !password) {
      setLocalError('Please fill in all fields')
      return
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters')
      return
    }

    if (password !== confirmPassword) {
      setLocalError('Passwords do not match')
      return
    }

    try {
      await register(email, password, displayName)
      setSuccessMessage('Account created! Please check your email to verify your account.')
    } catch (_err) {
      // Error is handled by auth context
    }
  }

  const handleResetPassword = async e => {
    e.preventDefault()
    setLocalError(null)

    if (!email) {
      setLocalError('Please enter your email address')
      return
    }

    try {
      await sendPasswordReset(email)
      setSuccessMessage('Password reset email sent! Check your inbox.')
    } catch (_err) {
      // Error is handled by auth context
    }
  }

  const displayError = localError || error

  if (!isConfigured) {
    return (
      <div className="auth-modal-overlay" onClick={handleClose} role="presentation">
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
        <div
          className="auth-modal"
          onClick={e => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title-unavailable"
        >
          <div className="auth-modal-header">
            <h2 id="auth-modal-title-unavailable">Authentication Unavailable</h2>
            <button className="btn-icon" onClick={handleClose}>
              <X size={20} />
            </button>
          </div>
          <div className="auth-modal-body">
            <div className="auth-notice">
              <AlertCircle size={48} />
              <p>
                Authentication is not configured. To enable user accounts, please set up Supabase
                credentials in your environment variables.
              </p>
              <p className="text-muted">See .env.example for required configuration.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-modal-overlay" onClick={handleClose} role="presentation">
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="auth-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div className="auth-modal-header">
          <h2 id="auth-modal-title">
            {view === 'login' && 'Welcome Back'}
            {view === 'signup' && 'Create Account'}
            {view === 'reset' && 'Reset Password'}
          </h2>
          <button className="btn-icon" onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className="auth-modal-body">
          {/* Success Message */}
          {successMessage && (
            <div className="auth-success">
              <CheckCircle size={16} />
              {successMessage}
            </div>
          )}

          {/* Error Message */}
          {displayError && (
            <div className="auth-error">
              <AlertCircle size={16} />
              {displayError}
            </div>
          )}

          {/* Login Form */}
          {view === 'login' && !successMessage && (
            <form onSubmit={handleLogin} className="auth-form">
              <div className="form-group">
                <label htmlFor="login-email">Email</label>
                <div className="input-with-icon">
                  <Mail size={16} />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="login-password">Password</label>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={loading}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <Loader2 size={16} className="spin" /> : null}
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="auth-links">
                <button type="button" className="auth-link" onClick={() => switchView('reset')}>
                  Forgot password?
                </button>
                <span className="auth-divider">|</span>
                <button type="button" className="auth-link" onClick={() => switchView('signup')}>
                  Create account
                </button>
              </div>
            </form>
          )}

          {/* Signup Form */}
          {view === 'signup' && !successMessage && (
            <form onSubmit={handleSignup} className="auth-form">
              <div className="form-group">
                <label htmlFor="signup-name">Display Name (optional)</label>
                <div className="input-with-icon">
                  <User size={16} />
                  <input
                    id="signup-name"
                    type="text"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="signup-email">Email</label>
                <div className="input-with-icon">
                  <Mail size={16} />
                  <input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="signup-password">Password</label>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input
                    id="signup-password"
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="signup-confirm">Confirm Password</label>
                <div className="input-with-icon">
                  <Lock size={16} />
                  <input
                    id="signup-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <Loader2 size={16} className="spin" /> : null}
                {loading ? 'Creating account...' : 'Create Account'}
              </button>

              <div className="auth-links">
                <span className="text-muted">Already have an account?</span>
                <button type="button" className="auth-link" onClick={() => switchView('login')}>
                  Sign in
                </button>
              </div>
            </form>
          )}

          {/* Reset Password Form */}
          {view === 'reset' && !successMessage && (
            <form onSubmit={handleResetPassword} className="auth-form">
              <p className="text-muted auth-description">
                Enter your email address and we&apos;ll send you a link to reset your password.
              </p>

              <div className="form-group">
                <label htmlFor="reset-email">Email</label>
                <div className="input-with-icon">
                  <Mail size={16} />
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <Loader2 size={16} className="spin" /> : null}
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>

              <div className="auth-links">
                <button type="button" className="auth-link" onClick={() => switchView('login')}>
                  Back to sign in
                </button>
              </div>
            </form>
          )}

          {/* Success - back to login */}
          {successMessage && (
            <div className="auth-links" style={{ marginTop: 'var(--spacing-lg)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={() => switchView('login')}
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
