/**
 * NORTHSTAR Custom Wordmark
 *
 * All-caps "NORTHSTAR" in high-contrast white with tight institutional tracking.
 * A micro-thin gradient accent sits above the "N" — a compass north indicator
 * that gives the wordmark a proprietary detail without cluttering the type.
 *
 * The icon carries the brand gradient; the wordmark stays clean and neutral.
 * This separation creates clear hierarchy: color icon + white type.
 */
import { memo, useId } from 'react'

const NorthstarWordmark = memo(function NorthstarWordmark({ height = 14, className = '' }) {
  const uid = useId()
  const accentId = `ns-wm-accent${uid}`

  // viewBox: 130 wide × 18 tall (text + tiny accent above)
  const width = (height / 18) * 130

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 130 18"
      width={width}
      height={height}
      className={className}
      aria-label="Northstar"
      role="img"
    >
      <defs>
        {/* North-accent gradient: brand blue → purple */}
        <linearGradient id={accentId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#58a6ff" />
          <stop offset="100%" stopColor="#a371f7" />
        </linearGradient>
      </defs>

      {/* Compass north indicator — thin accent line above the "N" */}
      <line
        x1="1"
        y1="1"
        x2="14"
        y2="1"
        stroke={`url(#${accentId})`}
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Wordmark: all caps, tight tracking, high-contrast white */}
      <text
        x="0"
        y="14.5"
        fontFamily="'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="600"
        fontSize="14"
        letterSpacing="1.4"
        fill="#e6edf3"
      >
        NORTHSTAR
      </text>
    </svg>
  )
})

export default NorthstarWordmark
