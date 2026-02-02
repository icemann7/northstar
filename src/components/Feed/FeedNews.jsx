/**
 * FeedNews Component
 * Displays a news article card
 */

import { ExternalLink, Clock, Newspaper } from 'lucide-react'
import { formatRelativeTime } from '../../utils/formatters'

export function FeedNews({ news }) {
  const { title, source, publishedAt, type, url } = news

  // Get icon based on news type
  const getTypeIcon = () => {
    switch (type) {
      case 'analyst':
        return '📊'
      case 'options':
        return '📈'
      case 'corporate':
        return '🏢'
      case 'interview':
        return '🎤'
      case 'institutional':
        return '🏛️'
      default:
        return '📰'
    }
  }

  return (
    <div className="feed-news">
      <div className="feed-news-icon">
        <span>{getTypeIcon()}</span>
      </div>

      <div className="feed-news-content">
        <div className="feed-news-source">
          <Newspaper size={12} />
          <span>{source}</span>
          {news.apiSource && (
            <span className="feed-news-api">via {news.apiSource}</span>
          )}
          <span className="feed-news-time">
            <Clock size={10} />
            {formatRelativeTime(publishedAt)}
          </span>
        </div>

        <h4 className="feed-news-title">{title}</h4>

        <div className="feed-news-actions">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="feed-news-link"
            onClick={e => {
              if (url === '#') {
                e.preventDefault()
              }
            }}
          >
            Read more
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </div>
  )
}

export default FeedNews
