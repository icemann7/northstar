import { useState, useMemo } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  Zap,
  TrendingUp,
  Shield,
  Clock,
  Target,
  AlertTriangle,
  BarChart2,
  Activity,
  Gauge,
} from 'lucide-react'
import './StrategyWizard.css'

/**
 * Strategy Selection Wizard
 *
 * A 3-step wizard that helps users select the best strategy based on:
 * 1. Trading Frequency preference
 * 2. Market Outlook
 * 3. Risk Tolerance
 */

// Strategy recommendations mapped by criteria
const STRATEGY_SCORES = {
  rsi_momentum: {
    frequency: { conservative: 5, moderate: 3, active: 1 },
    outlook: { trending: 2, rangebound: 5, volatile: 3 },
    risk: { low: 3, moderate: 5, aggressive: 3 },
  },
  ma_crossover: {
    frequency: { conservative: 5, moderate: 2, active: 0 },
    outlook: { trending: 5, rangebound: 1, volatile: 2 },
    risk: { low: 5, moderate: 3, aggressive: 1 },
  },
  breakout: {
    frequency: { conservative: 2, moderate: 4, active: 4 },
    outlook: { trending: 5, rangebound: 0, volatile: 4 },
    risk: { low: 1, moderate: 3, aggressive: 5 },
  },
  mean_reversion: {
    frequency: { conservative: 0, moderate: 3, active: 5 },
    outlook: { trending: 1, rangebound: 5, volatile: 3 },
    risk: { low: 2, moderate: 5, aggressive: 3 },
  },
  trend_following: {
    frequency: { conservative: 3, moderate: 5, active: 3 },
    outlook: { trending: 5, rangebound: 1, volatile: 3 },
    risk: { low: 3, moderate: 5, aggressive: 3 },
  },
  rsi_aggressive: {
    frequency: { conservative: 1, moderate: 4, active: 5 },
    outlook: { trending: 2, rangebound: 4, volatile: 4 },
    risk: { low: 1, moderate: 3, aggressive: 5 },
  },
  ma_crossover_fast: {
    frequency: { conservative: 2, moderate: 5, active: 4 },
    outlook: { trending: 4, rangebound: 2, volatile: 3 },
    risk: { low: 3, moderate: 5, aggressive: 3 },
  },
}

// Strategy display info
const STRATEGY_INFO = {
  rsi_momentum: {
    name: 'RSI Momentum',
    description: 'Buy when oversold (RSI < 30), sell when overbought (RSI > 70)',
    tradeFrequency: '1-5 trades/year',
    riskLevel: 'Moderate',
    bestFor: 'Catching reversals in range-bound markets',
  },
  ma_crossover: {
    name: 'Moving Average Crossover',
    description: 'Buy on golden cross (50 > 200 MA), sell on death cross',
    tradeFrequency: '1-3 trades/year',
    riskLevel: 'Low',
    bestFor: 'Long-term trend following with minimal activity',
  },
  breakout: {
    name: 'Breakout Strategy',
    description: 'Buy when price breaks above 52-week highs',
    tradeFrequency: 'Variable',
    riskLevel: 'High',
    bestFor: 'Capturing momentum in trending markets',
  },
  mean_reversion: {
    name: 'Mean Reversion',
    description: 'Buy dips below lower Bollinger Band, sell rallies above upper band',
    tradeFrequency: '10-30 trades/year',
    riskLevel: 'Moderate',
    bestFor: 'Active trading in range-bound conditions',
  },
  trend_following: {
    name: 'Trend Following',
    description: 'Follow trends using EMA with MACD confirmation',
    tradeFrequency: '5-15 trades/year',
    riskLevel: 'Moderate',
    bestFor: 'Balanced approach to trending markets',
  },
  rsi_aggressive: {
    name: 'RSI Aggressive',
    description: 'More sensitive RSI thresholds (20/80) for more signals',
    tradeFrequency: '5-15 trades/year',
    riskLevel: 'High',
    bestFor: 'Active traders wanting more opportunities',
  },
  ma_crossover_fast: {
    name: 'MA Crossover (Fast)',
    description: 'Faster 20/50 MA crossover for more frequent signals',
    tradeFrequency: '5-15 trades/year',
    riskLevel: 'Moderate',
    bestFor: 'More responsive trend following',
  },
}

// Question options
const FREQUENCY_OPTIONS = [
  {
    id: 'conservative',
    label: 'Conservative',
    description: '1-5 trades per year',
    detail: 'Minimal activity, long-term holds',
    icon: Clock,
  },
  {
    id: 'moderate',
    label: 'Moderate',
    description: '5-15 trades per year',
    detail: 'Balanced activity, quarterly adjustments',
    icon: Target,
  },
  {
    id: 'active',
    label: 'Active',
    description: '15+ trades per year',
    detail: 'Frequent trading, more opportunities',
    icon: Zap,
  },
]

