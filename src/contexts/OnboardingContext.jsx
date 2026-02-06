/**
 * Onboarding Context
 *
 * Manages guided tours and onboarding state.
 * Persists completion status to user preferences.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import { TOURS, GETTING_STARTED_CHECKLIST } from '../data/onboardingTours'
import { getProfile, updateProfile as updateUserProfile } from '../services/supabase/profiles'

/**
 * Default onboarding state
 */
const DEFAULT_ONBOARDING_STATE = {
  completedAt: null,
  skippedAt: null,
  completedTours: [],
  completedChecklist: [],
  hasSeenWelcome: false,
}

/**
 * Context value shape
 */
const OnboardingContext = createContext({
  // Tour state
  activeTour: null,
  tourSteps: [],
  currentStepIndex: 0,
  isTourActive: false,

  // Checklist state
  checklistItems: [],
  completedChecklist: [],

  // Status
  isNewUser: true,
  hasCompletedOnboarding: false,
  hasSeenWelcome: false,

  // Actions
  startTour: () => {},
  endTour: () => {},
  completeTour: () => {},
  skipTour: () => {},
  setStepIndex: () => {},
  completeChecklistItem: () => {},
  markWelcomeSeen: () => {},
  resetOnboarding: () => {},
})

/**
 * LocalStorage key for onboarding state (fallback when not logged in)
 */
const ONBOARDING_STORAGE_KEY = 'northstar_onboarding'

/**
 * Get onboarding state from localStorage
 */
function getStoredState() {
  try {
    const stored = localStorage.getItem(ONBOARDING_STORAGE_KEY)
    return stored
      ? { ...DEFAULT_ONBOARDING_STATE, ...JSON.parse(stored) }
      : DEFAULT_ONBOARDING_STATE
  } catch {
    return DEFAULT_ONBOARDING_STATE
  }
}

/**
 * Save onboarding state to localStorage
 */
function saveStoredState(state) {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state))
  } catch (e) {
    console.warn('Failed to save onboarding state:', e)
  }
}

/**
 * Onboarding Provider Component
 */
