/**
 * CreatePollModal Component
 * Modal for creating a new poll
 */

import { useState } from 'react'
import { X, Plus, Minus, BarChart3 } from 'lucide-react'
import { createPoll } from '../../services/feed/feedService'

export function CreatePollModal({ onClose, onSubmit }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [duration, setDuration] = useState('24h')
  const [submitting, setSubmitting] = useState(false)

  const handleAddOption = () => {
    if (options.length < 4) {
      setOptions([...options, ''])
    }
  }

  const handleRemoveOption = index => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index))
    }
  }

  const handleOptionChange = (index, value) => {
    const newOptions = [...options]
    newOptions[index] = value
    setOptions(newOptions)
  }

  const getDurationMs = () => {
    const durations = {
      '1h': 3600000,
      '6h': 21600000,
      '24h': 86400000,
      '3d': 259200000,
      '7d': 604800000,
    }
    return durations[duration] || 86400000
  }

  const handleSubmit = async () => {
    const trimmedQuestion = question.trim()
    const trimmedOptions = options.map(o => o.trim()).filter(o => o.length > 0)

    if (!trimmedQuestion || trimmedOptions.length < 2) return

    setSubmitting(true)
    try {
      const poll = await createPoll(
        trimmedQuestion,
        trimmedOptions,
        'current-user',
        getDurationMs()
      )
      onSubmit({
        ...poll,
        username: 'You',
        userVote: null,
      })
    } catch (error) {
      console.error('[CreatePoll] Failed:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const isValid = question.trim().length > 0 && options.filter(o => o.trim().length > 0).length >= 2

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      onKeyDown={e => e.key === 'Escape' && onClose()}
      role="presentation"
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="modal-content create-poll-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-poll-title"
      >
        <div className="modal-header">
          <h3 id="create-poll-title">Create Poll</h3>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label htmlFor="poll-question">Question</label>
            <input
              id="poll-question"
              type="text"
              className="form-input"
              placeholder="Ask a question..."
              value={question}
              onChange={e => setQuestion(e.target.value)}
              maxLength={200}
            />
          </div>

          <div className="form-group" role="group" aria-labelledby="poll-options-label">
            <span id="poll-options-label" className="label-text">
              Options
            </span>
            <div className="poll-options-list">
              {options.map((option, index) => (
                <div key={index} className="poll-option-input">
                  <input
                    type="text"
                    className="form-input"
                    placeholder={`Option ${index + 1}`}
                    value={option}
                    onChange={e => handleOptionChange(index, e.target.value)}
                    maxLength={50}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => handleRemoveOption(index)}
                    >
                      <Minus size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {options.length < 4 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm add-option-btn"
                onClick={handleAddOption}
              >
                <Plus size={14} />
                Add Option
              </button>
            )}
          </div>

          <div className="form-group" role="group" aria-labelledby="poll-duration-label">
            <span id="poll-duration-label" className="label-text">
              Duration
            </span>
            <div className="duration-options">
              {['1h', '6h', '24h', '3d', '7d'].map(d => (
                <button
                  key={d}
                  type="button"
                  className={`duration-btn ${duration === d ? 'active' : ''}`}
                  onClick={() => setDuration(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={!isValid || submitting}
          >
            <BarChart3 size={14} />
            {submitting ? 'Creating...' : 'Create Poll'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CreatePollModal
