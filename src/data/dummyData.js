/**
 * Market Catalog Data
 * Static reference data for symbol lookups and search fallbacks.
 * NO price data - all prices must come from real APIs.
 */

// Stock symbol catalog for search fallback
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

// Crypto catalog for search fallback (CoinGecko IDs)
export const marketCatalogCrypto = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', marketCapRank: 1 },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', marketCapRank: 2 },
  { id: 'tether', symbol: 'USDT', name: 'Tether', marketCapRank: 3 },
  { id: 'bnb', symbol: 'BNB', name: 'BNB', marketCapRank: 4 },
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
