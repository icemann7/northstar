import { useState } from 'react'
import { ChevronDown, ChevronUp, Plus, TrendingUp, TrendingDown } from 'lucide-react'

/**
 * OptionStrikeCard - Mobile-friendly expandable strike card
 *
 * Replaces table rows on mobile with touch-friendly cards.
 * Shows summary in header, full details when expanded.
 *
 * @param {Object} props
 * @param {Object} props.strike - Strike row data
 * @param {string} props.view - 'calls' | 'puts' | 'both'
 * @param {function} props.onSelect - Callback when option is selected
 * @param {boolean} props.isCallSelected - Whether call is currently selected
 * @param {boolean} props.isPutSelected - Whether put is currently selected
 * @param {boolean} props.isATM - Whether this is the at-the-money strike
 * @param {number} props.underlyingPrice - Current underlying price
 */
export default function OptionStrikeCard({
  strike,
  view,
  onSelect,
  isCallSelected = false,
  isPutSelected = false,
  isATM = false,
  underlyingPrice: _underlyingPrice,
}) {
  const [expanded, setExpanded] = useState(false)

  const formatPrice = price => {
    if (price === null || price === undefined) return '-'
    return price.toFixed(2)
  }

  const formatVolume = vol => {
    if (!vol) return '-'
    if (vol >= 1000) return `${(vol / 1000).toFixed(1)}K`
    return vol.toString()
  }

  const handleCardClick = () => {
    setExpanded(!expanded)
  }

  const handleOptionSelect = (e, type) => {
    e.stopPropagation()
    onSelect(type, strike.strike, strike)
  }

  const showCalls = view === 'calls'
  const showPuts = view === 'puts'

  return (
    <div
      className={`option-strike-card ${isATM ? 'atm' : ''} ${expanded ? 'expanded' : ''}`}
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') handleCardClick()
      }}
    >
      {/* Card Header - Always visible */}
      <div className="strike-card-header">
        <div className="strike-info">
          <span className="strike-price">${strike.strike.toFixed(2)}</span>
          {isATM && <span className="atm-badge">ATM</span>}
        </div>

        <div className="strike-card-summary">
          {/* Call summary */}
          {showCalls && (
            <div
              className={`option-summary call ${strike.callITM ? 'itm' : ''} ${isCallSelected ? 'selected' : ''}`}
            >
              <TrendingUp size={12} />
              <span className="premium">${formatPrice(strike.callLast)}</span>
              <span className="delta">Δ {strike.callGreeks?.delta?.toFixed(2) || '-'}</span>
            </div>
          )}

          {/* Put summary */}
          {showPuts && (
            <div
              className={`option-summary put ${strike.putITM ? 'itm' : ''} ${isPutSelected ? 'selected' : ''}`}
            >
              <TrendingDown size={12} />
              <span className="premium">${formatPrice(strike.putLast)}</span>
              <span className="delta">Δ {strike.putGreeks?.delta?.toFixed(2) || '-'}</span>
            </div>
          )}
        </div>

        <div className="expand-icon">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="strike-card-details">
          {/* Call Details */}
          {showCalls && (
            <div className={`option-details call ${strike.callITM ? 'itm' : ''}`}>
              <div className="option-details-header">
                <TrendingUp size={14} />
                <span>CALL</span>
                <button
                  className={`select-btn ${isCallSelected ? 'selected' : ''}`}
                  onClick={e => handleOptionSelect(e, 'call')}
                >
                  <Plus size={14} />
                  {isCallSelected ? 'Selected' : 'Add'}
                </button>
              </div>

              <div className="option-details-grid">
                <div className="detail-item">
                  <span className="label">Bid</span>
                  <span className="value">${formatPrice(strike.callBid)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Ask</span>
                  <span className="value">${formatPrice(strike.callAsk)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Last</span>
                  <span className="value">${formatPrice(strike.callLast)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Vol</span>
                  <span className="value">{formatVolume(strike.callVolume)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">OI</span>
                  <span className="value">{formatVolume(strike.callOpenInt)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">IV</span>
                  <span className="value">{((strike.callIV || 0.3) * 100).toFixed(1)}%</span>
                </div>
              </div>

              <div className="greeks-row">
                <span>Δ {strike.callGreeks?.delta?.toFixed(3) || '-'}</span>
                <span>Γ {strike.callGreeks?.gamma?.toFixed(4) || '-'}</span>
                <span>Θ {strike.callGreeks?.theta?.toFixed(3) || '-'}</span>
                <span>V {strike.callGreeks?.vega?.toFixed(3) || '-'}</span>
              </div>
            </div>
          )}

          {/* Put Details */}
          {showPuts && (
            <div className={`option-details put ${strike.putITM ? 'itm' : ''}`}>
              <div className="option-details-header">
                <TrendingDown size={14} />
                <span>PUT</span>
                <button
                  className={`select-btn ${isPutSelected ? 'selected' : ''}`}
                  onClick={e => handleOptionSelect(e, 'put')}
                >
                  <Plus size={14} />
                  {isPutSelected ? 'Selected' : 'Add'}
                </button>
              </div>

              <div className="option-details-grid">
                <div className="detail-item">
                  <span className="label">Bid</span>
                  <span className="value">${formatPrice(strike.putBid)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Ask</span>
                  <span className="value">${formatPrice(strike.putAsk)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Last</span>
                  <span className="value">${formatPrice(strike.putLast)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Vol</span>
                  <span className="value">{formatVolume(strike.putVolume)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">OI</span>
                  <span className="value">{formatVolume(strike.putOpenInt)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">IV</span>
                  <span className="value">{((strike.putIV || 0.3) * 100).toFixed(1)}%</span>
                </div>
              </div>

              <div className="greeks-row">
                <span>Δ {strike.putGreeks?.delta?.toFixed(3) || '-'}</span>
                <span>Γ {strike.putGreeks?.gamma?.toFixed(4) || '-'}</span>
                <span>Θ {strike.putGreeks?.theta?.toFixed(3) || '-'}</span>
                <span>V {strike.putGreeks?.vega?.toFixed(3) || '-'}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
