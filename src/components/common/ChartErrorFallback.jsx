import { AlertTriangle, RotateCcw } from 'lucide-react'

/**
 * ChartErrorFallback - Shown when a chart component crashes
 * Provides retry button to re-mount the chart
 */
export default function ChartErrorFallback({ name, onRetry }) {
  return (
    <div className="chart-error-fallback">
      <AlertTriangle size={32} />
      <p className="chart-error-title">Chart failed to render</p>
      <span className="chart-error-detail">{name || 'This chart'} encountered an error</span>
      {onRetry && (
        <button className="chart-error-retry" onClick={onRetry}>
          <RotateCcw size={14} />
          Retry
        </button>
      )}
    </div>
  )
}
