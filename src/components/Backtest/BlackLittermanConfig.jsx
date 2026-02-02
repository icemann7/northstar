import { useState } from 'react'
import { Trash2, TrendingUp, TrendingDown, ArrowRightLeft, Info, Sliders } from 'lucide-react'

/**
 * Black-Litterman Views Configuration Component
 *
 * Allows users to input their market views for the Black-Litterman model:
 * - Absolute views: "Asset X will return Y%"
 * - Relative views: "Asset X will outperform Asset Y by Z%"
 */
export default function BlackLittermanConfig({
  assets = [],
  views = [],
  onViewsChange,
  delta = 2.5,
  onDeltaChange,
  tau = 0.05,
  onTauChange,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false)

  const addAbsoluteView = () => {
    if (assets.length === 0) return

    const newView = {
      id: `view_${Date.now()}`,
      type: 'absolute',
      asset: assets[0],
      expectedReturn: 10,
      confidence: 50,
    }

    onViewsChange([...views, newView])
  }

  const addRelativeView = () => {
    if (assets.length < 2) return

    const newView = {
      id: `view_${Date.now()}`,
      type: 'relative',
      longAsset: assets[0],
      shortAsset: assets[1],
      expectedReturn: 5,
      confidence: 50,
    }

    onViewsChange([...views, newView])
  }

  const updateView = (id, updates) => {
    onViewsChange(views.map(v => (v.id === id ? { ...v, ...updates } : v)))
  }

  const removeView = id => {
    onViewsChange(views.filter(v => v.id !== id))
  }

  return (
    <div className="bl-config">
      <div className="bl-config-header">
        <div className="bl-config-title">
          <Sliders size={18} />
          <span>Investor Views</span>
        </div>
        <div className="bl-config-info">
          <Info size={14} />
          <span>Add your market views to influence the portfolio optimization</span>
        </div>
      </div>

      {/* Views List */}
      <div className="bl-views-list">
        {views.length === 0 ? (
          <div className="bl-views-empty">
            <p>No views added yet. Add views to express your market expectations.</p>
            <p className="bl-views-hint">
              Without views, the model will use market equilibrium returns.
            </p>
          </div>
        ) : (
          views.map(view => (
            <div key={view.id} className="bl-view-item">
              {view.type === 'absolute' ? (
                <AbsoluteViewRow
                  view={view}
                  assets={assets}
                  onUpdate={updates => updateView(view.id, updates)}
                  onRemove={() => removeView(view.id)}
                />
              ) : (
                <RelativeViewRow
                  view={view}
                  assets={assets}
                  onUpdate={updates => updateView(view.id, updates)}
                  onRemove={() => removeView(view.id)}
                />
              )}
            </div>
          ))
        )}
      </div>

      {/* Add View Buttons */}
      <div className="bl-add-buttons">
        <button
          className="btn btn-secondary btn-sm"
          onClick={addAbsoluteView}
          disabled={assets.length === 0}
          title="Add an absolute return expectation for a single asset"
        >
          <TrendingUp size={14} />
          <span>Absolute View</span>
        </button>
        <button
          className="btn btn-secondary btn-sm"
          onClick={addRelativeView}
          disabled={assets.length < 2}
          title="Add a relative outperformance expectation between two assets"
        >
          <ArrowRightLeft size={14} />
          <span>Relative View</span>
        </button>
      </div>

      {/* Advanced Settings Toggle */}
      <button className="bl-advanced-toggle" onClick={() => setShowAdvanced(!showAdvanced)}>
        <span>Advanced Parameters</span>
        <span className={`toggle-arrow ${showAdvanced ? 'open' : ''}`}>▾</span>
      </button>

      {/* Advanced Settings */}
      {showAdvanced && (
        <div className="bl-advanced-settings">
          <div className="bl-param-row">
            <label htmlFor="bl-risk-aversion">
              <span>Risk Aversion (δ)</span>
              <span className="param-hint">Higher = more conservative</span>
            </label>
            <input
              id="bl-risk-aversion"
              type="number"
              value={delta}
              onChange={e => onDeltaChange(parseFloat(e.target.value) || 2.5)}
              min="0.5"
              max="10"
              step="0.5"
            />
          </div>
          <div className="bl-param-row">
            <label htmlFor="bl-tau">
              <span>Tau (τ)</span>
              <span className="param-hint">Uncertainty in equilibrium</span>
            </label>
            <input
              id="bl-tau"
              type="number"
              value={tau}
              onChange={e => onTauChange(parseFloat(e.target.value) || 0.05)}
              min="0.01"
              max="0.2"
              step="0.01"
            />
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Absolute View Row Component
 * "Asset X will return Y%"
 */
function AbsoluteViewRow({ view, assets, onUpdate, onRemove }) {
  const isPositive = view.expectedReturn >= 0

  return (
    <div className="bl-view-row absolute">
      <div className="view-type-badge absolute">
        {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        <span>Absolute</span>
      </div>

      <div className="view-content">
        <select
          value={view.asset}
          onChange={e => onUpdate({ asset: e.target.value })}
          className="view-select"
        >
          {assets.map(a => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <span className="view-text">will return</span>

        <div className="view-input-group">
          <input
            type="number"
            value={view.expectedReturn}
            onChange={e => onUpdate({ expectedReturn: parseFloat(e.target.value) || 0 })}
            className={`view-input ${view.expectedReturn >= 0 ? 'positive' : 'negative'}`}
          />
          <span className="view-unit">%</span>
        </div>
      </div>

      <div className="view-confidence">
        <label htmlFor={`confidence-${view.id}`}>Confidence</label>
        <input
          id={`confidence-${view.id}`}
          type="range"
          min="10"
          max="90"
          value={view.confidence}
          onChange={e => onUpdate({ confidence: parseInt(e.target.value) })}
          className="confidence-slider"
        />
        <span className="confidence-value">{view.confidence}%</span>
      </div>

      <button className="view-remove" onClick={onRemove} title="Remove view">
        <Trash2 size={14} />
      </button>
    </div>
  )
}

/**
 * Relative View Row Component
 * "Asset X will outperform Asset Y by Z%"
 */
function RelativeViewRow({ view, assets, onUpdate, onRemove }) {
  const isPositive = view.expectedReturn >= 0

  return (
    <div className="bl-view-row relative">
      <div className="view-type-badge relative">
        <ArrowRightLeft size={12} />
        <span>Relative</span>
      </div>

      <div className="view-content">
        <select
          value={view.longAsset}
          onChange={e => onUpdate({ longAsset: e.target.value })}
          className="view-select"
        >
          {assets.map(a => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <span className="view-text">{isPositive ? 'will outperform' : 'will underperform'}</span>

        <select
          value={view.shortAsset}
          onChange={e => onUpdate({ shortAsset: e.target.value })}
          className="view-select"
        >
          {assets
            .filter(a => a !== view.longAsset)
            .map(a => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
        </select>

        <span className="view-text">by</span>

        <div className="view-input-group">
          <input
            type="number"
            value={Math.abs(view.expectedReturn)}
            onChange={e => {
              const val = parseFloat(e.target.value) || 0
              onUpdate({ expectedReturn: isPositive ? val : -val })
            }}
            className="view-input positive"
          />
          <span className="view-unit">%</span>
        </div>
      </div>

      <div className="view-confidence">
        <label htmlFor={`rel-confidence-${view.id}`}>Confidence</label>
        <input
          id={`rel-confidence-${view.id}`}
          type="range"
          min="10"
          max="90"
          value={view.confidence}
          onChange={e => onUpdate({ confidence: parseInt(e.target.value) })}
          className="confidence-slider"
        />
        <span className="confidence-value">{view.confidence}%</span>
      </div>

      <button className="view-remove" onClick={onRemove} title="Remove view">
        <Trash2 size={14} />
      </button>
    </div>
  )
}
