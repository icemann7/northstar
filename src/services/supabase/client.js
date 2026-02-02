/**
 * Supabase Client Singleton
 *
 * Provides a single Supabase client instance for the entire application.
 * Uses lazy initialization - Supabase SDK is only loaded when needed.
 * Gracefully degrades when credentials are not configured (offline mode).
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Validate configuration
const isConfigured = !!(supabaseUrl && supabaseAnonKey)

// Lazy-loaded client singleton
let supabaseClient = null
let supabasePromise = null

/**
 * Check if Supabase is configured and available
 * @returns {boolean}
 */
export function isSupabaseConfigured() {
  return isConfigured
}

/**
 * Lazily initialize and return the Supabase client
 * This defers loading the Supabase SDK until first use.
 *
 * @returns {Promise<import('@supabase/supabase-js').SupabaseClient | null>}
 */
export async function getSupabaseClientAsync() {
  if (!isConfigured) {
    console.warn(
      'Supabase credentials not configured. Running in offline mode.\n' +
      'To enable cloud features, add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local'
    )
    return null
  }

  if (supabaseClient) {
    return supabaseClient
  }

  if (!supabasePromise) {
    supabasePromise = import('@supabase/supabase-js').then(({ createClient }) => {
      supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          storage: localStorage,
          detectSessionInUrl: true
        }
      })
      return supabaseClient
    })
  }

  return supabasePromise
}

/**
 * Get the Supabase client synchronously, throwing if not configured or not initialized
 * Use this when Supabase is required and has already been initialized
 *
 * @returns {import('@supabase/supabase-js').SupabaseClient}
 * @throws {Error} If Supabase is not configured or not yet initialized
 */
export function getSupabaseClient() {
  if (!isConfigured) {
    throw new Error('Supabase is not configured. Please add credentials to .env.local')
  }
  if (!supabaseClient) {
    throw new Error('Supabase client not initialized. Call getSupabaseClientAsync() first.')
  }
  return supabaseClient
}

// Legacy export for backwards compatibility
// Note: This will be null until getSupabaseClientAsync() is called
export const supabase = null
