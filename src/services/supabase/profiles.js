/**
 * User Profile Service
 *
 * Handles CRUD operations for user profiles in Supabase.
 * Profiles are automatically created via database trigger on signup.
 */

import { getSupabaseClientAsync, isSupabaseConfigured } from './client'

// In-memory cache for profiles
const profileCache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

/**
 * Get a user's profile by ID
 * @param {string} userId
 * @returns {Promise<object | null>}
 */
export async function getProfile(userId) {
  if (!isSupabaseConfigured() || !userId) return null

  // Check cache first
  const cached = profileCache.get(userId)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data
  }

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, bio, created_at, updated_at')
      .eq('id', userId)
      .single()

    if (error) {
      // PGRST116 = no rows returned (profile not found)
      if (error.code === 'PGRST116') {
        console.warn('Profile not found for user:', userId)
        return null
      }
      throw error
    }

    // Cache the result
    profileCache.set(userId, { data, timestamp: Date.now() })

    return data
  } catch (error) {
    console.error('Failed to fetch profile:', error)
    return null
  }
}

/**
 * Update a user's profile
 * @param {string} userId
 * @param {object} updates - Fields to update
 * @returns {Promise<object | null>}
 */
export async function updateProfile(userId, updates) {
  if (!isSupabaseConfigured() || !userId) return null

  // Remove fields that shouldn't be updated directly
  const { id: _id, email: _email, created_at: _created_at, ...safeUpdates } = updates

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('profiles')
      .update(safeUpdates)
      .eq('id', userId)
      .select()
      .single()

    if (error) throw error

    // Update cache
    profileCache.set(userId, { data, timestamp: Date.now() })

    return data
  } catch (error) {
    console.error('Failed to update profile:', error)
    throw error
  }
}

/**
 * Upload a user's avatar
 * @param {string} userId
 * @param {File} file
 * @returns {Promise<string | null>} Public URL of the uploaded avatar
 */
export async function uploadAvatar(userId, file) {
  if (!isSupabaseConfigured() || !userId || !file) return null

  const fileExt = file.name.split('.').pop()
  const fileName = `${userId}/avatar.${fileExt}`

  try {
    const supabase = await getSupabaseClientAsync()
    // Upload to storage
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(fileName, file, { upsert: true })

    if (uploadError) throw uploadError

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from('avatars').getPublicUrl(fileName)

    // Update profile with new avatar URL
    await updateProfile(userId, { avatar_url: publicUrl })

    return publicUrl
  } catch (error) {
    console.error('Failed to upload avatar:', error)
    throw error
  }
}

/**
 * Get public profile info for a strategy author
 * @param {string} userId
 * @returns {Promise<object | null>}
 */
export async function getPublicProfile(userId) {
  if (!isSupabaseConfigured() || !userId) return null

  try {
    const supabase = await getSupabaseClientAsync()
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, bio')
      .eq('id', userId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null
      throw error
    }

    return data
  } catch (error) {
    console.error('Failed to fetch public profile:', error)
    return null
  }
}

/**
 * Clear the profile cache (useful after logout)
 * @param {string} [userId] - Optional specific user to clear
 */
export function clearProfileCache(userId) {
  if (userId) {
    profileCache.delete(userId)
  } else {
    profileCache.clear()
  }
}

/**
 * Get initials from display name
 * @param {string} displayName
 * @returns {string}
 */
export function getInitials(displayName) {
  if (!displayName) return '?'

  const parts = displayName.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase()
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}
