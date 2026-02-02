/**
 * Copy Trading Modal Component
 * Configuration modal for setting up copy trading
 */

import { useState } from 'react'
import {
  X,
  Copy,
  Sliders,
  AlertTriangle,
  TrendingUp,
  Shield,
  Zap,
  DollarSign,
  Percent,
  Info,
} from 'lucide-react'
import { COPY_MODE, suggestAllocation } from '../../services/social/copyTrading'

/**
 * Risk profile options
 */
const RISK_PROFILES = [
  {
    id: 'conservative',
    label: 'Conservative',
    icon: Shield,
    description: 'Lower risk, steady returns',
    color: '#22c55e',
  },
  {
    id: 'moderate',
    label: 'Moderate',
    icon: Sliders,
    description: 'Balanced risk and reward',
    color: '#3b82f6',
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    icon: Zap,
    description: 'Higher risk, higher potential',
    color: '#f59e0b',
  },
]

export default function CopyTradingModal({ strategy, onClose, onConfirm, portfolioValue = 10000 }) {
  const [step, setStep] = useState(1)
  const [riskProfile, setRiskProfile] = useState('moderate')
  const [config, setConfig] = useState({
    mode: COPY_MODE.PERCENTAGE,
    allocation: 15,
    maxPositionSize: 20,
    stopLossPercent: 5,
    takeProfitPercent: null,
    excludeSymbols: [],
  })
  const [excludeInput, setExcludeInput] = useState('')

  // Get suggested allocation based on risk profile
  const suggestion = suggestAllocation(riskProfile, portfolioValue)

  const handleRiskProfileChange = profile => {
    setRiskProfile(profile)
    const newSuggestion = suggestAllocation(profile, portfolioValue)
    setConfig(prev => ({
      ...prev,
      allocation: newSuggestion.allocation,
      maxPositionSize: newSuggestion.maxPositionSize,
      stopLossPercent: newSuggestion.stopLossPercent,
    }))
  }

  const handleAddExclude = () => {
    const symbol = excludeInput.toUpperCase().trim()
    if (symbol && !config.excludeSymbols.includes(symbol)) {
      setConfig(prev => ({
        ...prev,
        excludeSymbols: [...prev.excludeSymbols, symbol],
      }))
      setExcludeInput('')
    }
  }

  const handleRemoveExclude = symbol => {
    setConfig(prev => ({
      ...prev,
      excludeSymbols: prev.excludeSymbols.filter(s => s !== symbol),
    }))
  }

  const handleConfirm = () => {
    onConfirm?.({
      strategyId: strategy.id,
      ...config,
    })
  }

  const allocationAmount = (portfolioValue * config.allocation) / 100

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="copy-trading-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-trading-title"
      >
        <div className="modal-header">
          <div className="modal-title">
            <Copy size={20} />
            <span id="copy-trading-title">Copy Trading Setup</span>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Strategy Summary */}
        <div className="strategy-summary">
          <div className="summary-info">
            <h4>{strategy?.name || 'Strategy'}</h4>
            <span className="summary-author">by @{strategy?.user?.username || 'unknown'}</span>
          </div>
          <div className="summary-stats">
            <div className="summary-stat">
              <span className="label">Return</span>
              <span className="value positive">
                +{strategy?.stats?.total_return?.toFixed(1) || 0}%
              </span>
            </div>
            <div className="summary-stat">
              <span className="label">Followers</span>
              <span className="value">{strategy?.stats?.total_followers || 0}</span>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="step-indicator">
          <div className={`step ${step >= 1 ? 'active' : ''}`}>
            <span className="step-number">1</span>
            <span className="step-label">Risk Profile</span>
          </div>
          <div className="step-line" />
          <div className={`step ${step >= 2 ? 'active' : ''}`}>
            <span className="step-number">2</span>
            <span className="step-label">Settings</span>
          </div>
          <div className="step-line" />
          <div className={`step ${step >= 3 ? 'active' : ''}`}>
            <span className="step-number">3</span>
            <span className="step-label">Review</span>
          </div>
        </div>

        <div className="modal-content">
          {/* Step 1: Risk Profile */}
          {step === 1 && (
            <div className="step-content">
              <h3>Select Your Risk Profile</h3>
              <p className="step-description">
                Choose a risk level that matches your investment goals
              </p>

              <div className="risk-profiles">
                {RISK_PROFILES.map(profile => {
                  const Icon = profile.icon
                  return (
                    <button
                      key={profile.id}
                      className={`risk-profile-card ${riskProfile === profile.id ? 'selected' : ''}`}
                      onClick={() => handleRiskProfileChange(profile.id)}
                      style={{ '--profile-color': profile.color }}
                    >
                      <div className="profile-icon">
                        <Icon size={24} />
                      </div>
                      <div className="profile-info">
                        <span className="profile-label">{profile.label}</span>
                        <span className="profile-description">{profile.description}</span>
                      </div>
                    </button>
                  )
                })}
              </div>

              <div className="suggestion-box">
                <Info size={16} />
                <div>
                  <strong>Suggested Allocation:</strong> {suggestion.allocation}% of portfolio
                  <br />
                  <span className="suggestion-amount">
                    ~${allocationAmount.toLocaleString()} based on $
                    {portfolioValue.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Settings */}
          {step === 2 && (
            <div className="step-content">
              <h3>Configure Settings</h3>
              <p className="step-description">Fine-tune your copy trading parameters</p>

              <div className="settings-grid">
                <div className="setting-field">
                  <label htmlFor="copy-allocation">
                    <Percent size={14} />
                    Allocation
                  </label>
                  <div className="input-with-unit">
                    <input
                      id="copy-allocation"
                      type="number"
                      value={config.allocation}
                      onChange={e =>
                        setConfig(prev => ({
                          ...prev,
                          allocation: parseFloat(e.target.value) || 0,
                        }))
                      }
                      min="1"
                      max="100"
                    />
                    <span className="unit">%</span>
                  </div>
                  <span className="field-hint">~${allocationAmount.toLocaleString()}</span>
                </div>

                <div className="setting-field">
                  <label htmlFor="copy-max-position">
                    <DollarSign size={14} />
                    Max Position Size
                  </label>
                  <div className="input-with-unit">
                    <input
                      id="copy-max-position"
                      type="number"
                      value={config.maxPositionSize}
                      onChange={e =>
                        setConfig(prev => ({
                          ...prev,
                          maxPositionSize: parseFloat(e.target.value) || 0,
                        }))
                      }
                      min="1"
                      max="100"
                    />
                    <span className="unit">%</span>
                  </div>
                  <span className="field-hint">Per position limit</span>
                </div>

                <div className="setting-field">
                  <label htmlFor="copy-stop-loss">
                    <AlertTriangle size={14} />
                    Stop Loss
                  </label>
                  <div className="input-with-unit">
                    <input
                      id="copy-stop-loss"
                      type="number"
                      value={config.stopLossPercent || ''}
                      onChange={e =>
                        setConfig(prev => ({
                          ...prev,
                          stopLossPercent: parseFloat(e.target.value) || null,
                        }))
                      }
                      min="0"
                      max="50"
                      placeholder="Optional"
                    />
                    <span className="unit">%</span>
                  </div>
                  <span className="field-hint">Auto-close losing positions</span>
                </div>

                <div className="setting-field">
                  <label htmlFor="copy-take-profit">
                    <TrendingUp size={14} />
                    Take Profit
                  </label>
                  <div className="input-with-unit">
                    <input
                      id="copy-take-profit"
                      type="number"
                      value={config.takeProfitPercent || ''}
                      onChange={e =>
                        setConfig(prev => ({
                          ...prev,
                          takeProfitPercent: parseFloat(e.target.value) || null,
                        }))
                      }
                      min="0"
                      max="100"
                      placeholder="Optional"
                    />
                    <span className="unit">%</span>
                  </div>
                  <span className="field-hint">Auto-close winning positions</span>
                </div>
              </div>

              <div className="setting-field full-width">
                <label htmlFor="copy-exclude-symbols">Exclude Symbols</label>
                <div className="exclude-input">
                  <input
                    id="copy-exclude-symbols"
                    type="text"
                    value={excludeInput}
                    onChange={e => setExcludeInput(e.target.value)}
                    placeholder="Enter symbol (e.g., TSLA)"
                    onKeyPress={e => e.key === 'Enter' && handleAddExclude()}
                  />
                  <button className="btn btn-sm" onClick={handleAddExclude}>
                    Add
                  </button>
                </div>
                {config.excludeSymbols.length > 0 && (
                  <div className="exclude-tags">
                    {config.excludeSymbols.map(symbol => (
                      <span key={symbol} className="exclude-tag">
                        {symbol}
                        <button onClick={() => handleRemoveExclude(symbol)}>×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div className="step-content">
              <h3>Review & Confirm</h3>
              <p className="step-description">Review your copy trading configuration</p>

              <div className="review-summary">
                <div className="review-row">
                  <span className="review-label">Risk Profile</span>
                  <span className="review-value">
                    {RISK_PROFILES.find(p => p.id === riskProfile)?.label}
                  </span>
                </div>
                <div className="review-row">
                  <span className="review-label">Allocation</span>
                  <span className="review-value">
                    {config.allocation}% (~${allocationAmount.toLocaleString()})
                  </span>
                </div>
                <div className="review-row">
                  <span className="review-label">Max Position Size</span>
                  <span className="review-value">{config.maxPositionSize}%</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Stop Loss</span>
                  <span className="review-value">
                    {config.stopLossPercent ? `${config.stopLossPercent}%` : 'None'}
                  </span>
                </div>
                <div className="review-row">
                  <span className="review-label">Take Profit</span>
                  <span className="review-value">
                    {config.takeProfitPercent ? `${config.takeProfitPercent}%` : 'None'}
                  </span>
                </div>
                {config.excludeSymbols.length > 0 && (
                  <div className="review-row">
                    <span className="review-label">Excluded Symbols</span>
                    <span className="review-value">{config.excludeSymbols.join(', ')}</span>
                  </div>
                )}
              </div>

              <div className="warning-box">
                <AlertTriangle size={16} />
                <div>
                  <strong>Important:</strong> Past performance does not guarantee future results.
                  Copy trading involves risk of loss.
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          {step > 1 && (
            <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}

          {step < 3 ? (
            <button className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Continue
            </button>
          ) : (
            <button className="btn btn-primary" onClick={handleConfirm}>
              <Copy size={16} />
              Start Copying
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
