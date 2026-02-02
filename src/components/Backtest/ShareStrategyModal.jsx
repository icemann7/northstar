/**
 * ShareStrategyModal Component
 * Modal for sharing a backtest strategy to the Social community
 */

import { useState } from 'react'
import {
  X,
  Share2,
  Tag,
  Globe,
  Lock,
  Users,
  TrendingUp,
  Activity,
  Target,
  AlertTriangle,
} from 'lucide-react'
import { publishStrategy, VISIBILITY, CATEGORIES } from '../../services/social/strategySharing'

const CATEGORY_OPTIONS = [
  { value: CATEGORIES.TREND_FOLLOWING, label: 'Trend Following' },
  { value: CATEGORIES.MEAN_REVERSION, label: 'Mean Reversion' },
  { value: CATEGORIES.MOMENTUM, label: 'Momentum' },
  { value: CATEGORIES.VALUE, label: 'Value' },
  { value: CATEGORIES.DIVIDEND, label: 'Dividend' },
  { value: CATEGORIES.CRYPTO, label: 'Crypto' },
  { value: CATEGORIES.OPTIONS, label: 'Options' },
  { value: CATEGORIES.QUANTITATIVE, label: 'Quantitative' },
  { value: CATEGORIES.FUNDAMENTAL, label: 'Fundamental' },
  { value: CATEGORIES.TECHNICAL, label: 'Technical' },
]

const COMMON_TAGS = [
  'beginner-friendly',
  'sma',
  'ema',
  'rsi',
  'macd',
  'momentum',
  'swing-trading',
  'day-trading',
  'long-term',
  'high-frequency',
  'low-risk',
  'volatility',
]

