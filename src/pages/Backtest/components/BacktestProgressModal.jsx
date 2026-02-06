import { useState, useEffect, useMemo } from 'react'
import {
  X,
  Download,
  BarChart2,
  Activity,
  Calculator,
  CheckCircle2,
  Loader2,
  Clock,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react'
import './BacktestProgressModal.css'

/**
 * Enhanced Backtest Progress Modal
 *
 * Shows detailed progress during backtest execution including:
 * - Step indicators (Fetching → Indicators → Strategy → Metrics)
 * - Real-time stats (bars processed, current date, trades so far)
 * - Cancel button with confirmation
 * - Estimated time remaining
 */

const STEPS = [
  {
    id: 'fetching',
    label: 'Fetching Data',
    icon: Download,
    description: 'Loading historical price data',
  },
  {
    id: 'indicators',
    label: 'Indicators',
    icon: Activity,
    description: 'Calculating technical indicators',
  },
  { id: 'strategy', label: 'Strategy', icon: BarChart2, description: 'Running trading logic' },
  {
    id: 'metrics',
    label: 'Metrics',
    icon: Calculator,
    description: 'Computing performance metrics',
  },
  { id: 'complete', label: 'Complete', icon: CheckCircle2, description: 'Backtest finished' },
]

export function BacktestProgressModal({
  progress,
  isRunning,
  onCancel,
  onClose,
  symbols = [],
  startDate,
  endDate,
}) {
  const [startTime] = useState(Date.now())
  const [elapsedTime, setElapsedTime] = useState(0)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)

  // Update elapsed time every second
  useEffect(() => {
    if (!isRunning) return

    const interval = setInterval(() => {
      setElapsedTime(Date.now() - startTime)
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning, startTime])

  // Calculate step index
  const currentStepIndex = useMemo(() => {
    if (!progress.step) return 0
    const index = STEPS.findIndex(s => s.id === progress.step)
    return index >= 0 ? index : 0
  }, [progress.step])

  // Estimate remaining time
  const estimatedRemaining = useMemo(() => {
    if (progress.progress <= 0 || elapsedTime <= 0) return null
    const totalEstimated = (elapsedTime / progress.progress) * 100
    const remaining = totalEstimated - elapsedTime
    return Math.max(0, Math.round(remaining / 1000))
  }, [progress.progress, elapsedTime])

  // Format time display
  const formatTime = ms => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`
    }
    return `${seconds}s`
  }

  const formatRemainingTime = seconds => {
    if (seconds === null) return 'Calculating...'
    if (seconds < 5) return 'Almost done...'
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    if (minutes > 0) {
      return `~${minutes}m ${remainingSeconds}s remaining`
    }
    return `~${seconds}s remaining`
  }

  const handleCancel = () => {
    if (showCancelConfirm) {
      onCancel?.()
      onClose?.()
    } else {
      setShowCancelConfirm(true)
    }
  }

  if (!isRunning && progress.progress >= 100) {
    return null
  }

  return (
    <div className="progress-modal-overlay">
      <div className="progress-modal">
        <div className="progress-modal-header">
          <h3>
            <Loader2 size={20} className="spin" />
            Running Backtest
          </h3>
          <button className="close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="progress-modal-content">
          {/* Step Indicators */}
          <div className="step-indicators">
            {STEPS.slice(0, 4).map((step, idx) => {
              const StepIcon = step.icon
              const isActive = idx === currentStepIndex
              const isComplete = idx < currentStepIndex || progress.step === 'complete'

              return (
                <div
                  key={step.id}
                  className={`step-item ${isActive ? 'active' : ''} ${isComplete ? 'complete' : ''}`}
                >
                  <div className="step-icon">
                    {isComplete ? (
                      <CheckCircle2 size={20} />
                    ) : isActive ? (
                      <Loader2 size={20} className="spin" />
                    ) : (
                      <StepIcon size={20} />
                    )}
                  </div>
                  <div className="step-info">
                    <span className="step-label">{step.label}</span>
                    <span className="step-desc">{step.description}</span>
                  </div>
                  {idx < 3 && <div className={`step-connector ${isComplete ? 'complete' : ''}`} />}
                </div>
              )
            })}
          </div>

          {/* Progress Bar */}
          <div className="progress-section">
            <div className="progress-header">
              <span className="progress-message">{progress.message || 'Processing...'}</span>
              <span className="progress-percent">{Math.round(progress.progress)}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress.progress}%` }} />
            </div>
          </div>

          {/* Stats Grid */}
          <div className="stats-grid">
            <div className="stat-item">
              <Clock size={16} />
              <div className="stat-content">
                <span className="stat-label">Elapsed Time</span>
                <span className="stat-value">{formatTime(elapsedTime)}</span>
              </div>
            </div>
            <div className="stat-item">
              <TrendingUp size={16} />
              <div className="stat-content">
                <span className="stat-label">Time Remaining</span>
                <span className="stat-value">{formatRemainingTime(estimatedRemaining)}</span>
              </div>
            </div>
            {progress.currentDate && (
              <div className="stat-item">
                <Activity size={16} />
                <div className="stat-content">
                  <span className="stat-label">Processing Date</span>
                  <span className="stat-value">{progress.currentDate}</span>
                </div>
              </div>
            )}
            {progress.tradesCount !== undefined && (
              <div className="stat-item">
                <BarChart2 size={16} />
                <div className="stat-content">
                  <span className="stat-label">Trades Found</span>
                  <span className="stat-value">{progress.tradesCount}</span>
                </div>
              </div>
            )}
          </div>

          {/* Configuration Summary */}
          <div className="config-summary">
            <span className="config-label">Testing:</span>
            <span className="config-value">
              {symbols.slice(0, 3).join(', ')}
              {symbols.length > 3 && ` +${symbols.length - 3} more`}
            </span>
            {startDate && endDate && (
              <>
                <span className="config-separator">•</span>
                <span className="config-value">
                  {startDate} to {endDate}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="progress-modal-footer">
          {showCancelConfirm ? (
            <div className="cancel-confirm">
              <AlertTriangle size={16} />
              <span>Are you sure you want to cancel?</span>
              <button className="btn-cancel-yes" onClick={handleCancel}>
                Yes, Cancel
              </button>
              <button className="btn-cancel-no" onClick={() => setShowCancelConfirm(false)}>
                Continue
              </button>
            </div>
          ) : (
            <button className="btn-cancel" onClick={handleCancel}>
              <X size={14} />
              Cancel Backtest
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default BacktestProgressModal
