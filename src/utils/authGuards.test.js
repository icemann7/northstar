/**
 * Auth Guards Utility Tests
 * Tests for authentication and authorization guard functions
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  requireAuth,
  requireSupabase,
  requireSupabaseAsync,
  requireAuthAndSupabase,
  requireAuthAndSupabaseAsync
} from './authGuards'

// Mock the Supabase client module
vi.mock('../services/supabase/client', () => ({
  getSupabaseClient: vi.fn(),
  getSupabaseClientAsync: vi.fn()
}))

import { getSupabaseClient, getSupabaseClientAsync } from '../services/supabase/client'

describe('authGuards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('requireAuth', () => {
    it('should return user when authenticated', () => {
      const userData = { user: { id: 'user-123', email: 'test@example.com' } }

      const result = requireAuth(userData)

      expect(result).toEqual({ id: 'user-123', email: 'test@example.com' })
    })

    it('should throw error when userData is null', () => {
      expect(() => requireAuth(null)).toThrow('Must be logged in')
    })

    it('should throw error when userData is undefined', () => {
      expect(() => requireAuth(undefined)).toThrow('Must be logged in')
    })

    it('should throw error when userData.user is null', () => {
      expect(() => requireAuth({ user: null })).toThrow('Must be logged in')
    })

    it('should throw error when userData.user is undefined', () => {
      expect(() => requireAuth({ user: undefined })).toThrow('Must be logged in')
    })

    it('should include context in error message when provided', () => {
      expect(() => requireAuth(null, 'publish strategies'))
        .toThrow('Must be logged in to publish strategies')
    })

    it('should not include context in error when empty string', () => {
      expect(() => requireAuth(null, ''))
        .toThrow('Must be logged in')
    })

    it('should handle userData with missing user property', () => {
      expect(() => requireAuth({})).toThrow('Must be logged in')
    })
  })

  describe('requireSupabase', () => {
    it('should return Supabase client when configured', () => {
      const mockClient = { from: vi.fn() }
      getSupabaseClient.mockReturnValue(mockClient)

      const result = requireSupabase('fetch data')

      expect(result).toBe(mockClient)
      expect(getSupabaseClient).toHaveBeenCalledTimes(1)
    })

    it('should throw error when Supabase is not configured (null)', () => {
      getSupabaseClient.mockReturnValue(null)

      expect(() => requireSupabase('publish strategies'))
        .toThrow('Supabase not configured. Cannot publish strategies in offline mode.')
    })

    it('should throw error when Supabase is not configured (undefined)', () => {
      getSupabaseClient.mockReturnValue(undefined)

      expect(() => requireSupabase('save data'))
        .toThrow('Supabase not configured. Cannot save data in offline mode.')
    })

    it('should include operation name in error message', () => {
      getSupabaseClient.mockReturnValue(null)

      expect(() => requireSupabase('update profile'))
        .toThrow('Cannot update profile in offline mode')
    })
  })

  describe('requireSupabaseAsync', () => {
    it('should return Supabase client when configured', async () => {
      const mockClient = { from: vi.fn() }
      getSupabaseClientAsync.mockResolvedValue(mockClient)

      const result = await requireSupabaseAsync('fetch data')

      expect(result).toBe(mockClient)
      expect(getSupabaseClientAsync).toHaveBeenCalledTimes(1)
    })

    it('should throw error when Supabase is not configured (null)', async () => {
      getSupabaseClientAsync.mockResolvedValue(null)

      await expect(requireSupabaseAsync('publish strategies'))
        .rejects.toThrow('Supabase not configured. Cannot publish strategies in offline mode.')
    })

    it('should throw error when Supabase is not configured (undefined)', async () => {
      getSupabaseClientAsync.mockResolvedValue(undefined)

      await expect(requireSupabaseAsync('save data'))
        .rejects.toThrow('Supabase not configured. Cannot save data in offline mode.')
    })

    it('should propagate async errors from getSupabaseClientAsync', async () => {
      getSupabaseClientAsync.mockRejectedValue(new Error('Connection failed'))

      await expect(requireSupabaseAsync('fetch data'))
        .rejects.toThrow('Connection failed')
    })
  })

  describe('requireAuthAndSupabase', () => {
    it('should return both user and supabase when valid', () => {
      const mockClient = { from: vi.fn() }
      getSupabaseClient.mockReturnValue(mockClient)
      const userData = { user: { id: 'user-456', email: 'user@test.com' } }

      const result = requireAuthAndSupabase(userData, 'create post')

      expect(result).toEqual({
        user: { id: 'user-456', email: 'user@test.com' },
        supabase: mockClient
      })
    })

    it('should throw error when Supabase not configured (checked first)', () => {
      getSupabaseClient.mockReturnValue(null)
      const userData = { user: { id: 'user-456' } }

      // Supabase check happens first
      expect(() => requireAuthAndSupabase(userData, 'create post'))
        .toThrow('Supabase not configured. Cannot create post in offline mode.')
    })

    it('should throw error when user not authenticated', () => {
      const mockClient = { from: vi.fn() }
      getSupabaseClient.mockReturnValue(mockClient)

      expect(() => requireAuthAndSupabase(null, 'delete account'))
        .toThrow('Must be logged in to delete account')
    })

    it('should throw auth error after Supabase is verified', () => {
      const mockClient = { from: vi.fn() }
      getSupabaseClient.mockReturnValue(mockClient)

      expect(() => requireAuthAndSupabase({ user: null }, 'update settings'))
        .toThrow('Must be logged in to update settings')
    })
  })

  describe('requireAuthAndSupabaseAsync', () => {
    it('should return both user and supabase when valid', async () => {
      const mockUser = { id: 'user-789', email: 'async@test.com' }
      const mockClient = {
        from: vi.fn(),
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } })
        }
      }
      getSupabaseClientAsync.mockResolvedValue(mockClient)

      const result = await requireAuthAndSupabaseAsync('rate strategy')

      expect(result).toEqual({
        user: mockUser,
        supabase: mockClient
      })
      expect(mockClient.auth.getUser).toHaveBeenCalledTimes(1)
    })

    it('should throw error when Supabase not configured', async () => {
      getSupabaseClientAsync.mockResolvedValue(null)

      await expect(requireAuthAndSupabaseAsync('fork strategy'))
        .rejects.toThrow('Supabase not configured. Cannot fork strategy in offline mode.')
    })

    it('should throw error when user not authenticated', async () => {
      const mockClient = {
        from: vi.fn(),
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: null } })
        }
      }
      getSupabaseClientAsync.mockResolvedValue(mockClient)

      await expect(requireAuthAndSupabaseAsync('copy trade'))
        .rejects.toThrow('Must be logged in to copy trade')
    })

    it('should throw error when getUser returns no data', async () => {
      const mockClient = {
        from: vi.fn(),
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: null })
        }
      }
      getSupabaseClientAsync.mockResolvedValue(mockClient)

      await expect(requireAuthAndSupabaseAsync('follow trader'))
        .rejects.toThrow('Must be logged in to follow trader')
    })

    it('should propagate auth.getUser errors', async () => {
      const mockClient = {
        from: vi.fn(),
        auth: {
          getUser: vi.fn().mockRejectedValue(new Error('Auth service unavailable'))
        }
      }
      getSupabaseClientAsync.mockResolvedValue(mockClient)

      await expect(requireAuthAndSupabaseAsync('publish'))
        .rejects.toThrow('Auth service unavailable')
    })
  })
})
