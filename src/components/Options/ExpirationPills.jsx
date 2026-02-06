import { useRef, useEffect } from 'react'
import { Calendar } from 'lucide-react'

/**
 * ExpirationPills - Horizontal scrollable expiration date selector
 *
 * Robinhood-style pill buttons for selecting option expiration dates.
 * Features:
 * - Horizontal scroll with touch support
 * - Auto-scroll selected pill into view
 * - Days-to-expiration (DTE) badge
 * - Scroll snap for smooth navigation
 *
 * @param {Object} props
 * @param {Array} props.dates - Array of expiration date strings (YYYY-MM-DD)
 * @param {string} props.selected - Currently selected date
 * @param {function} props.onChange - Callback when date changes
 * @param {boolean} [props.loading] - Show loading state
 */
export default function ExpirationPills({ dates = [], selected, onChange, loading = false }) {
  const containerRef = useRef(null)
  const selectedRef = useRef(null)

  // Auto-scroll selected pill into view
  useEffect(() => {
    if (selectedRef.current && containerRef.current) {
      const container = containerRef.current
      const pill = selectedRef.current

      const containerRect = container.getBoundingClientRect()
      const pillRect = pill.getBoundingClientRect()

      // Check if pill is out of view
      if (pillRect.left < containerRect.left || pillRect.right > containerRect.right) {
        pill.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        })
      }
    }
  }, [selected])

  /**
   * Calculate days to expiration
   */
  const getDTE = dateStr => {
    const expDate = new Date(dateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    expDate.setHours(0, 0, 0, 0)

    const diffTime = expDate - today
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    return diffDays
  }

  /**
   * Format date for display
   */
  const formatDate = dateStr => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }

  /**
   * Get DTE badge text
   */
  const getDTEBadge = dte => {
    if (dte < 0) return 'Exp'
    if (dte === 0) return '0d'
    if (dte === 1) return '1d'
    if (dte < 7) return `${dte}d`
    if (dte < 30) return `${Math.floor(dte / 7)}w`
    return `${Math.floor(dte / 30)}m`
  }

  /**
   * Get DTE color class
   */
  const getDTEClass = dte => {
    if (dte < 0) return 'expired'
    if (dte <= 7) return 'soon'
    if (dte <= 30) return 'near'
    return 'far'
  }

  if (!dates.length) {
    return (
      <div className="expiration-pills-empty">
        <Calendar size={16} />
        <span>No expirations available</span>
      </div>
    )
  }

  return (
    <div className="expiration-pills-wrapper">
      <div
        ref={containerRef}
        className={`expiration-pills ${loading ? 'loading' : ''}`}
        role="listbox"
        aria-label="Select expiration date"
      >
        {dates.map(date => {
          const isSelected = date === selected
          const dte = getDTE(date)
          const dteClass = getDTEClass(dte)

          return (
            <button
              key={date}
              ref={isSelected ? selectedRef : null}
              className={`expiration-pill ${isSelected ? 'active' : ''} ${dteClass}`}
              role="option"
              aria-selected={isSelected}
              onClick={() => onChange(date)}
            >
              <span className="pill-date">{formatDate(date)}</span>
              <span className={`pill-dte ${dteClass}`}>{getDTEBadge(dte)}</span>
            </button>
          )
        })}
      </div>

      {/* Fade indicators for scroll affordance */}
      <div className="expiration-pills-fade expiration-pills-fade--left" />
      <div className="expiration-pills-fade expiration-pills-fade--right" />
    </div>
  )
}
