import { useState, useEffect, useRef } from 'react'

/**
 * useAnimatedNumber - Smoothly animates a number from 0 to target value
 * Uses requestAnimationFrame for smooth 60fps animation
 *
 * @param {number} target - The target number to animate to
 * @param {Object} options
 * @param {number} [options.duration=800] - Animation duration in ms
 * @param {boolean} [options.enabled=true] - Whether to animate (false = show immediately)
 * @param {number} [options.decimals=2] - Decimal places to track
 * @returns {number} The current animated value
 */
export function useAnimatedNumber(target, { duration = 800, enabled = true, decimals = 2 } = {}) {
  const [value, setValue] = useState(enabled ? 0 : target)
  const prevTarget = useRef(null) // null signals first mount
  const frameRef = useRef(null)
  const startTimeRef = useRef(null)
  const startValueRef = useRef(0)

  useEffect(() => {
    if (!enabled) {
      prevTarget.current = target
      setValue(target)
      return
    }

    // Skip if target hasn't changed (but not on first mount)
    if (prevTarget.current !== null && target === prevTarget.current) {
      return
    }

    // Cancel any running animation
    if (frameRef.current) cancelAnimationFrame(frameRef.current)

    startValueRef.current = value
    startTimeRef.current = null
    prevTarget.current = target

    const easeOutCubic = t => 1 - Math.pow(1 - t, 3)

    const animate = timestamp => {
      if (!startTimeRef.current) startTimeRef.current = timestamp
      const elapsed = timestamp - startTimeRef.current
      const progress = Math.min(elapsed / duration, 1)
      const easedProgress = easeOutCubic(progress)

      const current = startValueRef.current + (target - startValueRef.current) * easedProgress
      const factor = Math.pow(10, decimals)
      setValue(Math.round(current * factor) / factor)

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate)
      } else {
        setValue(target)
      }
    }

    frameRef.current = requestAnimationFrame(animate)

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        setValue(target)
      }
    }
  }, [target, duration, enabled, decimals]) // eslint-disable-line react-hooks/exhaustive-deps

  return value
}
