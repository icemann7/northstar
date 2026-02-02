#!/usr/bin/env python3
"""
Northstar v2 - Historical Data Fetcher
Fetches OHLCV data for stocks (via yfinance) and crypto (via CryptoDataDownload)

Usage:
    python scripts/fetch_historical_data.py [--stocks] [--crypto] [--all]

Requirements:
    pip install yfinance pandas requests
"""

import os
import sys
import argparse
import requests
import time
from pathlib import Path
from datetime import datetime, timedelta

# Try to import optional dependencies
try:
    import yfinance as yf
    YFINANCE_AVAILABLE = True
except ImportError:
    YFINANCE_AVAILABLE = False
    print("Warning: yfinance not installed. Stock data fetching disabled.")
    print("Install with: pip install yfinance")

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False
    print("Warning: pandas not installed. Some features disabled.")
    print("Install with: pip install pandas")

# ============================================================================
# CONFIGURATION
# ============================================================================

# Project root (relative to this script)
PROJECT_ROOT = Path(__file__).parent.parent
CRYPTO_DIR = PROJECT_ROOT / "public" / "data" / "historical" / "crypto"
STOCKS_DIR = PROJECT_ROOT / "public" / "data" / "historical" / "stocks"

# Date range for historical data
START_DATE = "2020-01-01"
END_DATE = datetime.now().strftime("%Y-%m-%d")

# Crypto pairs to fetch (CoinGecko IDs mapped to Binance symbols)
CRYPTO_PAIRS = {
    "bitcoin": "BTCUSDT",
    "ethereum": "ETHUSDT",
    "solana": "SOLUSDT",
    "ripple": "XRPUSDT",
    "cardano": "ADAUSDT",
    "dogecoin": "DOGEUSDT",
}

# Stock tickers to fetch
STOCK_TICKERS = [
    "AAPL", "GOOGL", "MSFT", "AMZN", "NVDA", "TSLA", "META", "SPY"
]

# ============================================================================
# CRYPTO DATA FETCHER (CryptoDataDownload)
# ============================================================================

def fetch_crypto_from_cryptodatadownload(symbol: str, output_dir: Path) -> bool:
    """
    Fetch crypto OHLCV data from CryptoDataDownload (free CSV downloads)
    """
    base_url = "https://www.cryptodatadownload.com/cdd/"
    url = f"{base_url}Binance_{symbol}_d.csv"

    print(f"  Fetching {symbol} from CryptoDataDownload...")

    try:
        response = requests.get(url, timeout=30)

        if response.status_code == 200:
            # Skip first line (attribution comment)
            lines = response.text.split('\n')
            if lines[0].startswith('https'):
                csv_content = '\n'.join(lines[1:])
            else:
                csv_content = response.text

            # Normalize CSV to standard format
            normalized = normalize_crypto_csv(csv_content, symbol)

            filepath = output_dir / f"{symbol}_daily.csv"
            with open(filepath, 'w') as f:
                f.write(normalized)

            print(f"    ✓ Saved {filepath.name}")
            return True
        else:
            print(f"    ✗ HTTP {response.status_code}")
            return False

    except Exception as e:
        print(f"    ✗ Error: {e}")
        return False


