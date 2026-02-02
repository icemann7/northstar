/**
 * LoadingSpinner - Suspense fallback for lazy-loaded components
 *
 * Used as the fallback UI while route chunks are loading.
 */

import { Loader2 } from 'lucide-react'

export default function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="loading-spinner-container">
      <div className="loading-spinner-content">
        <Loader2 className="loading-spinner-icon spin" size={32} />
        <span className="loading-spinner-message">{message}</span>
      </div>
    </div>
  )
}

/**
 * PageLoadingSpinner - Full page loading state for route transitions
 */
export function PageLoadingSpinner() {
  return (
    <div className="page-loading-spinner">
      <div className="loading-spinner-content">
        <Loader2 className="loading-spinner-icon spin" size={40} />
        <span className="loading-spinner-message">Loading page...</span>
      </div>
    </div>
  )
}
