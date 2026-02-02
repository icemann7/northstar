/**
 * Authentication Service
 *
 * Handles user authentication operations with Supabase.
 * Uses lazy-loaded Supabase client to reduce initial bundle size.
 * All functions return null or throw errors when Supabase is not configured.
 */

import { isSupabaseConfigured, getSupabaseClientAsync } from './client'

/**
 * Sign up a new user with email and password
 * @param {string} email
 * @param {string} password
 * @param {string} [displayName]
 * @returns {Promise<{user: object, session: object} | null>}
 */
export async function signUp(email, password, displayName) {
  if (!isSupabaseConfigured()) {
    throw new Error('Authentication requires Supabase configuration')
  }

  const supabase = await getSupabaseClientAsync()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName || email.split('@')[0]
      }
    }
  })

  if (error) throw error
  return data
}

/**
 * Sign in an existing user with email and password
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{user: object, session: object} | null>}
 */
export async function signIn(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Authentication requires Supabase configuration')
  }

  const supabase = await getSupabaseClientAsync()
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  })

  if (error) throw error
  return data
}

/**
 * Sign out the current user
 * @returns {Promise<void>}
 */
export async function signOut() {
  if (!isSupabaseConfigured()) return

  const supabase = await getSupabaseClientAsync()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/**
 * Send a password reset email
 * @param {string} email
 * @returns {Promise<object | null>}
 */
export async function resetPassword(email) {
  if (!isSupabaseConfigured()) {
    throw new Error('Password reset requires Supabase configuration')
  }

  const supabase = await getSupabaseClientAsync()
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`
  })

  if (error) throw error
  return data
}

/**
 * Update the user's password (after reset)
 * @param {string} newPassword
 * @returns {Promise<object | null>}
 */
export async function updatePassword(newPassword) {
  if (!isSupabaseConfigured()) {
    throw new Error('Password update requires Supabase configuration')
  }

  const supabase = await getSupabaseClientAsync()
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  })

  if (error) throw error
  return data
}

/**
 * Get the current session
 * @returns {Promise<object | null>}
 */
export async function getSession() {
  if (!isSupabaseConfigured()) return null

  const supabase = await getSupabaseClientAsync()
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) {
    console.warn('Failed to get session:', error)
    return null
  }
  return session
}

/**
 * Get the current user
 * @returns {Promise<object | null>}
 */
export async function getUser() {
  if (!isSupabaseConfigured()) return null

  const supabase = await getSupabaseClientAsync()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) {
    console.warn('Failed to get user:', error)
    return null
  }
  return user
}

/**
 * Subscribe to auth state changes
 * Returns a promise that resolves to an unsubscribe function
 * @param {(event: string, session: object | null) => void} callback
 * @returns {Promise<() => void>} Unsubscribe function
 */
export async function onAuthStateChange(callback) {
  if (!isSupabaseConfigured()) {
    return () => {} // No-op unsubscribe
  }

  const supabase = await getSupabaseClientAsync()
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (event, session) => {
      callback(event, session)
    }
  )

  return () => subscription.unsubscribe()
}

/**
 * Refresh the current session
 * @returns {Promise<object | null>}
 */
export async function refreshSession() {
  if (!isSupabaseConfigured()) return null

  const supabase = await getSupabaseClientAsync()
  const { data, error } = await supabase.auth.refreshSession()
  if (error) {
    console.warn('Failed to refresh session:', error)
    return null
  }
  return data.session
}