const OUTLOOK_OPTIONS = [
  {
    id: 'trending',
    label: 'Trending',
    description: 'Markets moving in clear directions',
    detail: 'Bull or bear markets with momentum',
    icon: TrendingUp,
  },
  {
    id: 'rangebound',
    label: 'Range-Bound',
    description: 'Markets trading sideways',
    detail: 'Support and resistance levels holding',
    icon: BarChart2,
  },
  {
    id: 'volatile',
    label: 'Volatile / Uncertain',
    description: 'High volatility, unclear direction',
    detail: 'Rapid price swings, mixed signals',
    icon: Activity,
  },
]

const RISK_OPTIONS = [
  {
    id: 'low',
    label: 'Conservative',
    description: 'Max 10% drawdown tolerance',
    detail: 'Preserve capital, steady growth',
    icon: Shield,
  },
  {
    id: 'moderate',
    label: 'Balanced',
    description: 'Max 20% drawdown tolerance',
    detail: 'Accept some risk for better returns',
    icon: Gauge,
  },
  {
    id: 'aggressive',
    label: 'Aggressive',
    description: 'Higher drawdowns acceptable',
    detail: 'Maximize returns, accept volatility',
    icon: AlertTriangle,
  },
]

export function StrategyWizard({ onSelectStrategy, onClose }) {
  const [step, setStep] = useState(1)
  const [answers, setAnswers] = useState({
    frequency: null,
    outlook: null,
    risk: null,
  })

  const handleSelect = (category, value) => {
    setAnswers(prev => ({ ...prev, [category]: value }))
  }

  const canProceed = () => {
    if (step === 1) return answers.frequency !== null
    if (step === 2) return answers.outlook !== null
    if (step === 3) return answers.risk !== null
    return false
  }

  const handleNext = () => {
    if (step < 3 && canProceed()) {
      setStep(step + 1)
    }
  }

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1)
    }
  }

  // Calculate recommended strategies based on answers
  const recommendations = useMemo(() => {
    if (!answers.frequency || !answers.outlook || !answers.risk) return []

    const scores = Object.entries(STRATEGY_SCORES).map(([strategyId, criteria]) => {
      const frequencyScore = criteria.frequency[answers.frequency] || 0
      const outlookScore = criteria.outlook[answers.outlook] || 0
      const riskScore = criteria.risk[answers.risk] || 0
      const totalScore = frequencyScore + outlookScore + riskScore
      return {
        strategyId,
        score: totalScore,
        ...STRATEGY_INFO[strategyId],
      }
    })

    return scores.sort((a, b) => b.score - a.score).slice(0, 3)
  }, [answers])

  const handleSelectStrategy = strategyId => {
    onSelectStrategy(strategyId)
    onClose()
  }

  const renderStep1 = () => (
    <div className="wizard-step">
      <h3 className="wizard-question">How often do you want to trade?</h3>
      <p className="wizard-hint">This affects how frequently the strategy will generate signals</p>

      <div className="wizard-options">
        {FREQUENCY_OPTIONS.map(option => {
          const Icon = option.icon
          return (
            <button
              key={option.id}
              className={`wizard-option ${answers.frequency === option.id ? 'selected' : ''}`}
              onClick={() => handleSelect('frequency', option.id)}
            >
              <div className="option-icon">
                <Icon size={24} />
              </div>
              <div className="option-content">
                <span className="option-label">{option.label}</span>
                <span className="option-description">{option.description}</span>
                <span className="option-detail">{option.detail}</span>
              </div>
              {answers.frequency === option.id && (
                <div className="option-check">
                  <Check size={16} />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderStep2 = () => (
    <div className="wizard-step">
      <h3 className="wizard-question">What&apos;s your market outlook?</h3>
      <p className="wizard-hint">Different strategies work better in different market conditions</p>

      <div className="wizard-options">
        {OUTLOOK_OPTIONS.map(option => {
          const Icon = option.icon
          return (
            <button
              key={option.id}
              className={`wizard-option ${answers.outlook === option.id ? 'selected' : ''}`}
              onClick={() => handleSelect('outlook', option.id)}
            >
              <div className="option-icon">
                <Icon size={24} />
              </div>
              <div className="option-content">
                <span className="option-label">{option.label}</span>
                <span className="option-description">{option.description}</span>
                <span className="option-detail">{option.detail}</span>
              </div>
              {answers.outlook === option.id && (
                <div className="option-check">
                  <Check size={16} />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderStep3 = () => (
    <div className="wizard-step">
      <h3 className="wizard-question">What&apos;s your risk tolerance?</h3>
      <p className="wizard-hint">
        Higher risk strategies may have larger drawdowns but potentially higher returns
      </p>

      <div className="wizard-options">
        {RISK_OPTIONS.map(option => {
          const Icon = option.icon
          return (
            <button
              key={option.id}
              className={`wizard-option ${answers.risk === option.id ? 'selected' : ''}`}
              onClick={() => handleSelect('risk', option.id)}
            >
              <div className="option-icon">
                <Icon size={24} />
              </div>
              <div className="option-content">
                <span className="option-label">{option.label}</span>
                <span className="option-description">{option.description}</span>
                <span className="option-detail">{option.detail}</span>
              </div>
              {answers.risk === option.id && (
                <div className="option-check">
                  <Check size={16} />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderResults = () => (
    <div className="wizard-step results-step">
      <h3 className="wizard-question">Recommended Strategies</h3>
      <p className="wizard-hint">Based on your preferences, here are the best matches:</p>

      <div className="wizard-recommendations">
        {recommendations.map((rec, idx) => (
          <div
            key={rec.strategyId}
            className={`recommendation-card ${idx === 0 ? 'top-pick' : ''}`}
          >
            {idx === 0 && (
              <div className="top-pick-badge">
                <Zap size={12} />
                Best Match
              </div>
            )}
            <div className="recommendation-header">
              <h4>{rec.name}</h4>
              <span className="match-score">{Math.round((rec.score / 15) * 100)}% match</span>
            </div>
            <p className="recommendation-description">{rec.description}</p>
            <div className="recommendation-details">
              <div className="detail-item">
                <Clock size={14} />
                <span>{rec.tradeFrequency}</span>
              </div>
              <div className="detail-item">
                <Shield size={14} />
                <span>{rec.riskLevel} risk</span>
              </div>
            </div>
            <p className="recommendation-best-for">
              <strong>Best for:</strong> {rec.bestFor}
            </p>
            <button
              className={`btn-select-strategy ${idx === 0 ? 'primary' : ''}`}
              onClick={() => handleSelectStrategy(rec.strategyId)}
            >
              Select This Strategy
              <ChevronRight size={16} />
            </button>
          </div>
        ))}
      </div>

      <div className="wizard-summary">
        <h4>Your Preferences</h4>
        <div className="summary-items">
          <div className="summary-item">
            <span className="summary-label">Frequency:</span>
            <span className="summary-value">
              {FREQUENCY_OPTIONS.find(o => o.id === answers.frequency)?.label}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Outlook:</span>
            <span className="summary-value">
              {OUTLOOK_OPTIONS.find(o => o.id === answers.outlook)?.label}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Risk:</span>
            <span className="summary-value">
              {RISK_OPTIONS.find(o => o.id === answers.risk)?.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div
      className="strategy-wizard-overlay"
      role="button"
      tabIndex={0}
      onClick={onClose}
      onKeyDown={e => e.key === 'Escape' && onClose()}
    >
      <div
        className="strategy-wizard"
        role="button"
        tabIndex={0}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => e.stopPropagation()}
      >
        <div className="wizard-header">
          <h2>
            <Target size={20} />
            Strategy Selection Wizard
          </h2>
          <button className="wizard-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="wizard-progress">
          <div className="progress-steps">
            {[1, 2, 3, 4].map(s => (
              <div
                key={s}
                className={`progress-step ${step >= s ? 'active' : ''} ${step > s ? 'completed' : ''}`}
              >
                <div className="step-indicator">{step > s ? <Check size={14} /> : s}</div>
                <span className="step-label">
                  {s === 1 ? 'Frequency' : s === 2 ? 'Outlook' : s === 3 ? 'Risk' : 'Results'}
                </span>
              </div>
            ))}
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${(step / 4) * 100}%` }} />
          </div>
        </div>

        <div className="wizard-content">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderResults()}
        </div>

        <div className="wizard-footer">
          {step > 1 && step < 4 && (
            <button className="btn-wizard-back" onClick={handleBack}>
              <ChevronLeft size={16} />
              Back
            </button>
          )}
          {step < 3 && (
            <button className="btn-wizard-next" onClick={handleNext} disabled={!canProceed()}>
              Next
              <ChevronRight size={16} />
            </button>
          )}
          {step === 3 && (
            <button
              className="btn-wizard-next primary"
              onClick={() => setStep(4)}
              disabled={!canProceed()}
            >
              See Recommendations
              <ChevronRight size={16} />
            </button>
          )}
          {step === 4 && (
            <button className="btn-wizard-back" onClick={() => setStep(1)}>
              Start Over
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default StrategyWizard
