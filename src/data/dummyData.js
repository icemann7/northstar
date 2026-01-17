// Dummy data for Northstar v2 Dashboard

export const watchlistStocks = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    price: 178.52,
    change: 2.34,
    changePercent: 1.33,
    volume: '52.3M',
    marketCap: '2.78T'
  },
  {
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    price: 141.80,
    change: -0.92,
    changePercent: -0.64,
    volume: '18.2M',
    marketCap: '1.76T'
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corp.',
    price: 378.91,
    change: 4.12,
    changePercent: 1.10,
    volume: '22.1M',
    marketCap: '2.82T'
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    price: 487.21,
    change: 12.45,
    changePercent: 2.62,
    volume: '45.8M',
    marketCap: '1.21T'
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com Inc.',
    price: 154.32,
    change: -1.23,
    changePercent: -0.79,
    volume: '38.9M',
    marketCap: '1.59T'
  },
  {
    symbol: 'TSLA',
    name: 'Tesla Inc.',
    price: 248.50,
    change: 8.75,
    changePercent: 3.65,
    volume: '112.4M',
    marketCap: '791.2B'
  },
]

export const watchlistCrypto = [
  {
    id: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    price: 43250.00,
    change: 1250.00,
    changePercent: 2.98,
    volume: '$28.4B',
    marketCap: '$847.2B'
  },
  {
    id: 'ethereum',
    symbol: 'ETH',
    name: 'Ethereum',
    price: 2280.50,
    change: -45.20,
    changePercent: -1.94,
    volume: '$12.1B',
    marketCap: '$274.1B'
  },
  {
    id: 'solana',
    symbol: 'SOL',
    name: 'Solana',
    price: 98.45,
    change: 5.32,
    changePercent: 5.71,
    volume: '$2.8B',
    marketCap: '$42.3B'
  },
  {
    id: 'ripple',
    symbol: 'XRP',
    name: 'Ripple',
    price: 0.62,
    change: 0.03,
    changePercent: 5.08,
    volume: '$1.9B',
    marketCap: '$33.8B'
  },
  {
    id: 'cardano',
    symbol: 'ADA',
    name: 'Cardano',
    price: 0.58,
    change: -0.02,
    changePercent: -3.33,
    volume: '$456M',
    marketCap: '$20.4B'
  },
]

export const marketIndices = [
  {
    symbol: 'SPY',
    name: 'S&P 500',
    price: 4783.45,
    change: 12.34,
    changePercent: 0.26
  },
  {
    symbol: 'QQQ',
    name: 'NASDAQ',
    price: 16742.39,
    change: 45.67,
    changePercent: 0.27
  },
  {
    symbol: 'DIA',
    name: 'DOW',
    price: 37545.33,
    change: -23.12,
    changePercent: -0.06
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    price: 43250.00,
    change: 1250.00,
    changePercent: 2.98
  },
]

export const newsItems = [
  {
    id: 1,
    title: 'Fed Signals Potential Rate Cuts in 2024 as Inflation Cools',
    source: 'Reuters',
    timestamp: '2 hours ago',
    summary: 'Federal Reserve officials indicated they may begin cutting interest rates in 2024 as inflation continues to ease toward their 2% target.',
    tags: ['Fed', 'Interest Rates', 'Economy'],
    url: '#'
  },
  {
    id: 2,
    title: 'NVIDIA Reports Record Revenue on AI Chip Demand Surge',
    source: 'Bloomberg',
    timestamp: '4 hours ago',
    summary: 'NVIDIA posted record quarterly revenue of $22.1 billion, driven by unprecedented demand for its AI accelerator chips from data centers.',
    tags: ['NVDA', 'AI', 'Earnings'],
    url: '#'
  },
  {
    id: 3,
    title: 'Bitcoin ETF Inflows Hit New Weekly Record',
    source: 'CoinDesk',
    timestamp: '5 hours ago',
    summary: 'Spot Bitcoin ETFs saw their largest weekly inflows since approval, with over $1.2 billion in new investments.',
    tags: ['BTC', 'ETF', 'Crypto'],
    url: '#'
  },
  {
    id: 4,
    title: 'Apple Vision Pro Launches Amid Mixed Early Reviews',
    source: 'TechCrunch',
    timestamp: '8 hours ago',
    summary: 'Apple\'s $3,499 mixed reality headset hits stores, with reviewers praising the display quality but questioning the price point.',
    tags: ['AAPL', 'VR', 'Product Launch'],
    url: '#'
  },
  {
    id: 5,
    title: 'Oil Prices Rise on Middle East Supply Concerns',
    source: 'Financial Times',
    timestamp: '10 hours ago',
    summary: 'Crude oil futures climbed 2% as ongoing tensions in the Red Sea region raised concerns about global supply disruptions.',
    tags: ['Oil', 'Commodities', 'Geopolitics'],
    url: '#'
  },
]

