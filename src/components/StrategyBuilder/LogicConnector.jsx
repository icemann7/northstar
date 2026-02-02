import React from 'react'

/**
 * LogicConnector Component
 * Toggle between AND/OR logic for combining conditions
 */
export default function LogicConnector({ logic, onChange }) {
  return (
    <div className="logic-connector">
      <button
        className={`logic-btn ${logic === 'AND' ? 'active' : ''}`}
        onClick={() => onChange('AND')}
      >
        AND
      </button>
      <button
        className={`logic-btn ${logic === 'OR' ? 'active' : ''}`}
        onClick={() => onChange('OR')}
      >
        OR
      </button>
    </div>
  )
}
