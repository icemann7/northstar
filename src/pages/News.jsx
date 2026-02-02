import { useState } from 'react'
import { Search, ExternalLink, Clock, Newspaper, RefreshCw } from 'lucide-react'
import Card from '../components/common/Card'
import { useNews } from '../hooks/useNews'

const categories = [
  { id: 'all', label: 'All News' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'economy', label: 'Economy' },
]

function News() {
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const { news, isLoading, error, refresh, providers, hasProviders } = useNews({
    category: activeCategory,
    limit: 80,
    refreshInterval: 5 * 60 * 1000, // 5 minutes
  })

  const filteredNews = news.filter(item => {
    const matchesCategory =
      activeCategory === 'all' ||
      item.category === activeCategory ||
      (activeCategory === 'stocks' &&
        item.tags?.some(t => ['AAPL', 'GOOGL', 'MSFT', 'NVDA', 'TSLA', 'AMZN'].includes(t))) ||
      (activeCategory === 'crypto' &&
        item.tags?.some(t => ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DeFi'].includes(t))) ||
      (activeCategory === 'economy' &&
        item.tags?.some(t =>
          ['Fed', 'Jobs', 'Employment', 'Economy', 'Interest Rates'].includes(t)
        ))

    const matchesSearch =
      searchQuery === '' ||
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.summary?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags?.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))

    return matchesCategory && matchesSearch
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-header-content">
          <div>
            <h1 className="page-title">News</h1>
            <p className="page-subtitle">Stay updated with the latest financial news</p>
          </div>
          <div className="news-header-actions">
            {hasProviders && (
              <div className="news-providers">
                {providers.map(p => (
                  <span
                    key={p.name}
                    className={`provider-badge ${p.available ? 'active' : 'inactive'}`}
                  >
                    {p.name === 'newsapi' ? 'NewsAPI' : 'Finnhub'}
                  </span>
                ))}
              </div>
            )}
            <button className="btn btn-ghost btn-sm" onClick={refresh} disabled={isLoading}>
              <RefreshCw size={16} className={isLoading ? 'spinning' : ''} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="news-controls">
        <div className="news-categories">
          {categories.map(cat => (
            <button
              key={cat.id}
              className={`category-btn ${activeCategory === cat.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="search-input-wrapper">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search news..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="news-error">
          <p>Error loading news: {error}</p>
        </div>
      )}

      {isLoading && news.length === 0 ? (
        <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
          <div className="loading-spinner" />
          <h3 className="empty-state-title">Loading news...</h3>
        </div>
      ) : filteredNews.length > 0 ? (
        <div className="news-grid">
          {filteredNews.map(item => (
            <Card key={item.id} className="news-card">
              <article
                className={`news-article ${expandedId === item.id ? 'expanded' : ''}`}
                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                onKeyDown={e =>
                  e.key === 'Enter' && setExpandedId(expandedId === item.id ? null : item.id)
                }
                role="button"
                tabIndex={0}
              >
                <div className="news-article-header">
                  <div className="news-source-badge">{item.source || '--'}</div>
                  {item.apiSource && <span className="news-api-badge">{item.apiSource}</span>}
                  <div className="news-time">
                    <Clock size={12} />
                    {item.timestamp || '--'}
                  </div>
                </div>

                <h3 className="news-article-title">{item.title || '--'}</h3>

                <p className={`news-article-summary ${expandedId === item.id ? 'expanded' : ''}`}>
                  {item.summary || '--'}
                </p>

                <div className="news-article-footer">
                  <div className="news-tags">
                    {item.tags?.map(tag => (
                      <span key={tag} className="news-tag">
                        {tag}
                      </span>
                    )) || null}
                  </div>

                  {item.url && item.url !== '#' && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                      onClick={e => e.stopPropagation()}
                    >
                      Read More
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </article>
            </Card>
          ))}
        </div>
      ) : (
        <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
          <Newspaper size={48} />
          <h3 className="empty-state-title">No news available</h3>
          <p className="empty-state-text">
            {!hasProviders
              ? 'Add VITE_NEWSAPI_KEY or VITE_FINNHUB_API_KEY to .env to see live news'
              : searchQuery
                ? 'Try a different search term or category'
                : 'No news articles found. Try refreshing.'}
          </p>
        </div>
      )}
    </div>
  )
}

export default News
