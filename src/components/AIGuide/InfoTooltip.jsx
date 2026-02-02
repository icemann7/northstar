import { useState, useRef, useEffect } from 'react'
import { HelpCircle, X, BookOpen, AlertTriangle, ChevronRight } from 'lucide-react'
import { getTerm, getRelatedTerms } from '../../data/financeGlossary'

/**
 * InfoTooltip Component
 * Displays educational finance content in a tooltip format
 * Part of the AI Guide system
 */
function InfoTooltip({ termKey, children, position = 'top' }) {
  const [isOpen, setIsOpen] = useState(false)
  const [showRelated, setShowRelated] = useState(false)
  const tooltipRef = useRef(null)
  const triggerRef = useRef(null)

  const term = getTerm(termKey)
  const relatedTerms = getRelatedTerms(termKey)

  // Close tooltip when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        tooltipRef.current &&
        !tooltipRef.current.contains(event.target) &&
        !triggerRef.current.contains(event.target)
      ) {
        setIsOpen(false)
        setShowRelated(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  if (!term) {
    return children || null
  }

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2'
  }

  return (
    <span className="info-tooltip-wrapper">
      <button
        ref={triggerRef}
        className="info-tooltip-trigger"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Learn about ${term.term}`}
      >
        {children || <HelpCircle size={14} />}
      </button>

      {isOpen && (
        <div
          ref={tooltipRef}
          className={`info-tooltip-popup ${positionClasses[position]}`}
        >
          {/* Header */}
          <div className="info-tooltip-header">
            <div className="info-tooltip-title">
              <BookOpen size={16} />
              <span>{term.term}</span>
            </div>
            <button
              className="info-tooltip-close"
              onClick={() => {
                setIsOpen(false)
                setShowRelated(false)
              }}
            >
              <X size={14} />
            </button>
          </div>

          {/* Content */}
          <div className="info-tooltip-content">
            <p className="info-tooltip-definition">{term.definition}</p>

            {term.formula && (
              <div className="info-tooltip-formula">
                <code>{term.formula}</code>
              </div>
            )}

            {term.example && (
              <div className="info-tooltip-example">
                <strong>Example:</strong> {term.example}
              </div>
            )}

            {term.interpretation && (
              <div className="info-tooltip-interpretation">
                <strong>How to read it:</strong>
                <ul>
                  {Object.entries(term.interpretation).map(([key, value]) => (
                    <li key={key}>
                      <span className="interpretation-key">{key}:</span> {value}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {term.warning && (
              <div className="info-tooltip-warning">
                <AlertTriangle size={14} />
                <span>{term.warning}</span>
              </div>
            )}

            {/* Related Terms */}
            {relatedTerms.length > 0 && (
              <div className="info-tooltip-related">
                <button
                  className="related-toggle"
                  onClick={() => setShowRelated(!showRelated)}
                >
                  <span>Related terms ({relatedTerms.length})</span>
                  <ChevronRight
                    size={14}
                    className={showRelated ? 'rotated' : ''}
                  />
                </button>

                {showRelated && (
                  <div className="related-terms-list">
                    {relatedTerms.map(related => (
                      <div key={related.key} className="related-term-item">
                        <strong>{related.term}</strong>
                        <p>{related.definition.substring(0, 100)}...</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        .info-tooltip-wrapper {
          position: relative;
          display: inline-flex;
          align-items: center;
        }

        .info-tooltip-trigger {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 2px;
          border-radius: 50%;
          transition: color var(--transition-fast), background var(--transition-fast);
        }

        .info-tooltip-trigger:hover {
          color: var(--accent-primary);
          background: var(--bg-tertiary);
        }

        .info-tooltip-popup {
          position: absolute;
          z-index: 1000;
          width: 320px;
          background: var(--bg-secondary);
          border: 1px solid var(--border-primary);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-lg);
          overflow: hidden;
        }

        .info-tooltip-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: var(--spacing-sm) var(--spacing-md);
          background: var(--bg-tertiary);
          border-bottom: 1px solid var(--border-primary);
        }

        .info-tooltip-title {
          display: flex;
          align-items: center;
          gap: var(--spacing-xs);
          font-weight: 600;
          color: var(--text-primary);
        }

        .info-tooltip-title svg {
          color: var(--accent-primary);
        }

        .info-tooltip-close {
          display: flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 4px;
          border-radius: var(--radius-sm);
        }

        .info-tooltip-close:hover {
          background: var(--bg-primary);
          color: var(--text-primary);
        }

        .info-tooltip-content {
          padding: var(--spacing-md);
          font-size: var(--font-size-sm);
          color: var(--text-secondary);
          max-height: 400px;
          overflow-y: auto;
        }

        .info-tooltip-definition {
          color: var(--text-primary);
          line-height: 1.5;
          margin-bottom: var(--spacing-sm);
        }

        .info-tooltip-formula {
          background: var(--bg-primary);
          padding: var(--spacing-xs) var(--spacing-sm);
          border-radius: var(--radius-sm);
          margin-bottom: var(--spacing-sm);
          font-family: 'Fira Code', monospace;
          font-size: var(--font-size-xs);
        }

        .info-tooltip-example {
          background: var(--bg-tertiary);
          padding: var(--spacing-sm);
          border-radius: var(--radius-sm);
          margin-bottom: var(--spacing-sm);
          border-left: 3px solid var(--accent-primary);
        }

        .info-tooltip-example strong {
          color: var(--accent-primary);
          display: block;
          margin-bottom: 4px;
        }

        .info-tooltip-interpretation {
          margin-bottom: var(--spacing-sm);
        }

        .info-tooltip-interpretation strong {
          color: var(--text-primary);
          display: block;
          margin-bottom: 8px;
        }

        .info-tooltip-interpretation ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .info-tooltip-interpretation li {
          padding: 4px 0;
          border-bottom: 1px solid var(--border-primary);
        }

        .info-tooltip-interpretation li:last-child {
          border-bottom: none;
        }

        .interpretation-key {
          font-weight: 500;
          color: var(--text-primary);
        }

        .info-tooltip-warning {
          display: flex;
          align-items: flex-start;
          gap: var(--spacing-xs);
          background: rgba(var(--accent-warning-rgb, 210, 153, 34), 0.1);
          padding: var(--spacing-sm);
          border-radius: var(--radius-sm);
          color: var(--accent-warning);
          margin-top: var(--spacing-sm);
        }

        .info-tooltip-warning svg {
          flex-shrink: 0;
          margin-top: 2px;
        }

        .info-tooltip-related {
          margin-top: var(--spacing-md);
          padding-top: var(--spacing-sm);
          border-top: 1px solid var(--border-primary);
        }

        .related-toggle {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: var(--spacing-xs) 0;
          font-size: var(--font-size-sm);
        }

        .related-toggle:hover {
          color: var(--accent-primary);
        }

        .related-toggle svg {
          transition: transform var(--transition-fast);
        }

        .related-toggle svg.rotated {
          transform: rotate(90deg);
        }

        .related-terms-list {
          margin-top: var(--spacing-sm);
        }

        .related-term-item {
          padding: var(--spacing-xs) var(--spacing-sm);
          background: var(--bg-tertiary);
          border-radius: var(--radius-sm);
          margin-bottom: var(--spacing-xs);
        }

        .related-term-item strong {
          color: var(--text-primary);
          font-size: var(--font-size-xs);
        }

        .related-term-item p {
          margin: 4px 0 0;
          font-size: var(--font-size-xs);
          color: var(--text-tertiary);
        }
      `}</style>
    </span>
  )
}

export default InfoTooltip
