/**
 * CreatePostModal Component
 * Modal for creating a new post
 */

import { useState } from 'react'
import { X, Send, DollarSign } from 'lucide-react'
import { createPost } from '../../services/feed/feedService'

export function CreatePostModal({ onClose, onSubmit }) {
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!content.trim()) return

    setSubmitting(true)
    try {
      const post = await createPost(content, 'current-user')
      onSubmit({
        ...post,
        username: 'You',
        avatar: null,
        isLiked: false,
      })
    } catch (error) {
      console.error('[CreatePost] Failed:', error)
    } finally {
      setSubmitting(false)
    }
  }

  // Count characters
  const charCount = content.length
  const maxChars = 500
  const isOverLimit = charCount > maxChars

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      onKeyDown={e => e.key === 'Escape' && onClose()}
      role="presentation"
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="modal-content create-post-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-post-title"
      >
        <div className="modal-header">
          <h3 id="create-post-title">Create Post</h3>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="create-post-textarea">
            <textarea
              placeholder="Share your thoughts about the market..."
              value={content}
              onChange={e => setContent(e.target.value)}
              rows={4}
              maxLength={maxChars + 100}
            />
          </div>

          <div className="create-post-hints">
            <span className="hint">
              <DollarSign size={12} />
              Use $SYMBOL to link stocks (e.g., $AAPL)
            </span>
          </div>

          <div className="create-post-footer">
            <span className={`char-count ${isOverLimit ? 'over-limit' : ''}`}>
              {charCount}/{maxChars}
            </span>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={!content.trim() || isOverLimit || submitting}
          >
            <Send size={14} />
            {submitting ? 'Posting...' : 'Post'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CreatePostModal
