import { useState, useCallback } from 'react'
import { Sparkles, ArrowRight, X } from 'lucide-react'
import { parseBacktestInput } from '../../../services/backtest/nlParser'

/**
 * NLInput - Natural language backtest configuration input
 */
export function NLInput({ actions }) {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [applied, setApplied] = useState(false)

  const handleParse = useCallback(() => {
    if (!text.trim()) return
    const parsed = parseBacktestInput(text)
    setResult(parsed)
    setApplied(false)
  }, [text])

  const handleApply = useCallback(() => {
    if (!result) return

    if (result.assetClass) actions.setAssetClass(result.assetClass)
    if (result.symbols.length > 0) actions.setSelectedSymbols(result.symbols)
    if (result.strategy) actions.setStrategy(result.strategy)
    if (result.startDate) actions.setStartDate(result.startDate)
    if (result.endDate) actions.setEndDate(result.endDate)
    if (result.capital) actions.setCapital(result.capital)

    setApplied(true)
    setTimeout(() => {
      setApplied(false)
      setResult(null)
      setText('')
    }, 2000)
  }, [result, actions])

  const handleClear = useCallback(() => {
    setText('')
    setResult(null)
    setApplied(false)
  }, [])

  return (
    <div className="nl-input-section">
      <div className="nl-input-row">
        <div className="nl-input-wrapper">
          <Sparkles size={14} className="nl-input-icon" />
          <input
            type="text"
            className="nl-input"
            placeholder='Describe your backtest... e.g. "Test AAPL SMA crossover over 3 years with $50k"'
            value={text}
            onChange={e => {
              setText(e.target.value)
              setResult(null)
              setApplied(false)
            }}
            onKeyDown={e => e.key === 'Enter' && handleParse()}
          />
          {text && (
            <button className="nl-input-clear" onClick={handleClear} aria-label="Clear">
              <X size={12} />
            </button>
          )}
        </div>
        <button
          className="btn btn-secondary btn-sm nl-parse-btn"
          onClick={handleParse}
          disabled={!text.trim()}
        >
          <ArrowRight size={14} />
          Parse
        </button>
      </div>

      {result && !applied && (
        <div className="nl-result">
          <div className="nl-result-items">
            {result.parsed.length > 0 ? (
              result.parsed.map((item, i) => (
                <span key={i} className="nl-result-tag">
                  {item}
                </span>
              ))
            ) : (
              <span className="nl-result-empty">
                Could not parse any configuration from your input. Try including a stock symbol,
                strategy name, or time period.
              </span>
            )}
          </div>
          {result.parsed.length > 0 && (
            <button className="btn btn-primary btn-sm" onClick={handleApply}>
              Apply Configuration
            </button>
          )}
        </div>
      )}

      {applied && (
        <div className="nl-result nl-applied">
          <span className="nl-applied-text">Configuration applied!</span>
        </div>
      )}
    </div>
  )
}
