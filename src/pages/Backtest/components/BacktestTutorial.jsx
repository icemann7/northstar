import { useState, useEffect, useCallback } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  BookOpen,
  Target,
  Calendar,
  Settings,
  Play,
  SkipForward,
  Lightbulb,
} from 'lucide-react'
import './BacktestTutorial.css'

/**
 * Interactive Backtest Tutorial
 *
 * A step-by-step onboarding tutorial that guides users through the backtest interface.
 * Features:
 * - Spotlight overlay highlighting target elements
 * - Step-by-step instructions
 * - Auto-show for first-time users (localStorage check)
 * - Skip option
 */

const TUTORIAL_STEPS = [
  {
    id: 'strategy',
    target: '.config-section:has(.strategy-select-wrapper)',
    fallbackTarget: '.strategy-select-wrapper',
    title: 'Choose a Strategy',
    content:
      'Start by selecting a trading strategy. Each strategy has different characteristics - RSI Momentum buys oversold stocks, while MA Crossover follows trends.',
    tip: 'Not sure which to pick? Click "Help Me Choose" for personalized recommendations!',
    icon: Target,
    position: 'right',
  },
  {
    id: 'symbols',
    target: '.config-section:has(.symbol-grid)',
    fallbackTarget: '.symbol-grid',
    title: 'Select Symbols',
    content:
      'Choose which stocks or cryptocurrencies to test. You can select multiple symbols to see how your strategy performs across different assets.',
    tip: 'You can also add custom tickers using the "Add Custom Symbol" input.',
    icon: Target,
    position: 'right',
  },
  {
    id: 'daterange',
    target: '.config-section:has(.date-inputs)',
    fallbackTarget: '.date-inputs',
    title: 'Set Time Period',
    content:
      'Define the backtest period. Longer periods provide more data but take longer to run. Use the quick presets (1Y, 3Y, 5Y) for common timeframes.',
    tip: 'For reliable results, aim for at least 2-3 years of data with a strategy that generates 10+ trades.',
    icon: Calendar,
    position: 'right',
  },
  {
    id: 'advanced',
    target: '.config-section:has(.advanced-settings)',
    fallbackTarget: '.advanced-settings',
    title: 'Advanced Settings',
    content:
      'Fine-tune your backtest with advanced options: transaction costs, position sizing, stop losses, and more. Click to expand and explore.',
    tip: 'Enable "Compare to Benchmark" to see how your strategy performs vs the S&P 500!',
    icon: Settings,
    position: 'right',
  },
  {
    id: 'run',
    target: '.btn-run',
    fallbackTarget: '.action-buttons',
    title: 'Run Your Backtest',
    content:
      'When ready, click "Run Backtest" to start the simulation. You\'ll see real-time progress and can cancel anytime.',
    tip: 'Results will appear on the right showing performance metrics, equity curves, and trade details.',
    icon: Play,
    position: 'top',
  },
]

const STORAGE_KEY = 'northstar-backtest-tutorial-completed'

