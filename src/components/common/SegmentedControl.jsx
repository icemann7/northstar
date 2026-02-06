import { useId } from 'react'

/**
 * SegmentedControl - Accessible segmented toggle control
 *
 * Robinhood-style segmented control for mutually exclusive options.
 * Uses tablist/tab ARIA pattern for accessibility.
 *
 * @param {Object} props
 * @param {Array} props.options - Array of { value, label, icon? } objects
 * @param {string} props.value - Currently selected value
 * @param {function} props.onChange - Callback when selection changes
 * @param {string} [props.size='md'] - Size variant: 'sm', 'md', 'lg'
 * @param {string} [props.className] - Additional CSS classes
 * @param {string} [props.ariaLabel] - Accessible label for the control
 */
export default function SegmentedControl({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
  ariaLabel = 'Options',
}) {
  const id = useId()

  const handleKeyDown = (e, index) => {
    let newIndex = index

    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault()
        newIndex = index === 0 ? options.length - 1 : index - 1
        break
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault()
        newIndex = index === options.length - 1 ? 0 : index + 1
        break
      case 'Home':
        e.preventDefault()
        newIndex = 0
        break
      case 'End':
        e.preventDefault()
        newIndex = options.length - 1
        break
      default:
        return
    }

    onChange(options[newIndex].value)
    // Focus the new tab
    document.getElementById(`${id}-tab-${newIndex}`)?.focus()
  }

  return (
    <div
      className={`segmented-control segmented-control--${size} ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value
        const Icon = option.icon

        return (
          <button
            key={option.value}
            id={`${id}-tab-${index}`}
            className={`segmented-control-option ${isSelected ? 'active' : ''}`}
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={e => handleKeyDown(e, index)}
          >
            {Icon && <Icon size={size === 'sm' ? 12 : size === 'lg' ? 18 : 14} />}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
