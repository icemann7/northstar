import { useNavigate } from 'react-router-dom'
import { Newspaper, ExternalLink } from 'lucide-react'
import Card from '../common/Card'
import { useNews } from '../../hooks/useNews'

function NewsCard() {
  const navigate = useNavigate()
  const { news, isLoading, hasProviders } = useNews({ limit: 5 })

  // Limit to 5 items for dashboard view
  const displayNews = news.slice(0, 5)

  return (
    <Card>
      <Card.Header
        title="News Feed"
        icon={Newspaper}
        actions={
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => navigate('/news')}
          >
            View All
            <ExternalLink size={12} />
          </button>
        }
      />
      <Card.Body noPadding>
        <div className="news-list">
          {isLoading && displayNews.length === 0 ? (
            <div className="empty-state compact">
              <div className="loading-spinner" />
              <p className="empty-state-text">Loading news...</p>
            </div>
          ) : displayNews.length > 0 ? (
            displayNews.map((item) => (
              <article key={item.id} className="news-item">
                <div className="news-item-header">
                  <span className="news-item-source">{item.source || '--'}</span>
                  {item.apiSource && (
                    <span className="news-item-api">{item.apiSource}</span>
                  )}
                  <span className="news-item-time">{item.timestamp || '--'}</span>
                </div>
                <h3 className="news-item-title">{item.title || '--'}</h3>
                <p className="news-item-summary">{item.summary || '--'}</p>
                <div className="news-item-tags">
                  {item.tags?.map((tag) => (
                    <span key={tag} className="news-tag">{tag}</span>
                  )) || null}
                </div>
              </article>
            ))
          ) : (
            <div className="empty-state compact">
              <Newspaper size={24} />
              <p className="empty-state-text">
                {hasProviders ? 'No news available' : 'Configure news API keys'}
              </p>
            </div>
          )}
        </div>
      </Card.Body>
    </Card>
  )
}

export default NewsCard
