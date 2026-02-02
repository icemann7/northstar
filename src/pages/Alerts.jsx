import React from 'react'
import AlertManager from '../components/Alerts/AlertManager'

/**
 * Alerts Page
 * Wrapper page for the AlertManager component
 */
export default function Alerts() {
  return (
    <div className="page-container" style={{ padding: 'var(--spacing-lg)' }}>
      <AlertManager />
    </div>
  )
}
