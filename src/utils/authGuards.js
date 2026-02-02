/**
 * Auth Guards Utility
 * Consolidates authentication and authorization checks across services
 */

import { getSupabaseClient, getSupabaseClientAsync } from '../services/supabase/client'

/**
 * Ensures user is authenticated
 * @param {Object} userData - User data object (typically from supabase.auth.getUser())
 * @param {string} context - Optional context for error message (e.g., 'publish strategies')
 * @returns {Object} The authenticated user object
 * @throws {Error} If user is not logged in
 */
export function requireAuth(userData, context = '') {
  if (!userData?.user) {
    throw new Error(`Must be logged in${context ? ' to ' + context : ''}`)
  }
  return userData.user
}

/**
 * Ensures Supabase is configured and returns the client (sync version)
 * @param {string} operation - Description of the operation (e.g., 'publish strategies')
 * @returns {Object} The Supabase client
 * @throws {Error} If Supabase is not configured
 */
export function requireSupabase(operation) {
  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error(`Supabase not configured. Cannot ${operation} in offline mode.`)
  }
  return supabase
}

/**
 * Ensures Supabase is configured and returns the client (async version)
 * @param {string} operation - Description of the operation (e.g., 'publish strategies')
 * @returns {Promise<Object>} The Supabase client
 * @throws {Error} If Supabase is not configured
 */
export async function requireSupabaseAsync(operation) {
  const supabase = await getSupabaseClientAsync()
  if (!supabase) {
    throw new Error(`Supabase not configured. Cannot ${operation} in offline mode.`)
  }
  return supabase
}

/**
 * Combines both auth and Supabase checks (sync version)
 * @param {Object} userData - User data object from auth context
 * @param {string} operation - Description of the operation
 * @returns {{ user: Object, supabase: Object }} Both user and supabase client
 * @throws {Error} If either check fails
 */
export function requireAuthAndSupabase(userData, operation) {
  const supabase = requireSupabase(operation)
  const user = requireAuth(userData, operation)
  return { user, supabase }
}

/**
 * Combines both auth and Supabase checks (async version)
 * Gets supabase client async and then validates user
 * @param {string} operation - Description of the operation
 * @returns {Promise<{ user: Object, supabase: Object }>} Both user and supabase client
 * @throws {Error} If either check fails
 */
export async function requireAuthAndSupabaseAsync(operation) {
  const supabase = await requireSupabaseAsync(operation)
  const { data: userData } = await supabase.auth.getUser()
  const user = requireAuth(userData, operation)
  return { user, supabase }
}