export default function ShareStrategyModal({ isOpen, onClose, backtestResults, strategyConfig }) {
  const [formData, setFormData] = useState({
    name: strategyConfig?.name || '',
    description: '',
    category: CATEGORIES.TECHNICAL,
    visibility: VISIBILITY.PUBLIC,
    tags: [],
  })
  const [customTag, setCustomTag] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)

  if (!isOpen) return null

  const handleTagToggle = tag => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter(t => t !== tag) : [...prev.tags, tag],
    }))
  }

  const handleAddCustomTag = () => {
    const tag = customTag.trim().toLowerCase().replace(/\s+/g, '-')
    if (tag && !formData.tags.includes(tag) && formData.tags.length < 5) {
      setFormData(prev => ({ ...prev, tags: [...prev.tags, tag] }))
      setCustomTag('')
    }
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      // Prepare backtest results summary for sharing
      const backtestSummary = backtestResults
        ? {
            totalReturn: backtestResults.totalReturn,
            sharpeRatio: backtestResults.sharpeRatio,
            maxDrawdown: backtestResults.maxDrawdown,
            winRate: backtestResults.winRate,
            profitFactor: backtestResults.profitFactor,
            totalTrades: backtestResults.totalTrades,
          }
        : null

      await publishStrategy({
        name: formData.name,
        description: formData.description,
        code: strategyConfig?.code || '',
        language: 'javascript',
        category: formData.category,
        visibility: formData.visibility,
        tags: formData.tags,
        backtestResults: backtestSummary,
      })

      setSuccess(true)
      setTimeout(() => {
        onClose()
        setSuccess(false)
      }, 2000)
    } catch (err) {
      setError(err.message || 'Failed to share strategy')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- modal click-outside-to-close pattern
    <div
      className="modal-overlay"
      onClick={onClose}
      onKeyDown={e => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- stops propagation to overlay */}
      <div className="share-strategy-modal" onClick={e => e.stopPropagation()} role="document">
        <div className="modal-header">
          <div className="modal-title">
            <Share2 size={20} />
            <h3>Share Strategy to Community</h3>
          </div>
          <button className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {success ? (
          <div className="share-success">
            <div className="success-icon">
              <Share2 size={48} />
            </div>
            <h4>Strategy Shared Successfully!</h4>
            <p>Your strategy is now visible in the Social community.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {/* Performance Preview */}
            {backtestResults && (
              <div className="performance-preview">
                <h4>Strategy Performance</h4>
                <div className="preview-metrics">
                  <div className="preview-metric">
                    <TrendingUp size={14} />
                    <span
                      className={`value ${backtestResults.totalReturn >= 0 ? 'positive' : 'negative'}`}
                    >
                      {backtestResults.totalReturn >= 0 ? '+' : ''}
                      {backtestResults.totalReturn}%
                    </span>
                    <span className="label">Return</span>
                  </div>
                  <div className="preview-metric">
                    <Activity size={14} />
                    <span className="value">{backtestResults.sharpeRatio}</span>
                    <span className="label">Sharpe</span>
                  </div>
                  <div className="preview-metric">
                    <AlertTriangle size={14} />
                    <span className="value negative">{backtestResults.maxDrawdown}%</span>
                    <span className="label">Drawdown</span>
                  </div>
                  <div className="preview-metric">
                    <Target size={14} />
                    <span className="value">{backtestResults.winRate}%</span>
                    <span className="label">Win Rate</span>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="form-error">
                <AlertTriangle size={14} />
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="strategy-name">Strategy Name *</label>
              <input
                id="strategy-name"
                type="text"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                placeholder="My Awesome Strategy"
                required
                maxLength={100}
              />
            </div>

            <div className="form-group">
              <label htmlFor="strategy-description">Description</label>
              <textarea
                id="strategy-description"
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe your strategy, its approach, and when it works best..."
                rows={4}
                maxLength={500}
              />
              <span className="char-count">{formData.description.length}/500</span>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="strategy-category">Category</label>
                <select
                  id="strategy-category"
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                >
                  {CATEGORY_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <span className="label-text">Visibility</span>
                <div className="visibility-options">
                  <label
                    className={`visibility-option ${formData.visibility === VISIBILITY.PUBLIC ? 'active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value={VISIBILITY.PUBLIC}
                      checked={formData.visibility === VISIBILITY.PUBLIC}
                      onChange={e => setFormData({ ...formData, visibility: e.target.value })}
                    />
                    <Globe size={14} />
                    <span>Public</span>
                  </label>
                  <label
                    className={`visibility-option ${formData.visibility === VISIBILITY.FOLLOWERS ? 'active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value={VISIBILITY.FOLLOWERS}
                      checked={formData.visibility === VISIBILITY.FOLLOWERS}
                      onChange={e => setFormData({ ...formData, visibility: e.target.value })}
                    />
                    <Users size={14} />
                    <span>Followers</span>
                  </label>
                  <label
                    className={`visibility-option ${formData.visibility === VISIBILITY.PRIVATE ? 'active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value={VISIBILITY.PRIVATE}
                      checked={formData.visibility === VISIBILITY.PRIVATE}
                      onChange={e => setFormData({ ...formData, visibility: e.target.value })}
                    />
                    <Lock size={14} />
                    <span>Private</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="form-group">
              <span className="label-text">
                <Tag size={14} />
                Tags (max 5)
              </span>
              <div className="tags-container">
                <div className="selected-tags">
                  {formData.tags.map(tag => (
                    <span
                      key={tag}
                      className="tag selected"
                      role="button"
                      tabIndex={0}
                      onClick={() => handleTagToggle(tag)}
                      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && handleTagToggle(tag)}
                    >
                      {tag}
                      <X size={10} />
                    </span>
                  ))}
                </div>
                <div className="tag-suggestions">
                  {COMMON_TAGS.filter(t => !formData.tags.includes(t))
                    .slice(0, 8)
                    .map(tag => (
                      <span
                        key={tag}
                        className="tag"
                        role="button"
                        tabIndex={0}
                        onClick={() => formData.tags.length < 5 && handleTagToggle(tag)}
                        onKeyDown={e =>
                          (e.key === 'Enter' || e.key === ' ') &&
                          formData.tags.length < 5 &&
                          handleTagToggle(tag)
                        }
                      >
                        {tag}
                      </span>
                    ))}
                </div>
                <div className="custom-tag-input">
                  <input
                    type="text"
                    value={customTag}
                    onChange={e => setCustomTag(e.target.value)}
                    placeholder="Add custom tag..."
                    onKeyPress={e =>
                      e.key === 'Enter' && (e.preventDefault(), handleAddCustomTag())
                    }
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    disabled={formData.tags.length >= 5}
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || !formData.name}
              >
                {isSubmitting ? 'Sharing...' : 'Share Strategy'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