export function OnboardingProvider({ children }) {
  const { user, isAuthenticated } = useAuth()

  // Profile state (loaded separately to avoid hook issues)
  const [profile, setProfile] = useState(null)

  // Tour state
  const [activeTour, setActiveTour] = useState(null)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)

  // Onboarding state (loaded from profile preferences or localStorage)
  const [onboardingState, setOnboardingState] = useState(DEFAULT_ONBOARDING_STATE)

  // Load profile when authenticated
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      getProfile(user.id)
        .then(setProfile)
        .catch(err => console.warn('Failed to load profile for onboarding:', err))
    } else {
      setProfile(null)
    }
  }, [isAuthenticated, user?.id])

  // Load state from profile preferences or localStorage
  useEffect(() => {
    if (isAuthenticated && profile?.preferences?.onboarding) {
      setOnboardingState({
        ...DEFAULT_ONBOARDING_STATE,
        ...profile.preferences.onboarding,
      })
    } else {
      setOnboardingState(getStoredState())
    }
  }, [isAuthenticated, profile?.preferences?.onboarding])

  /**
   * Update profile preferences
   */
  const updateProfilePreferences = useCallback(
    async onboardingUpdates => {
      if (!isAuthenticated || !user?.id) return

      try {
        await updateUserProfile(user.id, {
          preferences: {
            ...(profile?.preferences || {}),
            onboarding: onboardingUpdates,
          },
        })
        // Update local profile state
        setProfile(prev => ({
          ...prev,
          preferences: {
            ...(prev?.preferences || {}),
            onboarding: onboardingUpdates,
          },
        }))
      } catch (e) {
        console.warn('Failed to persist onboarding state to profile:', e)
      }
    },
    [isAuthenticated, user?.id, profile?.preferences]
  )

  /**
   * Persist onboarding state
   */
  const persistState = useCallback(
    async newState => {
      const updatedState = { ...onboardingState, ...newState }
      setOnboardingState(updatedState)

      // Save to localStorage (always, as fallback)
      saveStoredState(updatedState)

      // Save to profile if authenticated
      await updateProfilePreferences(updatedState)
    },
    [onboardingState, updateProfilePreferences]
  )

  /**
   * Start a tour
   */
  const startTour = useCallback(tourId => {
    const tour = TOURS[tourId]
    if (!tour) {
      console.warn(`Tour not found: ${tourId}`)
      return
    }

    setActiveTour(tour)
    setCurrentStepIndex(0)
  }, [])

  /**
   * End current tour without marking complete
   */
  const endTour = useCallback(() => {
    setActiveTour(null)
    setCurrentStepIndex(0)
  }, [])

  /**
   * Complete current tour
   */
  const completeTour = useCallback(
    async (tourId = activeTour?.id) => {
      if (!tourId) return

      const completedTours = [...new Set([...onboardingState.completedTours, tourId])]

      // Build the full update atomically to avoid race condition
      // from sequential persistState calls with stale closures
      const update = { completedTours }

      const checklistItem = GETTING_STARTED_CHECKLIST.find(item => item.tourId === tourId)
      if (checklistItem && !onboardingState.completedChecklist.includes(checklistItem.id)) {
        update.completedChecklist = [...onboardingState.completedChecklist, checklistItem.id]
      }

      await persistState(update)
      endTour()
    },
    [activeTour, onboardingState, persistState, endTour]
  )

  /**
   * Skip current tour
   */
  const skipTour = useCallback(async () => {
    await persistState({
      skippedAt: new Date().toISOString(),
    })
    endTour()
  }, [persistState, endTour])

  /**
   * Update current step index
   */
  const setStepIndex = useCallback(index => {
    setCurrentStepIndex(index)
  }, [])

  /**
   * Complete a checklist item
   */
  const completeChecklistItem = useCallback(
    async itemId => {
      if (onboardingState.completedChecklist.includes(itemId)) return

      const completedChecklist = [...onboardingState.completedChecklist, itemId]

      // Check if all items completed
      const allCompleted = GETTING_STARTED_CHECKLIST.every(item =>
        completedChecklist.includes(item.id)
      )

      await persistState({
        completedChecklist,
        completedAt: allCompleted ? new Date().toISOString() : onboardingState.completedAt,
      })
    },
    [onboardingState, persistState]
  )

  /**
   * Mark welcome modal as seen
   */
  const markWelcomeSeen = useCallback(async () => {
    await persistState({
      hasSeenWelcome: true,
    })
  }, [persistState])

  /**
   * Reset onboarding (for testing)
   */
  const resetOnboarding = useCallback(async () => {
    await persistState(DEFAULT_ONBOARDING_STATE)
    localStorage.removeItem(ONBOARDING_STORAGE_KEY)
  }, [persistState])

  // Computed values
  const isTourActive = activeTour !== null
  const tourSteps = activeTour?.steps || []
  const isNewUser = !onboardingState.hasSeenWelcome && !onboardingState.completedAt
  const hasCompletedOnboarding = !!onboardingState.completedAt
  const hasSeenWelcome = onboardingState.hasSeenWelcome

  // Checklist with completion status
  const checklistItems = GETTING_STARTED_CHECKLIST.map(item => ({
    ...item,
    completed: onboardingState.completedChecklist.includes(item.id),
  }))

  const value = {
    // Tour state
    activeTour,
    tourSteps,
    currentStepIndex,
    isTourActive,

    // Checklist state
    checklistItems,
    completedChecklist: onboardingState.completedChecklist,

    // Status
    isNewUser,
    hasCompletedOnboarding,
    hasSeenWelcome,
    completedTours: onboardingState.completedTours,

    // Actions
    startTour,
    endTour,
    completeTour,
    skipTour,
    setStepIndex,
    completeChecklistItem,
    markWelcomeSeen,
    resetOnboarding,
  }

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
}

/**
 * Hook to access onboarding context
 */
export function useOnboarding() {
  const context = useContext(OnboardingContext)
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider')
  }
  return context
}
