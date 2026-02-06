/**
 * User Profile Hook
 *
 * Provides access to the current user's profile data with
 * automatic fetching, caching, and update capabilities.
 */

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import {
  getProfile,
  updateProfile,
  uploadAvatar,
  clearProfileCache,
  getInitials,
} from '../services/supabase/profiles'

/**
 * Hook to access and manage the current user's profile
 * @returns {object} User profile state and methods
 */
export function useUser() {
  const { user, isAuthenticated, isConfigured } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Fetch profile when user changes
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setProfile(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    getProfile(user.id)
      .then(data => {
        setProfile(data)
      })
      .catch(err => {
        console.error('Failed to load profile:', err)
        setError(err.message)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [user, isAuthenticated])

  // Clear cache on logout
  useEffect(() => {
    if (!isAuthenticated) {
      clearProfileCache()
    }
  }, [isAuthenticated])

  /**
   * Update the user's profile
   * @param {object} updates - Fields to update
   * @returns {Promise<object>}
   */
  const update = useCallback(
    async updates => {
      if (!user) {
        throw new Error('Must be logged in to update profile')
      }

      setError(null)
      try {
        const updated = await updateProfile(user.id, updates)
        setProfile(updated)
        return updated
      } catch (err) {
        setError(err.message)
        throw err
      }
    },
    [user]
  )

  /**
   * Upload a new avatar
   * @param {File} file
   * @returns {Promise<string>} New avatar URL
   */
  const setAvatar = useCallback(
    async file => {
      if (!user) {
        throw new Error('Must be logged in to upload avatar')
      }

      setError(null)
      try {
        const url = await uploadAvatar(user.id, file)
        // Profile is updated by uploadAvatar, refresh local state
        const updated = await getProfile(user.id)
        setProfile(updated)
        return url
      } catch (err) {
        setError(err.message)
        throw err
      }
    },
    [user]
  )

  /**
   * Refresh the profile from the server
   * @returns {Promise<object>}
   */
  const refresh = useCallback(async () => {
    if (!user) return null

    setLoading(true)
    clearProfileCache(user.id)

    try {
      const data = await getProfile(user.id)
      setProfile(data)
      return data
    } finally {
      setLoading(false)
    }
  }, [user])

  // Computed values
  // Prefer profile display_name, but if it's just the email prefix (from a bad trigger),
  // fall back to user_metadata.display_name which has the real name from signup
  const emailPrefix = user?.email?.split('@')[0]
  const profileName = profile?.display_name
  const metadataName = user?.user_metadata?.display_name || user?.user_metadata?.full_name
  const displayName =
    (profileName && profileName !== emailPrefix ? profileName : metadataName) ||
    profileName ||
    emailPrefix ||
    'User'
  const initials = getInitials(displayName)
  const avatarUrl = profile?.avatar_url || null

  return {
    // Profile data
    profile,
    loading,
    error,

    // Computed
    displayName,
    initials,
    avatarUrl,
    bio: profile?.bio || null,
    email: user?.email || null,
    userId: user?.id || null,
    plan: profile?.plan || 'free',
    riskProfile: profile?.risk_profile || 'balanced',

    // Actions
    update,
    setAvatar,
    refresh,

    // Status
    isConfigured,
    hasProfile: !!profile,
  }
}
