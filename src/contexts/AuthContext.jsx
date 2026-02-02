/**
 * Authentication Context
 *
 * Provides authentication state and methods throughout the application.
 * Handles session persistence, network status, and auth state changes.
 * Uses lazy-loaded Supabase client to reduce initial bundle size.
 */

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { getSession, onAuthStateChange, signIn, signUp, signOut, resetPassword } from '../services/supabase/auth'
import { isSupabaseConfigured } from '../services/supabase/client'
import { runMigration, isMigrationCompleted } from '../services/supabase/migration'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [error, setError] = useState(null)
  const [migrationStatus, setMigrationStatus] = useState(null)
  const migrationRunning = useRef(false)
  const unsubscribeRef = useRef(null)

  // Network status listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Migration handler - defined before useEffect that uses it
  const handleMigration = useCallback(async (userId) => {
    if (migrationRunning.current || isMigrationCompleted(userId)) {
      return
    }

    migrationRunning.current = true
    setMigrationStatus({ running: true })

    try {
      const result = await runMigration(userId)
      setMigrationStatus({
        running: false,
        completed: true,
        result
      })
    } catch (err) {
      console.error('Migration error:', err)
      setMigrationStatus({
        running: false,
        completed: false,
        error: err.message
      })
    } finally {
      migrationRunning.current = false
    }
  }, [])

  // Auth state initialization and subscription
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false)
      return
    }

    // Get initial session
    getSession().then(session => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    }).catch(err => {
      console.error('Failed to get initial session:', err)
      setLoading(false)
    })

    // Subscribe to auth changes (async operation now)
    let isMounted = true

    const setupAuthSubscription = async () => {
      try {
        const unsubscribe = await onAuthStateChange((event, session) => {
          if (!isMounted) return

          setSession(session)
          setUser(session?.user ?? null)
          setError(null)

          // Handle specific auth events
          if (event === 'SIGNED_OUT') {
            setUser(null)
            setSession(null)
            setMigrationStatus(null)
          } else if (event === 'TOKEN_REFRESHED') {
            // Session was refreshed, update state
            setSession(session)
          } else if (event === 'USER_UPDATED') {
            setUser(session?.user ?? null)
          } else if (event === 'SIGNED_IN' && session?.user) {
            // Run migration on sign in
            handleMigration(session.user.id)
          }
        })

        unsubscribeRef.current = unsubscribe
      } catch (err) {
        console.error('Failed to setup auth subscription:', err)
      }
    }

    setupAuthSubscription()

    return () => {
      isMounted = false
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
      }
    }
  }, [handleMigration])

  // Auth actions
  const login = useCallback(async (email, password) => {
    setError(null)
    setLoading(true)
    try {
      const data = await signIn(email, password)
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  const register = useCallback(async (email, password, displayName) => {
    setError(null)
    setLoading(true)
    try {
      const data = await signUp(email, password, displayName)
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setError(null)
    try {
      await signOut()
      setUser(null)
      setSession(null)
    } catch (err) {
      setError(err.message)
      throw err
    }
  }, [])

  const sendPasswordReset = useCallback(async (email) => {
    setError(null)
    try {
      await resetPassword(email)
    } catch (err) {
      setError(err.message)
      throw err
    }
  }, [])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const value = {
    // State
    user,
    session,
    loading,
    isOnline,
    error,
    migrationStatus,

    // Computed
    isAuthenticated: !!user,
    isConfigured: isSupabaseConfigured(),

    // Actions
    login,
    register,
    logout,
    sendPasswordReset,
    clearError
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

/**
 * Hook to access auth context
 * @returns {object} Auth context value
 * @throws {Error} If used outside AuthProvider
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
