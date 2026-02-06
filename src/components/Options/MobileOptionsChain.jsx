import { RefreshCw } from 'lucide-react'
import SegmentedControl from '../common/SegmentedControl'
import ExpirationPills from './ExpirationPills'
import OptionStrikeCard from './OptionStrikeCard'

/**
 * MobileOptionsChain - Card-based options chain for mobile devices
 *
 * Replaces the table layout with touch-friendly expandable cards.
 * Features:
 * - Horizontal expiration pills
 * - Calls/Puts/Both toggle
 * - Expandable strike cards
 * - Touch-optimized interactions
 */
export default function MobileOptionsChain({
  symbol,
  underlyingPrice,
  expirationDates,
  selectedExpiration,
  onExpirationChange,
  chainData,
  chainView,
  onChainViewChange,
  onOptionSelect,
  selectedOptions,
  loading,
  viewOptions,
}) {
  return (
    <div className="mobile-options-chain">
      {/* Header */}
      <div className="mobile-chain-header">
        <div className="underlying-info">
          <span className="symbol">{symbol}</span>
          <span className="price">${underlyingPrice?.toFixed(2)}</span>
          {loading && <RefreshCw size={14} className="spinning" />}
        </div>

        {/* View Toggle */}
        <SegmentedControl
          options={viewOptions}
          value={chainView}
          onChange={onChainViewChange}
          size="sm"
          ariaLabel="Option type view"
        />
      </div>

      {/* Expiration Pills */}
      <ExpirationPills
        dates={expirationDates}
        selected={selectedExpiration}
        onChange={onExpirationChange}
        loading={loading}
      />

      {/* Strike Cards */}
      <div className="mobile-chain-cards">
        {chainData.map(strike => {
          const isATM = Math.abs(strike.strike - underlyingPrice) / underlyingPrice < 0.01
          const isCallSelected = selectedOptions.some(
            o => o.type === 'call' && o.strike === strike.strike
          )
          const isPutSelected = selectedOptions.some(
            o => o.type === 'put' && o.strike === strike.strike
          )

          return (
            <OptionStrikeCard
              key={strike.strike}
              strike={strike}
              view={chainView}
              onSelect={onOptionSelect}
              isCallSelected={isCallSelected}
              isPutSelected={isPutSelected}
              isATM={isATM}
              underlyingPrice={underlyingPrice}
            />
          )
        })}

        {chainData.length === 0 && (
          <div className="mobile-chain-empty">
            <p>No strikes available for selected filters</p>
          </div>
        )}
      </div>

      {/* Selected Options Summary */}
      {selectedOptions.length > 0 && (
        <div className="mobile-selected-summary">
          <span className="selected-count">
            {selectedOptions.length} option{selectedOptions.length > 1 ? 's' : ''} selected
          </span>
        </div>
      )}
    </div>
  )
}
