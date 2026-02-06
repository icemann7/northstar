/**
 * ToggleSwitch Component
 *
 * A reusable toggle switch for boolean settings.
 */

import { useId } from 'react'

function ToggleSwitch({ id, checked, onChange, disabled = false, label, description }) {
  const generatedId = useId()
  const inputId = id || generatedId

  return (
    <div className="toggle-switch-container">
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
      <label className="toggle-switch" htmlFor={inputId}>
        <input
          type="checkbox"
          id={inputId}
          checked={checked}
          onChange={e => onChange(e.target.checked)}
          disabled={disabled}
        />
        <span className="toggle-slider" />
      </label>
      {(label || description) && (
        <div className="toggle-text">
          {label && <span className="toggle-label">{label}</span>}
          {description && <span className="toggle-description">{description}</span>}
        </div>
      )}
    </div>
  )
}

export default ToggleSwitch
