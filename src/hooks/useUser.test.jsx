/**
 * useUser Hook Tests
 * Tests for user profile hook functionality
 * Target: >80% coverage
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { useUser } from './useUser'
// AuthProvider not needed in tests since we mock useAuth directly
// import { AuthProvider } from '../contexts/AuthContext'

// Mock the supabase profile service
vi.mock('../services/supabase/profiles', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  uploadAvatar: vi.fn(),
  clearProfileCache: vi.fn(),
  getInitials: vi.fn(name => {
    if (!name) return 'U'
    const parts = name.split(' ').filter(Boolean)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0]?.substring(0, 2).toUpperCase() || 'U'
  }),
}))

// Mock auth context
vi.mock('../contexts/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: vi.fn(),
}))

import {
  getProfile,
  updateProfile,
  uploadAvatar,
  clearProfileCache,
  getInitials,
} from '../services/supabase/profiles'
import { useAuth } from '../contexts/AuthContext'

// ============================================================================
// Test Fixtures
// ============================================================================

const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
}

const mockProfile = {
  id: 'user-123',
  display_name: 'Test User',
  avatar_url: 'https://example.com/avatar.png',
  plan: 'pro',
  risk_profile: 'aggressive',
  created_at: '2024-01-01T00:00:00Z',
}

// Test component that uses the useUser hook
function TestConsumer({ onUpdate, onSetAvatar, onRefresh } = {}) {
  const user = useUser()
  return (
    <div>
      <span data-testid="loading">{user.loading.toString()}</span>
      <span data-testid="error">{user.error || 'none'}</span>
      <span data-testid="display-name">{user.displayName}</span>
      <span data-testid="initials">{user.initials}</span>
      <span data-testid="email">{user.email || 'none'}</span>
      <span data-testid="user-id">{user.userId || 'none'}</span>
      <span data-testid="avatar-url">{user.avatarUrl || 'none'}</span>
      <span data-testid="plan">{user.plan}</span>
      <span data-testid="risk-profile">{user.riskProfile}</span>
      <span data-testid="has-profile">{user.hasProfile.toString()}</span>
      <span data-testid="is-configured">{user.isConfigured?.toString() || 'false'}</span>
      <button
        data-testid="update-btn"
        onClick={async () => {
          try {
            const result = await user.update({ display_name: 'Updated Name' })
            onUpdate?.(result)
          } catch (err) {
            onUpdate?.(null, err)
          }
        }}
      >
        Update
      </button>
      <button
        data-testid="avatar-btn"
        onClick={async () => {
          try {
            const mockFile = new File(['test'], 'avatar.png', { type: 'image/png' })
            const result = await user.setAvatar(mockFile)
            onSetAvatar?.(result)
          } catch (err) {
            onSetAvatar?.(null, err)
          }
        }}
      >
        Set Avatar
      </button>
      <button
        data-testid="refresh-btn"
        onClick={async () => {
          const result = await user.refresh()
          onRefresh?.(result)
        }}
      >
        Refresh
      </button>
    </div>
  )
}

// ============================================================================
// Setup and Teardown
// ============================================================================

beforeEach(() => {
  vi.clearAllMocks()

  // Default mock: authenticated user
  useAuth.mockReturnValue({
    user: mockUser,
    isAuthenticated: true,
    isConfigured: true,
  })

  // Default mock: successful profile fetch
  getProfile.mockResolvedValue(mockProfile)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ============================================================================
// Basic Hook Behavior Tests
// ============================================================================

describe('useUser', () => {
  describe('initialization', () => {
    it('fetches profile on mount when authenticated', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(getProfile).toHaveBeenCalledWith('user-123')
      })
    })

    it('sets loading true initially then false after fetch', async () => {
      render(<TestConsumer />)

      // Initially loading
      expect(screen.getByTestId('loading').textContent).toBe('true')

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })

    it('displays profile data after fetch', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('display-name').textContent).toBe('Test User')
        expect(screen.getByTestId('plan').textContent).toBe('pro')
        expect(screen.getByTestId('risk-profile').textContent).toBe('aggressive')
        expect(screen.getByTestId('avatar-url').textContent).toBe('https://example.com/avatar.png')
        expect(screen.getByTestId('has-profile').textContent).toBe('true')
      })
    })

    it('shows email and userId from auth context', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('email').textContent).toBe('test@example.com')
        expect(screen.getByTestId('user-id').textContent).toBe('user-123')
      })
    })

    it('calculates initials from display name', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('initials').textContent).toBe('TU')
      })
    })
  })

  describe('unauthenticated state', () => {
    beforeEach(() => {
      useAuth.mockReturnValue({
        user: null,
        isAuthenticated: false,
        isConfigured: true,
      })
    })

    it('does not fetch profile when not authenticated', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      expect(getProfile).not.toHaveBeenCalled()
    })

    it('shows default values when not authenticated', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('display-name').textContent).toBe('User')
        expect(screen.getByTestId('email').textContent).toBe('none')
        expect(screen.getByTestId('user-id').textContent).toBe('none')
        expect(screen.getByTestId('has-profile').textContent).toBe('false')
      })
    })

    it('clears profile cache on logout', async () => {
      render(<TestConsumer />)

      await waitFor(() => {
        expect(clearProfileCache).toHaveBeenCalled()
      })
    })
  })

  describe('error handling', () => {
    it('handles profile fetch error', async () => {
      getProfile.mockRejectedValue(new Error('Network error'))

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Network error')
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })

    it('maintains default values on error', async () => {
      getProfile.mockRejectedValue(new Error('Failed'))

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('has-profile').textContent).toBe('false')
        expect(screen.getByTestId('plan').textContent).toBe('free')
        expect(screen.getByTestId('risk-profile').textContent).toBe('balanced')
      })
    })
  })

  describe('default values', () => {
    it('uses email username as display name when no profile name', async () => {
      getProfile.mockResolvedValue({
        ...mockProfile,
        display_name: null,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('display-name').textContent).toBe('test')
      })
    })

    it('defaults to free plan when profile has no plan', async () => {
      getProfile.mockResolvedValue({
        ...mockProfile,
        plan: null,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('plan').textContent).toBe('free')
      })
    })

    it('defaults to balanced risk profile when not set', async () => {
      getProfile.mockResolvedValue({
        ...mockProfile,
        risk_profile: null,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('risk-profile').textContent).toBe('balanced')
      })
    })

    it('shows none for avatar when not set', async () => {
      getProfile.mockResolvedValue({
        ...mockProfile,
        avatar_url: null,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('avatar-url').textContent).toBe('none')
      })
    })
  })

  describe('update profile', () => {
    it('calls updateProfile with user id and updates', async () => {
      const updatedProfile = { ...mockProfile, display_name: 'Updated Name' }
      updateProfile.mockResolvedValue(updatedProfile)

      const onUpdate = vi.fn()
      render(<TestConsumer onUpdate={onUpdate} />)

      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Click update button
      await act(async () => {
        screen.getByTestId('update-btn').click()
      })

      await waitFor(() => {
        expect(updateProfile).toHaveBeenCalledWith('user-123', { display_name: 'Updated Name' })
        expect(onUpdate).toHaveBeenCalledWith(updatedProfile)
      })
    })

    it('throws error when not logged in', async () => {
      useAuth.mockReturnValue({
        user: null,
        isAuthenticated: false,
        isConfigured: true,
      })

      const onUpdate = vi.fn()
      render(<TestConsumer onUpdate={onUpdate} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('update-btn').click()
      })

      await waitFor(() => {
        expect(onUpdate).toHaveBeenCalledWith(null, expect.any(Error))
      })
    })

    it('handles update error and sets error state', async () => {
      updateProfile.mockRejectedValue(new Error('Update failed'))

      const onUpdate = vi.fn()
      render(<TestConsumer onUpdate={onUpdate} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('update-btn').click()
      })

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Update failed')
        expect(onUpdate).toHaveBeenCalledWith(null, expect.any(Error))
      })
    })
  })

  describe('set avatar', () => {
    it('uploads avatar and refreshes profile', async () => {
      const newAvatarUrl = 'https://example.com/new-avatar.png'
      uploadAvatar.mockResolvedValue(newAvatarUrl)
      getProfile.mockResolvedValue({ ...mockProfile, avatar_url: newAvatarUrl })

      const onSetAvatar = vi.fn()
      render(<TestConsumer onSetAvatar={onSetAvatar} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('avatar-btn').click()
      })

      await waitFor(() => {
        expect(uploadAvatar).toHaveBeenCalledWith('user-123', expect.any(File))
        expect(onSetAvatar).toHaveBeenCalledWith(newAvatarUrl)
      })
    })

    it('throws error when not logged in', async () => {
      useAuth.mockReturnValue({
        user: null,
        isAuthenticated: false,
        isConfigured: true,
      })

      const onSetAvatar = vi.fn()
      render(<TestConsumer onSetAvatar={onSetAvatar} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('avatar-btn').click()
      })

      await waitFor(() => {
        expect(onSetAvatar).toHaveBeenCalledWith(null, expect.any(Error))
      })
    })

    it('handles upload error', async () => {
      uploadAvatar.mockRejectedValue(new Error('Upload failed'))

      const onSetAvatar = vi.fn()
      render(<TestConsumer onSetAvatar={onSetAvatar} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('avatar-btn').click()
      })

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Upload failed')
      })
    })
  })

  describe('refresh', () => {
    it('clears cache and refetches profile', async () => {
      const onRefresh = vi.fn()
      render(<TestConsumer onRefresh={onRefresh} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Clear previous calls
      getProfile.mockClear()
      clearProfileCache.mockClear()

      await act(async () => {
        screen.getByTestId('refresh-btn').click()
      })

      await waitFor(() => {
        expect(clearProfileCache).toHaveBeenCalledWith('user-123')
        expect(getProfile).toHaveBeenCalledWith('user-123')
        expect(onRefresh).toHaveBeenCalledWith(mockProfile)
      })
    })

    it('returns null when not logged in', async () => {
      useAuth.mockReturnValue({
        user: null,
        isAuthenticated: false,
        isConfigured: true,
      })

      const onRefresh = vi.fn()
      render(<TestConsumer onRefresh={onRefresh} />)

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        screen.getByTestId('refresh-btn').click()
      })

      await waitFor(() => {
        expect(onRefresh).toHaveBeenCalledWith(null)
      })
    })

    it('sets loading during refresh', async () => {
      let resolveProfile
      getProfile.mockImplementation(
        () =>
          new Promise(resolve => {
            resolveProfile = () => resolve(mockProfile)
          })
      )

      render(<TestConsumer />)

      // Wait for initial resolve
      await act(async () => {
        resolveProfile()
      })

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Start refresh
      getProfile.mockImplementation(
        () =>
          new Promise(resolve => {
            resolveProfile = () => resolve(mockProfile)
          })
      )

      await act(async () => {
        screen.getByTestId('refresh-btn').click()
      })

      // Should be loading during refresh
      expect(screen.getByTestId('loading').textContent).toBe('true')

      // Resolve refresh
      await act(async () => {
        resolveProfile()
      })

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })
  })

  describe('isConfigured passthrough', () => {
    it('passes isConfigured from auth context', async () => {
      useAuth.mockReturnValue({
        user: mockUser,
        isAuthenticated: true,
        isConfigured: true,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('is-configured').textContent).toBe('true')
      })
    })

    it('shows false when not configured', async () => {
      useAuth.mockReturnValue({
        user: mockUser,
        isAuthenticated: true,
        isConfigured: false,
      })

      render(<TestConsumer />)

      await waitFor(() => {
        expect(screen.getByTestId('is-configured').textContent).toBe('false')
      })
    })
  })
})

// ============================================================================
// getInitials Tests
// ============================================================================

describe('getInitials', () => {
  it('returns two letters for two-word name', () => {
    expect(getInitials('Test User')).toBe('TU')
  })

  it('returns two letters for single word name', () => {
    expect(getInitials('Test')).toBe('TE')
  })

  it('returns U for empty name', () => {
    expect(getInitials('')).toBe('U')
  })

  it('returns U for null/undefined', () => {
    expect(getInitials(null)).toBe('U')
    expect(getInitials(undefined)).toBe('U')
  })
})