def normalize_crypto_csv(csv_content: str, symbol: str) -> str:
    """
    Normalize crypto CSV to standard format:
    date,open,high,low,close,volume
    """
    lines = csv_content.strip().split('\n')
    if not lines:
        return ""

    # Parse header
    header = lines[0].lower().split(',')

    # Find column indices
    date_idx = next((i for i, h in enumerate(header) if 'date' in h), None)
    open_idx = next((i for i, h in enumerate(header) if h == 'open'), None)
    high_idx = next((i for i, h in enumerate(header) if h == 'high'), None)
    low_idx = next((i for i, h in enumerate(header) if h == 'low'), None)
    close_idx = next((i for i, h in enumerate(header) if h == 'close'), None)
    vol_idx = next((i for i, h in enumerate(header) if 'volume' in h and 'quote' not in h), None)

    if None in [date_idx, open_idx, high_idx, low_idx, close_idx]:
        print(f"    Warning: Could not parse CSV headers for {symbol}")
        return csv_content

    # Build normalized CSV
    normalized_lines = ["date,open,high,low,close,volume,symbol"]

    for line in lines[1:]:
        if not line.strip():
            continue

        values = line.split(',')
        if len(values) <= max(date_idx, open_idx, high_idx, low_idx, close_idx):
            continue

        try:
            date = values[date_idx].strip()
            open_price = float(values[open_idx])
            high_price = float(values[high_idx])
            low_price = float(values[low_idx])
            close_price = float(values[close_idx])
            volume = float(values[vol_idx]) if vol_idx and vol_idx < len(values) else 0

            normalized_lines.append(f"{date},{open_price},{high_price},{low_price},{close_price},{volume},{symbol}")
        except (ValueError, IndexError):
            continue

    return '\n'.join(normalized_lines)


def fetch_crypto_from_coingecko(coin_id: str, symbol: str, output_dir: Path) -> bool:
    """
    Fallback: Fetch crypto data from CoinGecko API (free tier, limited history)
    """
    print(f"  Fetching {symbol} from CoinGecko (fallback)...")

    # CoinGecko free tier: max 365 days
    url = f"https://api.coingecko.com/api/v3/coins/{coin_id}/market_chart"
    params = {
        "vs_currency": "usd",
        "days": 365,
        "interval": "daily"
    }

    try:
        response = requests.get(url, params=params, timeout=30)

        if response.status_code == 200:
            data = response.json()
            prices = data.get('prices', [])
            volumes = data.get('total_volumes', [])

            if not prices:
                print(f"    ✗ No price data returned")
                return False

            # Build CSV
            lines = ["date,open,high,low,close,volume,symbol"]

            for i, (timestamp, price) in enumerate(prices):
                date = datetime.fromtimestamp(timestamp / 1000).strftime('%Y-%m-%d')
                volume = volumes[i][1] if i < len(volumes) else 0
                # CoinGecko free tier doesn't have OHLC, so use close for all
                lines.append(f"{date},{price},{price},{price},{price},{volume},{symbol}")

            filepath = output_dir / f"{symbol}_daily.csv"
            with open(filepath, 'w') as f:
                f.write('\n'.join(lines))

            print(f"    ✓ Saved {filepath.name} (CoinGecko fallback - OHLC approximated)")
            return True
        else:
            print(f"    ✗ HTTP {response.status_code}")
            return False

    except Exception as e:
        print(f"    ✗ Error: {e}")
        return False


def fetch_all_crypto():
    """Fetch all configured crypto pairs"""
    print("\n" + "=" * 60)
    print("FETCHING CRYPTOCURRENCY DATA")
    print("=" * 60)

    CRYPTO_DIR.mkdir(parents=True, exist_ok=True)

    success_count = 0
    for coin_id, binance_symbol in CRYPTO_PAIRS.items():
        # Try CryptoDataDownload first
        if fetch_crypto_from_cryptodatadownload(binance_symbol, CRYPTO_DIR):
            success_count += 1
        else:
            # Fallback to CoinGecko
            if fetch_crypto_from_coingecko(coin_id, binance_symbol, CRYPTO_DIR):
                success_count += 1

        # Rate limiting
        time.sleep(1)

    print(f"\n✓ Crypto: {success_count}/{len(CRYPTO_PAIRS)} pairs fetched")
    return success_count


# ============================================================================
# STOCK DATA FETCHER (yfinance)
# ============================================================================

