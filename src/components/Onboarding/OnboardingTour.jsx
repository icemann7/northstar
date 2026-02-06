/**
 * Onboarding Tour Component
 *
 * Wrapper around react-joyride that integrates with OnboardingContext.
 * Renders guided tours with custom styling.
 */

import Joyride, { STATUS, EVENTS, ACTIONS } from 'react-joyride'
import { useOnboarding } from '../../contexts/OnboardingContext'
import './OnboardingTour.css'

/**
 * Custom tooltip component for tour steps
 */
function TourTooltip({
  continuous,
  index,
  step,
  backProps,
  closeProps,
  primaryProps,
  tooltipProps,
  isLastStep,
  size,
}) {
  return (
    <div className="tour-tooltip" {...tooltipProps}>
      {step.title && <h4 className="tour-tooltip__title">{step.title}</h4>}
      <div className="tour-tooltip__content">{step.content}</div>

      <div className="tour-tooltip__footer">
        <div className="tour-tooltip__progress">
          {index + 1} / {size}
        </div>

        <div className="tour-tooltip__actions">
          {index > 0 && (
            <button className="tour-tooltip__btn tour-tooltip__btn--back" {...backProps}>
              Back
            </button>
          )}

          {continuous && (
            <button className="tour-tooltip__btn tour-tooltip__btn--primary" {...primaryProps}>
              {isLastStep ? 'Finish' : 'Next'}
            </button>
          )}

          {!continuous && (
            <button className="tour-tooltip__btn tour-tooltip__btn--close" {...closeProps}>
              Close
            </button>
          )}
        </div>
      </div>

      <button className="tour-tooltip__skip" {...closeProps} title="Skip tour">
        Skip
      </button>
    </div>
  )
}

/**
 * Tour styles (passed to Joyride)
 */
const tourStyles = {
  options: {
    arrowColor: 'var(--bg-primary, #1f2937)',
    backgroundColor: 'var(--bg-primary, #1f2937)',
    overlayColor: 'rgba(0, 0, 0, 0.6)',
    primaryColor: 'var(--color-primary, #3b82f6)',
    textColor: 'var(--text-primary, #f9fafb)',
    zIndex: 10000,
  },
  spotlight: {
    borderRadius: 8,
  },
  beacon: {
    inner: 'var(--color-primary, #3b82f6)',
    outer: 'rgba(59, 130, 246, 0.2)',
  },
}

/**
 * Onboarding Tour Component
 *
 * Include this component once at a high level (e.g., Layout).
 * It will render active tours from OnboardingContext.
 */
export default function OnboardingTour() {
  const { isTourActive, tourSteps, currentStepIndex, setStepIndex, completeTour, skipTour } =
    useOnboarding()

  /**
   * Handle tour events
   */
  const handleJoyrideCallback = data => {
    const { status, type, index, action } = data

    // Update step index on navigation
    if (type === EVENTS.STEP_AFTER && action === ACTIONS.NEXT) {
      setStepIndex(index + 1)
    } else if (type === EVENTS.STEP_AFTER && action === ACTIONS.PREV) {
      setStepIndex(index - 1)
    }

    // Handle tour completion
    if (status === STATUS.FINISHED) {
      completeTour()
    }

    // Handle tour skip/close
    if (status === STATUS.SKIPPED || action === ACTIONS.CLOSE) {
      skipTour()
    }
  }

  if (!isTourActive || tourSteps.length === 0) {
    return null
  }

  return (
    <Joyride
      steps={tourSteps}
      stepIndex={currentStepIndex}
      run={isTourActive}
      continuous
      showProgress
      showSkipButton
      scrollToFirstStep
      disableOverlayClose
      callback={handleJoyrideCallback}
      tooltipComponent={TourTooltip}
      styles={tourStyles}
      floaterProps={{
        disableAnimation: false,
        styles: {
          floater: {
            filter: 'drop-shadow(0 4px 20px rgba(0, 0, 0, 0.25))',
          },
        },
      }}
    />
  )
}

/**
 * Start Tour Button
 * Reusable button to start a specific tour
 */
export function StartTourButton({ tourId, children, className = '' }) {
  const { startTour, completedTours } = useOnboarding()
  const isCompleted = completedTours.includes(tourId)

  return (
    <button
      className={`start-tour-btn ${className} ${isCompleted ? 'start-tour-btn--completed' : ''}`}
      onClick={() => startTour(tourId)}
    >
      {children || (isCompleted ? 'Replay Tour' : 'Take Tour')}
    </button>
  )
}
