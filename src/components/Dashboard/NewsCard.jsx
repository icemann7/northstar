import { Newspaper, ExternalLink } from 'lucide-react'
import Card from '../common/Card'
import { newsItems } from '../../data/dummyData'

function NewsCard() {
  return (
    <Card>
      <Card.Header
        title="News Feed"
        icon={Newspaper}
        actions={
          <button className="btn btn-ghost btn-sm">
            View All
            <ExternalLink size={12} />
          </button>
        }
      />
      <Card.Body noPadding>
        <div className="news-list">
          {newsItems.map((item) => (
            <article key={item.id} className="news-item">
              <div className="news-item-header">
                <span className="news-item-source">{item.source}</span>
                <span className="news-item-time">{item.timestamp}</span>
              </div>
              <h3 className="news-item-title">{item.title}</h3>
              <p className="news-item-summary">{item.summary}</p>
              <div className="news-item-tags">
                {item.tags.map((tag) => (
                  <span key={tag} className="news-tag">{tag}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </Card.Body>
    </Card>
  )
}

export default NewsCard
