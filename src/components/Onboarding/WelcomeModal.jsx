/**
 * Welcome Modal
 *
 * Shown to first-time users to introduce the app and start onboarding.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Rocket, BookOpen, SkipForward, Play, ChevronRight } from 'lucide-react'
import { useOnboarding } from '../../contexts/OnboardingContext'
import './WelcomeModal.css'

/**
 * Experience level options
 */
const EXPERIENCE_LEVELS = [
  {
    id: 'beginner',
    label: 'Beginner',
    description: 'New to trading and backtesting',
    recommendation: 'We recommend starting with the guided tour',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    description: 'Familiar with trading concepts',
    recommendation: 'Explore at your own pace or take quick tours',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    description: 'Experienced trader or developer',
    recommendation: 'Jump right in and explore',
  },
]

/**
 * Welcome Modal Component
 */
export default function WelcomeModal() {
  const navigate = useNavigate()
  const { isNewUser, hasSeenWelcome, markWelcomeSeen, startTour } = useOnboarding()
  const [step, setStep] = useState('welcome') // 'welcome' | 'experience' | 'ready'
  const [selectedLevel, setSelectedLevel] = useState(null)

  // Don't show if not a new user or already seen
  if (!isNewUser || hasSeenWelcome) {
    return null
  }

  const handleStartTour = () => {
    markWelcomeSeen()
    startTour('dashboard')
  }

  const handleSkip = () => {
    markWelcomeSeen()
  }

  const handleExplore = () => {
    markWelcomeSeen()
    navigate('/dashboard')
  }

  const renderWelcomeStep = () => (
    <div className="welcome-modal__step">
      <div className="welcome-modal__icon">
        <Rocket size={48} />
      </div>
      <h2 className="welcome-modal__title">Welcome to NORTHSTAR</h2>
      <p className="welcome-modal__description">
        Your intelligent trading companion for backtesting strategies, paper trading, and making
        data-driven investment decisions.
      </p>
      <button
        className="welcome-modal__btn welcome-modal__btn--primary"
        onClick={() => setStep('experience')}
      >
        Get Started
        <ChevronRight size={18} />
      </button>
    </div>
  )

  const renderExperienceStep = () => (
    <div className="welcome-modal__step">
      <h3 className="welcome-modal__subtitle">What&apos;s your experience level?</h3>
      <p className="welcome-modal__description">This helps us tailor your onboarding experience.</p>

      <div className="welcome-modal__options">
        {EXPERIENCE_LEVELS.map(level => (
          <button
            key={level.id}
            className={`welcome-modal__option ${selectedLevel === level.id ? 'welcome-modal__option--selected' : ''}`}
            onClick={() => setSelectedLevel(level.id)}
          >
            <div className="welcome-modal__option-content">
              <span className="welcome-modal__option-label">{level.label}</span>
              <span className="welcome-modal__option-desc">{level.description}</span>
            </div>
          </button>
        ))}
      </div>

      <button
        className="welcome-modal__btn welcome-modal__btn--primary"
        onClick={() => setStep('ready')}
        disabled={!selectedLevel}
      >
        Continue
        <ChevronRight size={18} />
      </button>
    </div>
  )

  const renderReadyStep = () => {
    const level = EXPERIENCE_LEVELS.find(l => l.id === selectedLevel)

    return (
      <div className="welcome-modal__step">
        <h3 className="welcome-modal__subtitle">You&apos;re all set!</h3>
        <p className="welcome-modal__description">{level?.recommendation}</p>

        <div className="welcome-modal__actions">
          <button className="welcome-modal__action-btn" onClick={handleStartTour}>
            <div className="welcome-modal__action-icon">
              <Play size={24} />
            </div>
            <div className="welcome-modal__action-content">
              <span className="welcome-modal__action-label">Take the Tour</span>
              <span className="welcome-modal__action-desc">Guided walkthrough of key features</span>
            </div>
          </button>

          <button className="welcome-modal__action-btn" onClick={handleExplore}>
            <div className="welcome-modal__action-icon">
              <BookOpen size={24} />
            </div>
            <div className="welcome-modal__action-content">
              <span className="welcome-modal__action-label">Explore Myself</span>
              <span className="welcome-modal__action-desc">Jump in and discover on your own</span>
            </div>
          </button>
        </div>

        <button className="welcome-modal__skip-btn" onClick={handleSkip}>
          <SkipForward size={14} />
          Skip for now
        </button>
      </div>
    )
  }

  return (
    <div className="welcome-modal__overlay">
      <div className="welcome-modal">
        <div className="welcome-modal__content">
          {step === 'welcome' && renderWelcomeStep()}
          {step === 'experience' && renderExperienceStep()}
          {step === 'ready' && renderReadyStep()}
        </div>

        {/* Progress dots */}
        <div className="welcome-modal__progress">
          {['welcome', 'experience', 'ready'].map((s, i) => (
            <div
              key={s}
              className={`welcome-modal__dot ${step === s ? 'welcome-modal__dot--active' : ''} ${['welcome', 'experience', 'ready'].indexOf(step) > i ? 'welcome-modal__dot--completed' : ''}`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
