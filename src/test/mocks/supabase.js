/**
 * Supabase Mock
 *
 * Provides mock implementations for Supabase client for testing.
 */

import { vi } from 'vitest'

// Mock user
export const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
  user_metadata: {
    display_name: 'Test User',
  },
  created_at: '2024-01-01T00:00:00.000Z',
}

// Mock session
export const mockSession = {
  user: mockUser,
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_at: Date.now() + 3600000,
}

// Create mock auth state change callback storage
let authStateChangeCallbacks = []

// Mock Supabase client
export const createMockSupabaseClient = () => ({
  auth: {
    signUp: vi
      .fn()
      .mockResolvedValue({ data: { user: mockUser, session: mockSession }, error: null }),
    signInWithPassword: vi
      .fn()
      .mockResolvedValue({ data: { user: mockUser, session: mockSession }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: mockSession }, error: null }),
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: mockUser }, error: null }),
    refreshSession: vi.fn().mockResolvedValue({ data: { session: mockSession }, error: null }),
    onAuthStateChange: vi.fn(callback => {
      authStateChangeCallbacks.push(callback)
      return {
        data: {
          subscription: {
            unsubscribe: vi.fn(() => {
              authStateChangeCallbacks = authStateChangeCallbacks.filter(cb => cb !== callback)
            }),
          },
        },
      }
    }),
  },
  from: vi.fn(_table => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
  })),
})

// Helper to trigger auth state change in tests
export const triggerAuthStateChange = (event, session) => {
  authStateChangeCallbacks.forEach(callback => callback(event, session))
}

// Helper to reset auth state
export const resetAuthState = () => {
  authStateChangeCallbacks = []
}

// Mock the client module
export const mockSupabaseModule = {
  isSupabaseConfigured: vi.fn().mockReturnValue(true),
  getSupabaseClientAsync: vi.fn().mockResolvedValue(createMockSupabaseClient()),
  getSupabaseClient: vi.fn().mockReturnValue(createMockSupabaseClient()),
  supabase: null,
}
