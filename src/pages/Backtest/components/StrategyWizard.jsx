import { useState, useCallback } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Zap,
  Shield,
  TrendingUp,
  Target,
  BarChart3,
  Compass,
} from 'lucide-react'
import {
  STRATEGY_RECOMMENDATIONS,
  saveStrategyParameters,
  getStrategyParameters,
} from '../constants'

const STEPS = [
  {
    question: 'What is your trading style?',
    key: 'style',
    options: [
      {
        value: 'day',
        label: 'Day Trading',
        icon: Zap,
        desc: 'Multiple trades per day, close all by market close',
      },
      {
        value: 'swing',
        label: 'Swing Trading',
        icon: TrendingUp,
        desc: 'Hold positions for days to weeks',
      },
      {
        value: 'longterm',
        label: 'Long-term Investing',
        icon: Target,
        desc: 'Hold for weeks to months, fewer trades',
      },
    ],
  },
  {
    question: 'What is your risk tolerance?',
    key: 'risk',
    options: [
      {
        value: 'conservative',
        label: 'Conservative',
        icon: Shield,
        desc: 'Prioritize capital preservation, smaller returns OK',
      },
      {
        value: 'moderate',
        label: 'Moderate',
        icon: BarChart3,
        desc: 'Balance between risk and reward',
      },
      {
        value: 'aggressive',
        label: 'Aggressive',
        icon: Zap,
        desc: 'Accept higher risk for potentially higher returns',
      },
    ],
  },
  {
    question: 'What type of market do you expect?',
    key: 'market',
    options: [
      {
        value: 'trending',
        label: 'Trending Markets',
        icon: TrendingUp,
        desc: 'Markets moving in clear up or down trends',
      },
      {
        value: 'ranging',
        label: 'Range-bound',
        icon: BarChart3,
        desc: 'Markets moving sideways within a range',
      },
      {
        value: 'either',
        label: 'No Preference',
        icon: Compass,
        desc: 'Want a strategy that works in any condition',
      },
    ],
  },
]

export function StrategyWizard({ onSelectStrategy, onClose }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({})
  const [recommendations, setRecommendations] = useState(null)

  const handleSelect = useCallback(
    (key, value) => {
      const newAnswers = { ...answers, [key]: value }
      setAnswers(newAnswers)

      if (step < STEPS.length - 1) {
        setStep(step + 1)
      } else {
        const lookupKey = `${newAnswers.style}_${newAnswers.risk}_${newAnswers.market}`
        const recs =
          STRATEGY_RECOMMENDATIONS[lookupKey] || STRATEGY_RECOMMENDATIONS['swing_moderate_either']
        setRecommendations(recs)
      }
    },
    [answers, step]
  )

  const handleBack = () => {
    if (recommendations) {
      setRecommendations(null)
    } else if (step > 0) {
      setStep(step - 1)
    }
  }

  const handleApply = rec => {
    onSelectStrategy(rec.strategy)
    const defaults = getStrategyParameters(rec.strategy)
    if (defaults && Object.keys(defaults).length > 0) {
      saveStrategyParameters(rec.strategy, defaults)
    }
    handleReset()
    onClose()
  }

  const handleReset = () => {
    setStep(0)
    setAnswers({})
    setRecommendations(null)
  }

  const currentStep = STEPS[step]

  return (
    <div
      className="wizard-overlay"
      role="button"
      tabIndex={0}
      onClick={onClose}
      onKeyDown={e => e.key === 'Escape' && onClose()}
    >
      <div
        className="wizard-modal"
        role="button"
        tabIndex={0}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => e.stopPropagation()}
      >
        <div className="wizard-header">
          <h3>Find Your Strategy</h3>
          <button className="wizard-close" onClick={onClose} aria-label="Close wizard">
            <X size={18} />
          </button>
        </div>

        {!recommendations ? (
          <>
            {/* Progress dots */}
            <div className="wizard-progress">
              {STEPS.map((_, i) => (
                <div
                  key={i}
                  className={`wizard-dot ${i === step ? 'active' : i < step ? 'completed' : ''}`}
                />
              ))}
            </div>

            {/* Question */}
            <div className="wizard-question">
              <p className="wizard-step-label">
                Step {step + 1} of {STEPS.length}
              </p>
              <h4>{currentStep.question}</h4>
            </div>

            {/* Options */}
            <div className="wizard-options">
              {currentStep.options.map(opt => {
                const Icon = opt.icon
                const isSelected = answers[currentStep.key] === opt.value
                return (
                  <button
                    key={opt.value}
                    className={`wizard-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(currentStep.key, opt.value)}
                  >
                    <Icon size={20} />
                    <div className="wizard-option-text">
                      <span className="wizard-option-label">{opt.label}</span>
                      <span className="wizard-option-desc">{opt.desc}</span>
                    </div>
                    <ChevronRight size={16} className="wizard-option-arrow" />
                  </button>
                )
              })}
            </div>

            {/* Back button */}
            {step > 0 && (
              <div className="wizard-footer">
                <button className="wizard-back" onClick={handleBack}>
                  <ChevronLeft size={14} />
                  Back
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Recommendations */}
            <div className="wizard-question">
              <p className="wizard-step-label">Based on your preferences</p>
              <h4>Recommended Strategies</h4>
            </div>

            <div className="wizard-recommendations">
              {recommendations.map((rec, i) => (
                <div key={rec.strategy} className={`wizard-rec-card ${i === 0 ? 'primary' : ''}`}>
                  {i === 0 && <span className="wizard-rec-badge">Best Match</span>}
                  <h5 className="wizard-rec-name">{rec.name}</h5>
                  <p className="wizard-rec-reason">{rec.reason}</p>
                  <button className="wizard-rec-apply" onClick={() => handleApply(rec)}>
                    Apply This Strategy
                  </button>
                </div>
              ))}
            </div>

            <div className="wizard-footer">
              <button className="wizard-back" onClick={handleBack}>
                <ChevronLeft size={14} />
                Change Answers
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default StrategyWizard
