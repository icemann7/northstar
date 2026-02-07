/**
 * Skeleton Loading Components
 *
 * Reusable skeleton placeholders for loading states.
 * Variants: rect, text, circle.
 */

export function Skeleton({ width, height, variant = 'rect', className = '' }) {
  const borderRadius =
    variant === 'circle' ? '50%' : variant === 'text' ? 'var(--radius-sm)' : 'var(--radius-md)'

  return (
    <div
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius }}
      aria-hidden="true"
    />
  )
}

export function MetricCardSkeleton() {
  return (
    <div className="metric-card skeleton-card">
      <Skeleton variant="rect" width={44} height={44} />
      <div className="metric-content">
        <Skeleton variant="text" width={80} height={20} />
        <Skeleton variant="text" width={100} height={12} />
      </div>
    </div>
  )
}

export function MetricsRowSkeleton() {
  return (
    <div className="metrics-row" aria-label="Loading metrics">
      {Array.from({ length: 6 }).map((_, i) => (
        <MetricCardSkeleton key={i} />
      ))}
    </div>
  )
}

export function ChartSkeleton() {
  return (
    <div className="skeleton-chart" aria-hidden="true">
      <Skeleton variant="rect" width="100%" height={400} />
    </div>
  )
}

export function TabsSkeleton() {
  return (
    <div
      className="skeleton-tabs"
      aria-hidden="true"
      style={{ display: 'flex', gap: 8, marginBottom: 16 }}
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} variant="text" width={80} height={32} />
      ))}
    </div>
  )
}
