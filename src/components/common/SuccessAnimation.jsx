import { useState, useEffect } from 'react'
import { CheckCircle } from 'lucide-react'

/**
 * SuccessAnimation - Brief celebration overlay when an action completes
 * Shows a green checkmark with expanding ring, then fades out
 *
 * @param {boolean} show - Whether to trigger the animation
 * @param {string} [message='Backtest Complete'] - Message to display
 * @param {number} [duration=2000] - Total display time in ms
 * @param {function} [onComplete] - Callback when animation finishes
 */
export default function SuccessAnimation({
  show,
  message = 'Backtest Complete',
  duration = 2000,
  onComplete,
}) {
  const [visible, setVisible] = useState(false)
  const [fading, setFading] = useState(false)

  useEffect(() => {
    if (!show) return

    setVisible(true)
    setFading(false)

    // Start fade after most of the duration
    const fadeTimer = setTimeout(() => setFading(true), duration - 500)

    // Remove after full duration
    const hideTimer = setTimeout(() => {
      setVisible(false)
      setFading(false)
      onComplete?.()
    }, duration)

    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(hideTimer)
    }
  }, [show, duration, onComplete])

  if (!visible) return null

  return (
    <div
      className={`success-animation-overlay ${fading ? 'fading' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="success-animation-content">
        <div className="success-ring" />
        <CheckCircle className="success-icon" size={48} />
        <span className="success-message">{message}</span>
      </div>
    </div>
  )
}
