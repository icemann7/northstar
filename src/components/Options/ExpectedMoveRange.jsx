import { useMemo } from 'react'
import { TrendingUp, TrendingDown, Target } from 'lucide-react'

/**
 * ExpectedMoveRange - IV-based expected price move visualization
 *
 * Shows the expected price range based on implied volatility,
 * using 1 standard deviation (68% probability).
 *
 * Formula: Expected Move = Price × IV × √(DTE/365)
 *
 * @param {Object} props
 * @param {number} props.currentPrice - Current underlying price
 * @param {number} props.iv - Implied volatility (decimal, e.g., 0.30 for 30%)
 * @param {number} props.daysToExpiration - Days until expiration
 * @param {boolean} [props.showTwoSD=false] - Also show 2 standard deviation range
 */
export default function ExpectedMoveRange({
  currentPrice,
  iv,
  daysToExpiration,
  showTwoSD = false,
}) {
  const ranges = useMemo(() => {
    if (!currentPrice || !iv || !daysToExpiration) return null

    const sqrtT = Math.sqrt(daysToExpiration / 365)
    const move1SD = currentPrice * iv * sqrtT
    const move2SD = move1SD * 2

    return {
      lower1SD: currentPrice - move1SD,
      upper1SD: currentPrice + move1SD,
      move1SD,
      lower2SD: currentPrice - move2SD,
      upper2SD: currentPrice + move2SD,
      move2SD,
      movePercent1SD: (move1SD / currentPrice) * 100,
      movePercent2SD: (move2SD / currentPrice) * 100,
    }
  }, [currentPrice, iv, daysToExpiration])

  if (!ranges) {
    return null
  }

  // Calculate position of current price on the range bar (0-100%)
  const getBarPosition = price => {
    const min = showTwoSD ? ranges.lower2SD : ranges.lower1SD
    const max = showTwoSD ? ranges.upper2SD : ranges.upper1SD
    return ((price - min) / (max - min)) * 100
  }

  const currentPosition = getBarPosition(currentPrice)
  const lower1SDPosition = showTwoSD ? getBarPosition(ranges.lower1SD) : 0
  const upper1SDPosition = showTwoSD ? getBarPosition(ranges.upper1SD) : 100

  return (
    <div className="expected-move-range">
      <div className="expected-move-header">
        <div className="header-title">
          <Target size={16} />
          <span>Expected Move by Expiration</span>
        </div>
        <div className="header-stats">
          <span className="probability-badge">68% probability</span>
          <span className="iv-badge">IV: {(iv * 100).toFixed(1)}%</span>
        </div>
      </div>

      {/* Range Visualization */}
      <div className="expected-move-visual">
        <div className="range-labels">
          <div className="range-label lower">
            <TrendingDown size={12} />
            <span className="price">${ranges.lower1SD.toFixed(2)}</span>
            <span className="percent">-{ranges.movePercent1SD.toFixed(1)}%</span>
          </div>

          <div className="range-label current">
            <span className="price">${currentPrice.toFixed(2)}</span>
            <span className="label">Current</span>
          </div>

          <div className="range-label upper">
            <TrendingUp size={12} />
            <span className="price">${ranges.upper1SD.toFixed(2)}</span>
            <span className="percent">+{ranges.movePercent1SD.toFixed(1)}%</span>
          </div>
        </div>

        <div className="range-bar-container">
          {/* 2SD zone (outer) */}
          {showTwoSD && <div className="range-zone zone-2sd" />}

          {/* 1SD zone (inner) */}
          <div
            className="range-zone zone-1sd"
            style={{
              left: `${lower1SDPosition}%`,
              width: `${upper1SDPosition - lower1SDPosition}%`,
            }}
          />

          {/* Current price marker */}
          <div className="current-marker" style={{ left: `${currentPosition}%` }}>
            <div className="marker-line" />
            <div className="marker-dot" />
          </div>

          {/* Zone labels */}
          {showTwoSD && (
            <>
              <span
                className="zone-label"
                style={{ left: `${getBarPosition(ranges.lower2SD) + 2}%` }}
              >
                95%
              </span>
              <span
                className="zone-label"
                style={{ right: `${100 - getBarPosition(ranges.upper2SD) + 2}%` }}
              >
                95%
              </span>
            </>
          )}
        </div>

        {/* Move amounts */}
        <div className="move-amounts">
          <div className="move-amount">
            <span className="label">1σ Move</span>
            <span className="value">±${ranges.move1SD.toFixed(2)}</span>
          </div>
          {showTwoSD && (
            <div className="move-amount">
              <span className="label">2σ Move</span>
              <span className="value">±${ranges.move2SD.toFixed(2)}</span>
            </div>
          )}
          <div className="move-amount">
            <span className="label">DTE</span>
            <span className="value">{daysToExpiration} days</span>
          </div>
        </div>
      </div>
    </div>
  )
}
