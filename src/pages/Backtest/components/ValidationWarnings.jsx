import { AlertCircle, AlertTriangle, Info, CheckCircle, Lightbulb } from 'lucide-react'
import './ValidationWarnings.css'

/**
 * Validation Warnings Component
 * Displays warnings, errors, and suggestions from backtest validation
 */
export function ValidationWarnings({ validation }) {
  if (!validation) return null

  const { warnings = [], errors = [], suggestions = [], summary } = validation

  // Don't show if everything is valid with no warnings
  if (errors.length === 0 && warnings.length === 0 && suggestions.length === 0) {
    return null
  }

  const getIcon = severity => {
    switch (severity) {
      case 'error':
        return <AlertCircle size={16} />
      case 'warning':
        return <AlertTriangle size={16} />
      case 'info':
        return <Info size={16} />
      default:
        return <Info size={16} />
    }
  }

  const getSummaryIcon = status => {
    switch (status) {
      case 'error':
        return <AlertCircle size={20} />
      case 'warning':
        return <AlertTriangle size={20} />
      case 'info':
        return <Info size={20} />
      case 'success':
        return <CheckCircle size={20} />
      default:
        return <Info size={20} />
    }
  }

  return (
    <div className={`validation-warnings ${summary?.status || 'info'}`}>
      {summary && (
        <div className={`validation-summary ${summary.status}`}>
          {getSummaryIcon(summary.status)}
          <div className="summary-content">
            <span className="summary-title">{summary.title}</span>
            <span className="summary-message">{summary.message}</span>
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="validation-section errors">
          {errors.map((error, i) => (
            <div key={i} className="validation-item error">
              {getIcon('error')}
              <span>{error.message}</span>
            </div>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="validation-section warnings">
          {warnings.map((warning, i) => (
            <div key={i} className={`validation-item ${warning.severity}`}>
              {getIcon(warning.severity)}
              <span>{warning.message}</span>
            </div>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="validation-section suggestions">
          <div className="suggestions-header">
            <Lightbulb size={14} />
            <span>Suggestions</span>
          </div>
          <ul className="suggestions-list">
            {suggestions.map((suggestion, i) => (
              <li key={i}>{suggestion}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default ValidationWarnings
