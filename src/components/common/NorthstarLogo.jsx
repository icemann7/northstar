/**
 * NORTHSTAR Compass-Rose Logo Mark
 *
 * Four-point compass star with elongated north ray and
 * optional negative-space chevron (upward arrow cutout).
 *
 * Variants:
 *   'white'    — solid white, for use on gradient backgrounds (sidebar, favicon)
 *   'gradient' — blue-to-purple gradient fill, for use on dark backgrounds
 *   'mono'     — single color (#e6edf3), for dark-surface monochrome use
 */
import { memo, useId } from 'react'

const STAR_PATH =
  'M32 6 L36 18 L38 28 L50 32 L38 36 L36 40 L32 48 L28 40 L26 36 L14 32 L26 28 L28 18 Z'

const CHEVRON_PATH = 'M32 26 L28 32 L36 32 Z'

const COMBINED_PATH = `${STAR_PATH} ${CHEVRON_PATH}`

const NorthstarLogo = memo(function NorthstarLogo({
  size = 32,
  variant = 'white',
  className = '',
  showChevron,
}) {
  const uid = useId()
  // Auto-determine chevron visibility: show at 48px+ unless explicitly overridden
  const chevron = showChevron !== undefined ? showChevron : size >= 48

  const path = chevron ? COMBINED_PATH : STAR_PATH
  const fillRule = chevron ? 'evenodd' : undefined

  const gradientId = `northstar-grad${uid}`

  const fill =
    variant === 'gradient' ? `url(#${gradientId})` : variant === 'mono' ? '#e6edf3' : '#ffffff'

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      {variant === 'gradient' && (
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#58a6ff" />
            <stop offset="100%" stopColor="#a371f7" />
          </linearGradient>
        </defs>
      )}
      <path d={path} fill={fill} fillRule={fillRule} />
    </svg>
  )
})

export default NorthstarLogo
