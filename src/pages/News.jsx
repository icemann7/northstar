import { useState } from 'react'
import { Search, ExternalLink, Clock, Filter } from 'lucide-react'
import Card from '../components/common/Card'
import { newsItems } from '../data/dummyData'

const categories = [
  { id: 'all', label: 'All News' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'economy', label: 'Economy' },
]

// Extended news data for the full page
const extendedNews = [
  ...newsItems,
  {
    id: 6,
    title: 'Tesla Announces Record Q4 Deliveries',
    source: 'CNBC',
    timestamp: '12 hours ago',
    summary: 'Tesla delivered a record number of vehicles in Q4, surpassing analyst expectations and boosting confidence in the EV maker.',
    tags: ['TSLA', 'EV', 'Earnings'],
    category: 'stocks',
    url: '#'
  },
  {
    id: 7,
    title: 'Ethereum Layer 2 Solutions See Surge in Activity',
    source: 'The Block',
    timestamp: '14 hours ago',
    summary: 'Layer 2 scaling solutions on Ethereum have seen a 300% increase in transaction volume as users seek lower fees.',
    tags: ['ETH', 'Layer 2', 'DeFi'],
    category: 'crypto',
    url: '#'
  },
  {
    id: 8,
    title: 'US Jobs Report Shows Strong Labor Market',
    source: 'Wall Street Journal',
    timestamp: '1 day ago',
    summary: 'The latest employment data shows continued strength in the US labor market, with unemployment remaining near historic lows.',
    tags: ['Jobs', 'Employment', 'Economy'],
    category: 'economy',
    url: '#'
  },
  {
    id: 9,
    title: 'Microsoft Cloud Revenue Beats Expectations',
    source: 'Bloomberg',
    timestamp: '1 day ago',
    summary: 'Microsoft Azure revenue grew 29% year-over-year, driven by strong enterprise demand for AI services.',
    tags: ['MSFT', 'Cloud', 'AI'],
    category: 'stocks',
    url: '#'
  },
  {
    id: 10,
    title: 'Solana DeFi TVL Reaches New All-Time High',
    source: 'CoinDesk',
    timestamp: '2 days ago',
    summary: 'Total value locked in Solana DeFi protocols has surpassed $2 billion, marking a new milestone for the ecosystem.',
    tags: ['SOL', 'DeFi', 'TVL'],
    category: 'crypto',
    url: '#'
  },
]

function News() {
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const filteredNews = extendedNews.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory ||
      (activeCategory === 'stocks' && item.tags.some(t => ['AAPL', 'GOOGL', 'MSFT', 'NVDA', 'TSLA', 'AMZN'].includes(t))) ||
      (activeCategory === 'crypto' && item.tags.some(t => ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DeFi'].includes(t))) ||
      (activeCategory === 'economy' && item.tags.some(t => ['Fed', 'Jobs', 'Employment', 'Economy', 'Interest Rates'].includes(t)))

    const matchesSearch = searchQuery === '' ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))

    return matchesCategory && matchesSearch
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">News</h1>
        <p className="page-subtitle">Stay updated with the latest financial news</p>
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
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="news-grid">
        {filteredNews.map(item => (
          <Card key={item.id} className="news-card">
            <article
              className={`news-article ${expandedId === item.id ? 'expanded' : ''}`}
              onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
            >
              <div className="news-article-header">
                <div className="news-source-badge">{item.source}</div>
                <div className="news-time">
                  <Clock size={12} />
                  {item.timestamp}
                </div>
              </div>

              <h3 className="news-article-title">{item.title}</h3>

              <p className={`news-article-summary ${expandedId === item.id ? 'expanded' : ''}`}>
                {item.summary}
              </p>

              <div className="news-article-footer">
                <div className="news-tags">
                  {item.tags.map(tag => (
                    <span key={tag} className="news-tag">{tag}</span>
                  ))}
                </div>

                <button className="btn btn-ghost btn-sm" onClick={(e) => e.stopPropagation()}>
                  Read More
                  <ExternalLink size={12} />
                </button>
              </div>
            </article>
          </Card>
        ))}

        {filteredNews.length === 0 && (
          <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
            <Search size={48} />
            <h3 className="empty-state-title">No news found</h3>
            <p className="empty-state-text">Try a different search term or category</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default News
