/**
 * FeedPoll Component
 * Displays a poll with voting functionality
 */

import { User, Clock } from 'lucide-react'
import { formatRelativeTime } from '../../utils/formatters'

export function FeedPoll({ poll, onVote }) {
  const { id, username, question, options, votes, totalVotes, userVote, endsAt, createdAt } = poll

  const isExpired = new Date(endsAt) < new Date()
  const hasVoted = userVote !== null && userVote !== undefined

  // Calculate time remaining
  const getTimeRemaining = () => {
    const now = new Date()
    const end = new Date(endsAt)
    const diff = end - now

    if (diff <= 0) return 'Ended'

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(hours / 24)

    if (days > 0) return `${days}d remaining`
    return `${hours}h remaining`
  }

  const handleVote = (optionIndex) => {
    if (hasVoted || isExpired) return
    onVote(id, optionIndex)
  }

  return (
    <div className="feed-poll">
      <div className="feed-poll-header">
        <div className="feed-poll-user">
          <div className="avatar-placeholder small">
            <User size={14} />
          </div>
          <span className="feed-poll-username">{username}</span>
          <span className="feed-poll-time">{formatRelativeTime(createdAt)}</span>
        </div>
      </div>

      <div className="feed-poll-question">{question}</div>

      <div className="feed-poll-options">
        {options.map((option, index) => {
          const voteCount = votes[index] || 0
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0
          const isSelected = userVote === index

          return (
            <button
              key={index}
              className={`feed-poll-option ${hasVoted || isExpired ? 'voted' : ''} ${isSelected ? 'selected' : ''}`}
              onClick={() => handleVote(index)}
              disabled={hasVoted || isExpired}
            >
              <div
                className="feed-poll-option-fill"
                style={{ width: hasVoted || isExpired ? `${percentage}%` : '0%' }}
              />
              <span className="feed-poll-option-text">{option}</span>
              {(hasVoted || isExpired) && (
                <span className="feed-poll-option-percent">{percentage}%</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="feed-poll-footer">
        <span className="feed-poll-votes">{totalVotes.toLocaleString()} votes</span>
        <span className="feed-poll-time-remaining">
          <Clock size={12} />
          {getTimeRemaining()}
        </span>
      </div>
    </div>
  )
}

export default FeedPoll
