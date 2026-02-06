import { useEffect } from 'react'
import { Check, AlertCircle, Info, X } from 'lucide-react'

/**
 * Toast - Feedback notification component
 *
 * Shows temporary feedback messages for user actions.
 *
 * @param {Object} props
 * @param {string} props.message - Message to display
 * @param {string} [props.type='info'] - Type: 'success', 'error', 'warning', 'info'
 * @param {number} [props.duration=3000] - Auto-dismiss duration in ms
 * @param {function} props.onClose - Callback when toast closes
 * @param {boolean} [props.showClose=true] - Show close button
 */
export default function Toast({
  message,
  type = 'info',
  duration = 3000,
  onClose,
  showClose = true,
}) {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(onClose, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  const icons = {
    success: Check,
    error: AlertCircle,
    warning: AlertCircle,
    info: Info,
  }

  const Icon = icons[type] || icons.info

  return (
    <div className={`toast toast--${type}`} role="alert">
      <Icon size={18} className="toast-icon" />
      <span className="toast-message">{message}</span>
      {showClose && (
        <button className="toast-close" onClick={onClose} aria-label="Dismiss notification">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

/**
 * ToastContainer - Container for positioning toasts
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - Toast components
 * @param {string} [props.position='bottom-right'] - Position on screen
 */
export function ToastContainer({ children, position = 'bottom-right' }) {
  return <div className={`toast-container toast-container--${position}`}>{children}</div>
}
