import { useState, useEffect, useCallback } from 'react'

/**
 * Responsive breakpoints matching CSS media queries
 */
export const breakpoints = {
  xs: 0,      // Extra small (phones portrait)
  sm: 480,    // Small (phones landscape)
  md: 768,    // Medium (tablets)
  lg: 1024,   // Large (desktops)
  xl: 1280,   // Extra large (large desktops)
  '2xl': 1536 // 2X large (wide screens)
}

/**
 * Hook to detect current breakpoint and screen size
 * @returns {Object} Responsive utilities
 */
export function useResponsive() {
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768
  })

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight
      })
    }

    window.addEventListener('resize', handleResize)
    handleResize() // Initial call

    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const getCurrentBreakpoint = useCallback(() => {
    const { width } = windowSize
    if (width >= breakpoints['2xl']) return '2xl'
    if (width >= breakpoints.xl) return 'xl'
    if (width >= breakpoints.lg) return 'lg'
    if (width >= breakpoints.md) return 'md'
    if (width >= breakpoints.sm) return 'sm'
    return 'xs'
  }, [windowSize])

  const breakpoint = getCurrentBreakpoint()

  return {
    // Current window size
    width: windowSize.width,
    height: windowSize.height,

    // Current breakpoint name
    breakpoint,

    // Boolean helpers
    isMobile: windowSize.width < breakpoints.md,
    isTablet: windowSize.width >= breakpoints.md && windowSize.width < breakpoints.lg,
    isDesktop: windowSize.width >= breakpoints.lg,

    // Specific breakpoint checks
    isXs: breakpoint === 'xs',
    isSm: breakpoint === 'sm',
    isMd: breakpoint === 'md',
    isLg: breakpoint === 'lg',
    isXl: breakpoint === 'xl',
    is2xl: breakpoint === '2xl',

    // Min/max width helpers
    isMinWidth: (bp) => windowSize.width >= breakpoints[bp],
    isMaxWidth: (bp) => windowSize.width < breakpoints[bp],

    // Orientation
    isLandscape: windowSize.width > windowSize.height,
    isPortrait: windowSize.width <= windowSize.height
  }
}

/**
 * Hook to detect if app is running as installed PWA
 * @returns {boolean}
 */
export function useIsPWA() {
  const [isPWA, setIsPWA] = useState(false)

  useEffect(() => {
    // Check if running in standalone mode (installed PWA)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isInWebAppiOS = window.navigator.standalone === true

    setIsPWA(isStandalone || isInWebAppiOS)
  }, [])

  return isPWA
}

/**
 * Hook to detect online/offline status
 * @returns {Object} Online status and handlers
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return { isOnline, isOffline: !isOnline }
}

/**
 * Hook to handle touch interactions
 * @returns {Object} Touch state and handlers
 */
export function useTouchInteraction() {
  const [isTouchDevice, setIsTouchDevice] = useState(false)

  useEffect(() => {
    const checkTouch = () => {
      setIsTouchDevice(
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches
      )
    }

    checkTouch()

    // Re-check on resize (some devices change capabilities)
    window.addEventListener('resize', checkTouch)
    return () => window.removeEventListener('resize', checkTouch)
  }, [])

  return { isTouchDevice }
}

/**
 * Hook to detect safe area insets (for notched phones)
 * @returns {Object} Safe area insets
 */
export function useSafeArea() {
  const [safeArea, setSafeArea] = useState({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  })

  useEffect(() => {
    const updateSafeArea = () => {
      const style = getComputedStyle(document.documentElement)
      setSafeArea({
        top: parseInt(style.getPropertyValue('--sat') || '0', 10),
        right: parseInt(style.getPropertyValue('--sar') || '0', 10),
        bottom: parseInt(style.getPropertyValue('--sab') || '0', 10),
        left: parseInt(style.getPropertyValue('--sal') || '0', 10)
      })
    }

    // Set CSS variables for safe area insets
    const setCSSVariables = () => {
      const root = document.documentElement
      root.style.setProperty('--sat', 'env(safe-area-inset-top, 0px)')
      root.style.setProperty('--sar', 'env(safe-area-inset-right, 0px)')
      root.style.setProperty('--sab', 'env(safe-area-inset-bottom, 0px)')
      root.style.setProperty('--sal', 'env(safe-area-inset-left, 0px)')
    }

    setCSSVariables()
    updateSafeArea()

    window.addEventListener('resize', updateSafeArea)
    return () => window.removeEventListener('resize', updateSafeArea)
  }, [])

  return safeArea
}

/**
 * Hook to handle pull-to-refresh functionality
 * @param {Function} onRefresh - Callback when refresh is triggered
 * @param {Object} options - Configuration options
 * @returns {Object} Pull-to-refresh state
 */
export function usePullToRefresh(onRefresh, options = {}) {
  const { threshold = 80, disabled = false } = options
  const [isPulling, setIsPulling] = useState(false)
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  useEffect(() => {
    if (disabled) return

    let startY = 0
    let currentY = 0

    const handleTouchStart = (e) => {
      // Only activate at top of page
      if (window.scrollY > 0) return
      startY = e.touches[0].pageY
      setIsPulling(true)
    }

    const handleTouchMove = (e) => {
      if (!isPulling) return
      currentY = e.touches[0].pageY
      const distance = Math.max(0, currentY - startY)

      if (distance > 0 && window.scrollY === 0) {
        e.preventDefault()
        // Apply resistance
        setPullDistance(Math.min(distance * 0.5, threshold * 1.5))
      }
    }

    const handleTouchEnd = async () => {
      if (pullDistance >= threshold && !isRefreshing) {
        setIsRefreshing(true)
        try {
          await onRefresh?.()
        } finally {
          setIsRefreshing(false)
        }
      }
      setIsPulling(false)
      setPullDistance(0)
    }

    document.addEventListener('touchstart', handleTouchStart, { passive: true })
    document.addEventListener('touchmove', handleTouchMove, { passive: false })
    document.addEventListener('touchend', handleTouchEnd)

    return () => {
      document.removeEventListener('touchstart', handleTouchStart)
      document.removeEventListener('touchmove', handleTouchMove)
      document.removeEventListener('touchend', handleTouchEnd)
    }
  }, [disabled, isPulling, pullDistance, threshold, isRefreshing, onRefresh])

  return {
    isPulling,
    pullDistance,
    isRefreshing,
    isReady: pullDistance >= threshold
  }
}

export default useResponsive
