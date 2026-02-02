/**
 * AuthContext Tests
 * Tests for authentication context provider and hook
 * Target: >90% coverage
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth } from './AuthContext'

// Mock the supabase modules
vi.mock('../services/supabase/auth', () => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn()
}))

vi.mock('../services/supabase/client', () => ({
  isSupabaseConfigured: vi.fn()
}))

vi.mock('../services/supabase/migration', () => ({
  runMigration: vi.fn(),
  isMigrationCompleted: vi.fn()
}))

import {
  getSession,
  onAuthStateChange,
  signIn,
  signUp,
  signOut,
  resetPassword
} from '../services/supabase/auth'

import { isSupabaseConfigured } from '../services/supabase/client'
import { runMigration, isMigrationCompleted } from '../services/supabase/migration'

// ============================================================================
// Test Fixtures
// ============================================================================

const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  user_metadata: {
    display_name: 'Test User'
  }
}

const mockSession = {
  user: mockUser,
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token'
}

// Test component that uses the auth context
function TestConsumer() {
  const auth = useAuth()
  return (
    <div>
      <span data-testid="loading">{auth.loading.toString()}</span>
      <span data-testid="authenticated">{auth.isAuthenticated.toString()}</span>
      <span data-testid="configured">{auth.isConfigured.toString()}</span>
      <span data-testid="online">{auth.isOnline.toString()}</span>
      <span data-testid="user-email">{auth.user?.email || 'none'}</span>
      <span data-testid="error">{auth.error || 'none'}</span>
      <button onClick={() => auth.login('test@example.com', 'password').catch(() => {})}>Login</button>
      <button onClick={() => auth.register('test@example.com', 'password', 'Test').catch(() => {})}>Register</button>
      <button onClick={() => auth.logout().catch(() => {})}>Logout</button>
      <button onClick={() => auth.sendPasswordReset('test@example.com').catch(() => {})}>Reset</button>
      <button onClick={() => auth.clearError()}>Clear Error</button>
    </div>
  )
}

// ============================================================================
// Setup and Teardown
// ============================================================================

beforeEach(() => {
  vi.clearAllMocks()

  // Default mock implementations
  isSupabaseConfigured.mockReturnValue(true)
  getSession.mockResolvedValue(null)
  onAuthStateChange.mockResolvedValue(() => {}) // Returns unsubscribe function
  isMigrationCompleted.mockReturnValue(false)
  runMigration.mockResolvedValue({ success: true })
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ============================================================================
// Provider Tests
// ============================================================================

describe('AuthProvider', () => {
  describe('initialization', () => {
    it('renders children', async () => {
      render(
        <AuthProvider>
          <div data-testid="child">Child content</div>
        </AuthProvider>
      )

      expect(screen.getByTestId('child')).toBeInTheDocument()
    })

    it('sets loading to true initially', async () => {
      // Keep getSession pending
      getSession.mockImplementation(() => new Promise(() => {}))

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      expect(screen.getByTestId('loading').textContent).toBe('true')
    })

    it('sets loading to false after session check', async () => {
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })

    it('loads existing session on mount', async () => {
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
        expect(screen.getByTestId('user-email').textContent).toBe('test@example.com')
      })
    })

    it('handles session fetch error gracefully', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      getSession.mockRejectedValue(new Error('Network error'))

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      expect(consoleError).toHaveBeenCalledWith(
        'Failed to get initial session:',
        expect.any(Error)
      )

      consoleError.mockRestore()
    })
  })

  describe('when Supabase is not configured', () => {
    it('sets loading to false immediately', async () => {
      isSupabaseConfigured.mockReturnValue(false)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })

    it('does not fetch session', async () => {
      isSupabaseConfigured.mockReturnValue(false)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      expect(getSession).not.toHaveBeenCalled()
    })

    it('sets isConfigured to false', async () => {
      isSupabaseConfigured.mockReturnValue(false)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('configured').textContent).toBe('false')
      })
    })
  })

  describe('auth state changes', () => {
    it('subscribes to auth state changes', async () => {
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(onAuthStateChange).toHaveBeenCalled()
      })
    })

    it('updates user on SIGNED_IN event', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {} // Unsubscribe function
      })
      getSession.mockResolvedValue(null)
      isMigrationCompleted.mockReturnValue(true) // Skip migration

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Simulate sign in event
      await act(async () => {
        authCallback('SIGNED_IN', mockSession)
      })

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
        expect(screen.getByTestId('user-email').textContent).toBe('test@example.com')
      })
    })

    it('clears user on SIGNED_OUT event', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
      })

      // Simulate sign out event
      await act(async () => {
        authCallback('SIGNED_OUT', null)
      })

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('false')
        expect(screen.getByTestId('user-email').textContent).toBe('none')
      })
    })

    it('updates session on TOKEN_REFRESHED event', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
      })

      const newSession = { ...mockSession, access_token: 'new-token' }

      await act(async () => {
        authCallback('TOKEN_REFRESHED', newSession)
      })

      // Session should still be valid
      expect(screen.getByTestId('authenticated').textContent).toBe('true')
    })

    it('updates user on USER_UPDATED event', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('user-email').textContent).toBe('test@example.com')
      })

      const updatedSession = {
        ...mockSession,
        user: { ...mockUser, email: 'updated@example.com' }
      }

      await act(async () => {
        authCallback('USER_UPDATED', updatedSession)
      })

      await waitFor(() => {
        expect(screen.getByTestId('user-email').textContent).toBe('updated@example.com')
      })
    })

    it('runs migration on SIGNED_IN event', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(null)
      isMigrationCompleted.mockReturnValue(false)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        authCallback('SIGNED_IN', mockSession)
      })

      await waitFor(() => {
        expect(runMigration).toHaveBeenCalledWith('user-123')
      })
    })

    it('skips migration if already completed', async () => {
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(null)
      isMigrationCompleted.mockReturnValue(true)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        authCallback('SIGNED_IN', mockSession)
      })

      expect(runMigration).not.toHaveBeenCalled()
    })

    it('handles auth subscription setup error', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      onAuthStateChange.mockRejectedValue(new Error('Subscription error'))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          'Failed to setup auth subscription:',
          expect.any(Error)
        )
      })

      consoleError.mockRestore()
    })

    it('unsubscribes on unmount', async () => {
      const unsubscribe = vi.fn()
      onAuthStateChange.mockResolvedValue(unsubscribe)
      getSession.mockResolvedValue(null)

      const { unmount } = render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      unmount()

      // Wait for cleanup
      await waitFor(() => {
        expect(unsubscribe).toHaveBeenCalled()
      })
    })
  })

  describe('network status', () => {
    it('tracks online status', async () => {
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('online').textContent).toBe('true')
      })
    })

    it('updates on offline event', async () => {
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      act(() => {
        window.dispatchEvent(new Event('offline'))
      })

      expect(screen.getByTestId('online').textContent).toBe('false')
    })

    it('updates on online event', async () => {
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Go offline first
      act(() => {
        window.dispatchEvent(new Event('offline'))
      })

      expect(screen.getByTestId('online').textContent).toBe('false')

      // Go back online
      act(() => {
        window.dispatchEvent(new Event('online'))
      })

      expect(screen.getByTestId('online').textContent).toBe('true')
    })
  })

  describe('migration', () => {
    it('handles migration error gracefully', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      let authCallback
      onAuthStateChange.mockImplementation((callback) => {
        authCallback = callback
        return () => {}
      })
      getSession.mockResolvedValue(null)
      isMigrationCompleted.mockReturnValue(false)
      runMigration.mockRejectedValue(new Error('Migration failed'))

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await act(async () => {
        authCallback('SIGNED_IN', mockSession)
      })

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          'Migration error:',
          expect.any(Error)
        )
      })

      consoleError.mockRestore()
    })
  })
})

// ============================================================================
// Auth Actions Tests
// ============================================================================

describe('auth actions', () => {
  describe('login', () => {
    it('calls signIn with credentials', async () => {
      const user = userEvent.setup()
      signIn.mockResolvedValue(mockSession)
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Login'))

      expect(signIn).toHaveBeenCalledWith('test@example.com', 'password')
    })

    it('sets loading during login', async () => {
      const user = userEvent.setup()
      let resolveSignIn
      signIn.mockImplementation(() => new Promise(resolve => {
        resolveSignIn = () => resolve(mockSession)
      }))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      const loginPromise = user.click(screen.getByText('Login'))

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('true')
      })

      await act(async () => {
        resolveSignIn()
        await loginPromise
      })

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })
    })

    it('sets error on login failure', async () => {
      const user = userEvent.setup()
      signIn.mockRejectedValue(new Error('Invalid credentials'))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Login'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Invalid credentials')
      })
    })
  })

  describe('register', () => {
    it('calls signUp with credentials and display name', async () => {
      const user = userEvent.setup()
      signUp.mockResolvedValue(mockSession)
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Register'))

      expect(signUp).toHaveBeenCalledWith('test@example.com', 'password', 'Test')
    })

    it('sets error on registration failure', async () => {
      const user = userEvent.setup()
      signUp.mockRejectedValue(new Error('Email already exists'))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Register'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Email already exists')
      })
    })
  })

  describe('logout', () => {
    it('calls signOut', async () => {
      const user = userEvent.setup()
      signOut.mockResolvedValue()
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
      })

      await user.click(screen.getByText('Logout'))

      expect(signOut).toHaveBeenCalled()
    })

    it('clears user and session on logout', async () => {
      const user = userEvent.setup()
      signOut.mockResolvedValue()
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
      })

      await user.click(screen.getByText('Logout'))

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('false')
        expect(screen.getByTestId('user-email').textContent).toBe('none')
      })
    })

    it('sets error on logout failure', async () => {
      const user = userEvent.setup()
      signOut.mockRejectedValue(new Error('Logout failed'))
      getSession.mockResolvedValue(mockSession)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('authenticated').textContent).toBe('true')
      })

      await user.click(screen.getByText('Logout'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Logout failed')
      })
    })
  })

  describe('sendPasswordReset', () => {
    it('calls resetPassword with email', async () => {
      const user = userEvent.setup()
      resetPassword.mockResolvedValue({})
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Reset'))

      expect(resetPassword).toHaveBeenCalledWith('test@example.com')
    })

    it('sets error on reset failure', async () => {
      const user = userEvent.setup()
      resetPassword.mockRejectedValue(new Error('User not found'))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      await user.click(screen.getByText('Reset'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('User not found')
      })
    })
  })

  describe('clearError', () => {
    it('clears the error state', async () => {
      const user = userEvent.setup()
      signIn.mockRejectedValue(new Error('Login error'))
      getSession.mockResolvedValue(null)

      render(
        <AuthProvider>
          <TestConsumer />
        </AuthProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('loading').textContent).toBe('false')
      })

      // Trigger an error
      await user.click(screen.getByText('Login'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('Login error')
      })

      // Clear the error
      await user.click(screen.getByText('Clear Error'))

      await waitFor(() => {
        expect(screen.getByTestId('error').textContent).toBe('none')
      })
    })
  })
})

// ============================================================================
// useAuth Hook Tests
// ============================================================================

describe('useAuth', () => {
  it('throws error when used outside AuthProvider', () => {
    // Suppress console.error for this test
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    function InvalidConsumer() {
      useAuth()
      return null
    }

    expect(() => render(<InvalidConsumer />)).toThrow(
      'useAuth must be used within an AuthProvider'
    )

    consoleError.mockRestore()
  })

  it('returns auth context value', async () => {
    getSession.mockResolvedValue(mockSession)

    let contextValue
    function ContextCapture() {
      contextValue = useAuth()
      return null
    }

    render(
      <AuthProvider>
        <ContextCapture />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(contextValue).toBeDefined()
      expect(contextValue).toHaveProperty('user')
      expect(contextValue).toHaveProperty('session')
      expect(contextValue).toHaveProperty('loading')
      expect(contextValue).toHaveProperty('isOnline')
      expect(contextValue).toHaveProperty('error')
      expect(contextValue).toHaveProperty('migrationStatus')
      expect(contextValue).toHaveProperty('isAuthenticated')
      expect(contextValue).toHaveProperty('isConfigured')
      expect(contextValue).toHaveProperty('login')
      expect(contextValue).toHaveProperty('register')
      expect(contextValue).toHaveProperty('logout')
      expect(contextValue).toHaveProperty('sendPasswordReset')
      expect(contextValue).toHaveProperty('clearError')
    })
  })
})