export const marketCatalogStocks = [
  { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ' },
  { symbol: 'MSFT', name: 'Microsoft Corp.', exchange: 'NASDAQ' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', exchange: 'NASDAQ' },
  { symbol: 'META', name: 'Meta Platforms', exchange: 'NASDAQ' },
  { symbol: 'TSLA', name: 'Tesla Inc.', exchange: 'NASDAQ' },
  { symbol: 'JPM', name: 'JPMorgan Chase', exchange: 'NYSE' },
  { symbol: 'V', name: 'Visa Inc.', exchange: 'NYSE' },
  { symbol: 'BRK.B', name: 'Berkshire Hathaway', exchange: 'NYSE' },
  { symbol: 'UNH', name: 'UnitedHealth Group', exchange: 'NYSE' },
  { symbol: 'XOM', name: 'Exxon Mobil', exchange: 'NYSE' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', exchange: 'NYSE' },
  { symbol: 'PG', name: 'Procter & Gamble', exchange: 'NYSE' },
  { symbol: 'KO', name: 'Coca-Cola', exchange: 'NYSE' },
  { symbol: 'PEP', name: 'PepsiCo', exchange: 'NASDAQ' },
  { symbol: 'AVGO', name: 'Broadcom Inc.', exchange: 'NASDAQ' },
  { symbol: 'COST', name: 'Costco Wholesale', exchange: 'NASDAQ' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF', exchange: 'ARCA' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', exchange: 'NASDAQ' },
]

export const marketCatalogCrypto = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', marketCapRank: 1 },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', marketCapRank: 2 },
  { id: 'tether', symbol: 'USDT', name: 'Tether', marketCapRank: 3 },
  { id: 'binancecoin', symbol: 'BNB', name: 'BNB', marketCapRank: 4 },
  { id: 'solana', symbol: 'SOL', name: 'Solana', marketCapRank: 5 },
  { id: 'usd-coin', symbol: 'USDC', name: 'USD Coin', marketCapRank: 6 },
  { id: 'ripple', symbol: 'XRP', name: 'XRP', marketCapRank: 7 },
  { id: 'cardano', symbol: 'ADA', name: 'Cardano', marketCapRank: 8 },
  { id: 'avalanche-2', symbol: 'AVAX', name: 'Avalanche', marketCapRank: 9 },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin', marketCapRank: 10 },
  { id: 'tron', symbol: 'TRX', name: 'TRON', marketCapRank: 11 },
  { id: 'polkadot', symbol: 'DOT', name: 'Polkadot', marketCapRank: 12 },
  { id: 'chainlink', symbol: 'LINK', name: 'Chainlink', marketCapRank: 13 },
  { id: 'polygon', symbol: 'MATIC', name: 'Polygon', marketCapRank: 14 },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin', marketCapRank: 15 },
]

export const portfolioStats = {
  totalValue: 125847.32,
  dayChange: 1523.45,
  dayChangePercent: 1.22,
  totalGain: 18432.67,
  totalGainPercent: 17.14,
  positions: 12,
  cashBalance: 8234.50,
}

export const topMovers = {
  gainers: [
    { symbol: 'SOL', change: 5.71 },
    { symbol: 'XRP', change: 5.08 },
    { symbol: 'TSLA', change: 3.65 },
  ],
  losers: [
    { symbol: 'ADA', change: -3.33 },
    { symbol: 'ETH', change: -1.94 },
    { symbol: 'AMZN', change: -0.79 },
  ],
}