def fetch_stock_data(ticker: str, output_dir: Path) -> bool:
    """
    Fetch stock OHLCV data from Yahoo Finance via yfinance
    """
    if not YFINANCE_AVAILABLE:
        print(f"  ✗ {ticker}: yfinance not available")
        return False

    print(f"  Fetching {ticker}...")

    try:
        data = yf.download(
            ticker,
            start=START_DATE,
            end=END_DATE,
            interval="1d",
            progress=False,
            auto_adjust=True  # Adjust for splits/dividends
        )

        if data.empty:
            print(f"    ✗ No data available")
            return False

        # Handle MultiIndex columns (yfinance returns tuple columns for single ticker)
        if isinstance(data.columns, pd.MultiIndex):
            # Flatten MultiIndex - take first level only
            data.columns = [col[0] if isinstance(col, tuple) else col for col in data.columns]

        # Normalize column names and add symbol
        data = data.reset_index()
        # Convert column names to lowercase strings
        data.columns = [str(c).lower() for c in data.columns]
        data['symbol'] = ticker

        # Rename 'adj close' to 'close' if present (auto_adjust=True means Close is already adjusted)
        if 'adj close' in data.columns:
            data = data.drop(columns=['close'])
            data = data.rename(columns={'adj close': 'close'})

        # Ensure column order
        columns = ['date', 'open', 'high', 'low', 'close', 'volume', 'symbol']
        data = data[[c for c in columns if c in data.columns]]

        # Format date
        data['date'] = pd.to_datetime(data['date']).dt.strftime('%Y-%m-%d')

        filepath = output_dir / f"{ticker}_daily.csv"
        data.to_csv(filepath, index=False)

        print(f"    ✓ Saved {filepath.name} ({len(data)} rows)")
        return True

    except Exception as e:
        print(f"    ✗ Error: {e}")
        import traceback
        traceback.print_exc()
        return False


def fetch_all_stocks():
    """Fetch all configured stock tickers"""
    print("\n" + "=" * 60)
    print("FETCHING STOCK MARKET DATA")
    print("=" * 60)

    if not YFINANCE_AVAILABLE:
        print("✗ yfinance not installed. Skipping stock data.")
        print("  Install with: pip install yfinance pandas")
        return 0

    STOCKS_DIR.mkdir(parents=True, exist_ok=True)

    success_count = 0
    for ticker in STOCK_TICKERS:
        if fetch_stock_data(ticker, STOCKS_DIR):
            success_count += 1

        # Rate limiting (Yahoo Finance can be aggressive with rate limits)
        time.sleep(0.5)

    print(f"\n✓ Stocks: {success_count}/{len(STOCK_TICKERS)} tickers fetched")
    return success_count


# ============================================================================
# MAIN
# ============================================================================

def main():
    parser = argparse.ArgumentParser(
        description="Fetch historical OHLCV data for Northstar backtest engine"
    )
    parser.add_argument("--stocks", action="store_true", help="Fetch stock data only")
    parser.add_argument("--crypto", action="store_true", help="Fetch crypto data only")
    parser.add_argument("--all", action="store_true", help="Fetch all data (default)")

    args = parser.parse_args()

    # Default to all if no specific flag
    if not args.stocks and not args.crypto:
        args.all = True

    print("=" * 60)
    print("NORTHSTAR v2 - HISTORICAL DATA FETCHER")
    print("=" * 60)
    print(f"Date range: {START_DATE} to {END_DATE}")
    print(f"Output directories:")
    print(f"  Crypto: {CRYPTO_DIR}")
    print(f"  Stocks: {STOCKS_DIR}")

    total_success = 0
    total_expected = 0

    if args.all or args.crypto:
        total_success += fetch_all_crypto()
        total_expected += len(CRYPTO_PAIRS)

    if args.all or args.stocks:
        total_success += fetch_all_stocks()
        total_expected += len(STOCK_TICKERS)

    print("\n" + "=" * 60)
    print(f"COMPLETE: {total_success}/{total_expected} datasets fetched")
    print("=" * 60)

    if total_success < total_expected:
        print("\nSome data could not be fetched. Check the logs above for details.")
        print("The backtest engine will fall back to API calls for missing data.")

    return 0 if total_success == total_expected else 1


if __name__ == "__main__":
    sys.exit(main())
