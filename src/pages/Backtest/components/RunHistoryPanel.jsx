import { useState, useEffect, memo } from 'react'
import { History, Trash2, X, Clock, TrendingUp, BarChart3, Loader2 } from 'lucide-react'
import { getAllRuns, deleteRun, clearAllRuns } from '../../../services/backtest/runHistory'

/**
 * RunHistoryPanel - Slide-out panel listing past backtest runs
 * Stored in IndexedDB, max 25 entries with FIFO eviction
 *
 * @param {boolean} show - Whether panel is open
 * @param {function} onClose - Close handler
 * @param {function} onLoadRun - Callback to load a run's config + results
 */
export const RunHistoryPanel = memo(function RunHistoryPanel({ show, onClose, onLoadRun }) {
  const [runs, setRuns] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (show) {
      setLoading(true)
      getAllRuns()
        .then(setRuns)
        .finally(() => setLoading(false))
    }
  }, [show])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    await deleteRun(id)
    setRuns(prev => prev.filter(r => r.id !== id))
  }

  const handleClearAll = async () => {
    await clearAllRuns()
    setRuns([])
  }

  const handleLoad = run => {
    onLoadRun(run)
    onClose()
  }

  const formatDate = ts => {
    const d = new Date(ts)
    const now = new Date()
    const diffMs = now - d
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return d.toLocaleDateString()
  }

  if (!show) return null

  return (
    <div className="run-history-overlay" onClick={onClose}>
      <div
        className="run-history-panel"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label="Run History"
      >
        <div className="run-history-header">
          <h3>
            <History size={16} />
            Run History
          </h3>
          <div className="run-history-header-actions">
            {runs.length > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={handleClearAll}
                title="Clear all history"
              >
                <Trash2 size={12} />
                Clear All
              </button>
            )}
            <button
              className="btn btn-ghost btn-sm"
              onClick={onClose}
              aria-label="Close history panel"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="run-history-list">
          {loading ? (
            <div className="run-history-empty">
              <Loader2 size={20} className="spin" />
              <span>Loading history...</span>
            </div>
          ) : runs.length === 0 ? (
            <div className="run-history-empty">
              <History size={24} />
              <span>No previous runs</span>
              <small>Run a backtest to save it here</small>
            </div>
          ) : (
            runs.map(run => (
              <div
                key={run.id}
                className="run-history-item"
                onClick={() => handleLoad(run)}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleLoad(run)
                  }
                }}
                title="Click to load this run"
              >
                <div className="run-history-item-header">
                  <span className="run-history-strategy">{run.config?.strategy || 'Unknown'}</span>
                  <span className="run-history-time">
                    <Clock size={10} />
                    {formatDate(run.timestamp)}
                  </span>
                </div>
                <div className="run-history-symbols">
                  {(run.config?.symbols || []).slice(0, 4).map(s => (
                    <span key={s} className="run-history-symbol-chip">
                      {s}
                    </span>
                  ))}
                  {(run.config?.symbols || []).length > 4 && (
                    <span className="run-history-symbol-chip more">
                      +{run.config.symbols.length - 4}
                    </span>
                  )}
                </div>
                <div className="run-history-metrics">
                  {run.results?.totalReturn != null && (
                    <span
                      className={`run-history-metric ${parseFloat(run.results.totalReturn) >= 0 ? 'positive' : 'negative'}`}
                    >
                      <TrendingUp size={10} />
                      {parseFloat(run.results.totalReturn) >= 0 ? '+' : ''}
                      {parseFloat(run.results.totalReturn).toFixed(2)}%
                    </span>
                  )}
                  {run.results?.sharpeRatio != null && (
                    <span className="run-history-metric">
                      <BarChart3 size={10} />
                      Sharpe: {parseFloat(run.results.sharpeRatio).toFixed(2)}
                    </span>
                  )}
                  {run.results?.winRate != null && (
                    <span className="run-history-metric">
                      Win: {parseFloat(run.results.winRate).toFixed(1)}%
                    </span>
                  )}
                </div>
                <button
                  className="run-history-delete"
                  onClick={e => handleDelete(e, run.id)}
                  title="Delete this run"
                  aria-label="Delete run"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="run-history-footer">
          <small>{runs.length} / 25 runs stored</small>
        </div>
      </div>
    </div>
  )
})
