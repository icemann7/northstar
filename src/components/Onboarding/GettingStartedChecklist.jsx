/**
 * Getting Started Checklist
 *
 * Progress tracker for new user onboarding tasks.
 * Displays in dashboard for users who haven't completed onboarding.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Circle, ChevronDown, ChevronUp, Play, X, Sparkles } from 'lucide-react'
import { useOnboarding } from '../../contexts/OnboardingContext'
import './GettingStartedChecklist.css'

/**
 * Individual checklist item
 */
function ChecklistItem({ item, onComplete, onStartTour }) {
  const navigate = useNavigate()

  const handleClick = () => {
    if (item.completed) return

    if (item.tourId) {
      onStartTour(item.tourId)
    } else if (item.action === 'navigate' && item.path) {
      navigate(item.path)
      // Mark as complete when navigating (user engaged with the feature)
      onComplete(item.id)
    }
  }

  return (
    <button
      className={`checklist-item ${item.completed ? 'checklist-item--completed' : ''}`}
      onClick={handleClick}
      disabled={item.completed}
    >
      <div className="checklist-item__icon">
        {item.completed ? (
          <CheckCircle2 size={20} className="checklist-item__check" />
        ) : (
          <Circle size={20} />
        )}
      </div>

      <div className="checklist-item__content">
        <span className="checklist-item__title">{item.title}</span>
        <span className="checklist-item__description">{item.description}</span>
      </div>

      {!item.completed && item.tourId && (
        <div className="checklist-item__action">
          <Play size={14} />
        </div>
      )}
    </button>
  )
}

/**
 * Getting Started Checklist Component
 */
export default function GettingStartedChecklist({ collapsible = true }) {
  const _navigate = useNavigate()
  const { checklistItems, hasCompletedOnboarding, startTour, completeChecklistItem } =
    useOnboarding()

  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)

  // Don't show if completed or dismissed
  if (hasCompletedOnboarding || isDismissed) {
    return null
  }

  const completedCount = checklistItems.filter(item => item.completed).length
  const totalCount = checklistItems.length
  const progressPercent = (completedCount / totalCount) * 100

  const handleStartTour = tourId => {
    startTour(tourId)
  }

  const handleDismiss = () => {
    setIsDismissed(true)
  }

  return (
    <div className="getting-started">
      <div className="getting-started__header">
        <div className="getting-started__title-row">
          <Sparkles size={18} className="getting-started__icon" />
          <h3 className="getting-started__title">Getting Started</h3>
          <span className="getting-started__count">
            {completedCount} / {totalCount}
          </span>
        </div>

        <div className="getting-started__actions">
          {collapsible && (
            <button
              className="getting-started__toggle"
              onClick={() => setIsCollapsed(!isCollapsed)}
              aria-label={isCollapsed ? 'Expand' : 'Collapse'}
            >
              {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
            </button>
          )}
          <button className="getting-started__dismiss" onClick={handleDismiss} aria-label="Dismiss">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="getting-started__progress">
        <div className="getting-started__progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {!isCollapsed && (
        <div className="getting-started__items">
          {checklistItems.map(item => (
            <ChecklistItem
              key={item.id}
              item={item}
              onComplete={completeChecklistItem}
              onStartTour={handleStartTour}
            />
          ))}
        </div>
      )}

      {!isCollapsed && completedCount === totalCount && (
        <div className="getting-started__complete">
          <CheckCircle2 size={24} />
          <span>All done! You&apos;re ready to go.</span>
        </div>
      )}
    </div>
  )
}

/**
 * Compact version for sidebar/navbar
 */
export function GettingStartedBadge() {
  const navigate = useNavigate()
  const { checklistItems, hasCompletedOnboarding } = useOnboarding()

  if (hasCompletedOnboarding) return null

  const completedCount = checklistItems.filter(item => item.completed).length
  const totalCount = checklistItems.length

  if (completedCount === totalCount) return null

  return (
    <button
      className="getting-started-badge"
      onClick={() => navigate('/dashboard')}
      title="Complete your getting started checklist"
    >
      <Sparkles size={14} />
      <span>
        {completedCount}/{totalCount}
      </span>
    </button>
  )
}