export function BacktestTutorial({ onComplete, forceShow = false }) {
  const [isActive, setIsActive] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [targetRect, setTargetRect] = useState(null)

  // Check if tutorial should be shown
  useEffect(() => {
    if (forceShow) {
      setIsActive(true)
      return
    }

    const hasCompletedTutorial = localStorage.getItem(STORAGE_KEY)
    if (!hasCompletedTutorial) {
      // Delay showing tutorial to allow page to fully render
      const timer = setTimeout(() => {
        setIsActive(true)
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [forceShow])

  // Find and measure target element
  const findTargetElement = useCallback(() => {
    const step = TUTORIAL_STEPS[currentStep]
    if (!step) return null

    let element = document.querySelector(step.target)
    if (!element && step.fallbackTarget) {
      element = document.querySelector(step.fallbackTarget)
    }

    return element
  }, [currentStep])

  // Update target rect when step changes
  useEffect(() => {
    if (!isActive) return

    const updateTargetRect = () => {
      const element = findTargetElement()
      if (element) {
        const rect = element.getBoundingClientRect()
        setTargetRect({
          top: rect.top - 10,
          left: rect.left - 10,
          width: rect.width + 20,
          height: rect.height + 20,
        })

        // Scroll element into view if needed
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else {
        setTargetRect(null)
      }
    }

    // Initial update
    updateTargetRect()

    // Update on resize/scroll
    window.addEventListener('resize', updateTargetRect)
    window.addEventListener('scroll', updateTargetRect, true)

    return () => {
      window.removeEventListener('resize', updateTargetRect)
      window.removeEventListener('scroll', updateTargetRect, true)
    }
  }, [isActive, currentStep, findTargetElement])

  const handleNext = () => {
    if (currentStep < TUTORIAL_STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      handleComplete()
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    setIsActive(false)
    onComplete?.()
  }

  const handleComplete = () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    setIsActive(false)
    onComplete?.()
  }

  if (!isActive) return null

  const step = TUTORIAL_STEPS[currentStep]
  const StepIcon = step.icon

  // Calculate tooltip position
  const getTooltipStyle = () => {
    if (!targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      }
    }

    const tooltipWidth = 320
    const tooltipHeight = 250
    const offset = 20
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight

    let top, left

    switch (step.position) {
      case 'right':
        top = targetRect.top + targetRect.height / 2 - tooltipHeight / 2
        left = targetRect.left + targetRect.width + offset
        // Check if tooltip goes off-screen
        if (left + tooltipWidth > viewportWidth - 20) {
          left = targetRect.left - tooltipWidth - offset
        }
        break
      case 'bottom':
        top = targetRect.top + targetRect.height + offset
        left = targetRect.left + targetRect.width / 2 - tooltipWidth / 2
        break
      case 'top':
        top = targetRect.top - tooltipHeight - offset
        left = targetRect.left + targetRect.width / 2 - tooltipWidth / 2
        if (top < 20) {
          top = targetRect.top + targetRect.height + offset
        }
        break
      case 'left':
        top = targetRect.top + targetRect.height / 2 - tooltipHeight / 2
        left = targetRect.left - tooltipWidth - offset
        break
      default:
        top = targetRect.top + targetRect.height + offset
        left = targetRect.left
    }

    // Constrain to viewport
    top = Math.max(20, Math.min(top, viewportHeight - tooltipHeight - 20))
    left = Math.max(20, Math.min(left, viewportWidth - tooltipWidth - 20))

    return { top: `${top}px`, left: `${left}px` }
  }

  return (
    <div className="tutorial-overlay">
      {/* Spotlight cutout */}
      {targetRect && (
        <div
          className="tutorial-spotlight"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {/* Tutorial tooltip */}
      <div className="tutorial-tooltip" style={getTooltipStyle()}>
        <div className="tooltip-header">
          <div className="step-badge">
            <StepIcon size={16} />
            <span>
              Step {currentStep + 1} of {TUTORIAL_STEPS.length}
            </span>
          </div>
          <button className="tooltip-close" onClick={handleSkip} title="Skip tutorial">
            <X size={16} />
          </button>
        </div>

        <div className="tooltip-content">
          <h3>{step.title}</h3>
          <p>{step.content}</p>

          {step.tip && (
            <div className="tooltip-tip">
              <Lightbulb size={14} />
              <span>{step.tip}</span>
            </div>
          )}
        </div>

        <div className="tooltip-progress">
          {TUTORIAL_STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`progress-dot ${idx === currentStep ? 'active' : ''} ${idx < currentStep ? 'completed' : ''}`}
            />
          ))}
        </div>

        <div className="tooltip-actions">
          {currentStep > 0 && (
            <button className="btn-tutorial-prev" onClick={handlePrev}>
              <ChevronLeft size={16} />
              Back
            </button>
          )}
          <button className="btn-tutorial-skip" onClick={handleSkip}>
            <SkipForward size={14} />
            Skip
          </button>
          <button className="btn-tutorial-next" onClick={handleNext}>
            {currentStep < TUTORIAL_STEPS.length - 1 ? (
              <>
                Next
                <ChevronRight size={16} />
              </>
            ) : (
              <>
                <Check size={16} />
                Got It!
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Button to restart the tutorial
 */
export function TutorialButton({ onClick }) {
  const handleClick = () => {
    localStorage.removeItem(STORAGE_KEY)
    onClick?.()
  }

  return (
    <button className="tutorial-restart-btn" onClick={handleClick} title="Show tutorial">
      <BookOpen size={16} />
      <span>Tutorial</span>
    </button>
  )
}

export default BacktestTutorial
