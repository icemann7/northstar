/**
 * Finance Glossary
 * Educational content for AI Guide tooltips
 * Written to be understandable by beginners while still being accurate
 */

export const glossary = {
  // Core Concepts
  backtesting: {
    term: 'Backtesting',
    category: 'core',
    definition:
      'Testing a trading strategy on historical data to see how it would have performed in the past.',
    example:
      'If you backtest a strategy from 2020-2024 and it shows 50% returns, that means it would have made 50% if you had traded it during that time - but past performance does not guarantee future results.',
    warning:
      'A strategy that works perfectly in backtesting may fail in real trading. This is called "overfitting."',
    relatedTerms: ['overfitting', 'walkForward'],
  },

  overfitting: {
    term: 'Overfitting',
    category: 'core',
    definition:
      'When a strategy is too perfectly tuned to historical data and fails on new data. Like memorizing test answers instead of learning the material.',
    example:
      'A strategy that buys Apple stock every time it drops 2.3% on a Wednesday might work in backtesting but is likely overfitted - the pattern is too specific to repeat.',
    warning: 'High backtest returns (100%+) with many specific rules often indicate overfitting.',
    relatedTerms: ['backtesting', 'walkForward'],
  },

  walkForward: {
    term: 'Walk-Forward Validation',
    category: 'core',
    definition:
      'Testing a strategy on data it has never "seen" before to check if it actually works or is just overfitted.',
    example:
      "Split your data: develop the strategy on 2020-2022 data (in-sample), then test it on 2023-2024 data (out-of-sample). If it still works on the unseen 2023-2024 data, it's more likely to work in the future.",
    relatedTerms: ['overfitting', 'backtesting'],
  },

  monteCarlo: {
    term: 'Monte Carlo Simulation',
    category: 'core',
    definition:
      'A statistical technique that runs thousands of simulations by randomly reordering your trades to see how different the results could have been with different trade sequences.',
    example:
      'If your backtest shows 50% return with 10 trades, Monte Carlo shuffles those 10 trades thousands of times to show the range of possible outcomes - maybe the worst sequence gives 20% and the best gives 80%.',
    interpretation: {
      'High probability of profit (>60%)':
        'Strategy is robust - most trade orderings are profitable',
      'Low probability of profit (<40%)': 'Strategy may be lucky - many trade orderings lose money',
      'Your result in top 25%': 'You may have had favorable timing',
      'Your result in bottom 25%': 'Different trade timing could have been better',
    },
    warning:
      'Monte Carlo assumes trades are independent. If your trades depend on each other (e.g., scaling in/out), results may be less meaningful.',
    relatedTerms: ['backtesting', 'overfitting', 'walkForward'],
  },

  // Performance Metrics
  totalReturn: {
    term: 'Total Return',
    category: 'metrics',
    definition: 'The overall percentage gain or loss of your investment, including all trades.',
    formula: '(Ending Value - Starting Value) / Starting Value × 100',
    example: 'If you start with $10,000 and end with $12,000, your total return is 20%.',
  },

  sharpeRatio: {
    term: 'Sharpe Ratio',
    category: 'metrics',
    definition:
      'Measures risk-adjusted return. How much return you get for each unit of risk you take. Higher is better.',
    formula: '(Portfolio Return - Risk-Free Rate) / Portfolio Volatility',
    calculation: {
      riskFreeRate: '5% annual (based on 1-year T-bill)',
      annualization: 'Daily Sharpe × √252 (252 trading days/year)',
      fullFormula: 'Sharpe = (Avg Daily Return - Daily Rf) / Daily Std Dev × √252',
    },
    interpretation: {
      'Below 0': 'Strategy loses money on a risk-adjusted basis',
      '0-1': 'Poor to acceptable risk-adjusted returns',
      '1-2': 'Good risk-adjusted returns',
      '2-3': 'Very good risk-adjusted returns',
      'Above 3': 'Excellent, but verify - may indicate overfitting',
    },
    warning:
      'A Sharpe ratio above 3 in backtesting is suspicious and often means the strategy is overfit.',
    relatedTerms: ['sortinoRatio', 'maxDrawdown'],
  },

  sortinoRatio: {
    term: 'Sortino Ratio',
    category: 'metrics',
    definition:
      'Like Sharpe ratio, but only considers downside volatility. Better for strategies with asymmetric returns.',
    formula: '(Portfolio Return - Risk-Free Rate) / Downside Volatility',
    example:
      'If a strategy has big wins but small losses, Sortino will be higher than Sharpe, reflecting that the volatility is "good" volatility.',
    relatedTerms: ['sharpeRatio'],
  },

  maxDrawdown: {
    term: 'Maximum Drawdown',
    category: 'metrics',
    definition:
      'The largest peak-to-trough decline during the backtest period. Shows the worst-case scenario you would have experienced.',
    example:
      'If your portfolio went from $15,000 to $10,000 before recovering, your max drawdown is -33%. This is the most you would have been "down" at any point.',
    warning:
      'Even a profitable strategy can have large drawdowns. Can you stomach a 30% drop while waiting for recovery?',
    relatedTerms: ['calmarRatio'],
  },

  calmarRatio: {
    term: 'Calmar Ratio',
    category: 'metrics',
    definition:
      'Annual return divided by maximum drawdown. Shows how much you earn relative to the worst drop you experience.',
    formula: 'CAGR / |Max Drawdown|',
    interpretation: {
      'Below 0.5': 'Poor - big drawdowns relative to returns',
      '0.5-1.0': 'Acceptable',
      '1.0-2.0': 'Good',
      'Above 2.0': 'Excellent',
    },
    relatedTerms: ['maxDrawdown', 'cagr'],
  },

  valueAtRisk: {
    term: 'Value at Risk (VaR)',
    category: 'metrics',
    definition:
      "The maximum expected loss over a given period at a specified confidence level. VaR(95%) means there's only a 5% chance of losing more than this amount.",
    formula: 'Historical simulation: 5th percentile of daily returns',
    example:
      'If VaR(95%) is 2%, you can expect to lose no more than 2% of your portfolio on 95% of days.',
    warning:
      "VaR doesn't tell you how bad losses could be in that worst 5% - that's what CVaR addresses.",
    relatedTerms: ['conditionalVaR', 'maxDrawdown'],
  },

  conditionalVaR: {
    term: 'CVaR / Expected Shortfall',
    category: 'metrics',
    definition:
      'The average loss when losses exceed VaR. Also called Expected Shortfall (ES). Shows the expected loss in the worst scenarios.',
    formula: 'Average of losses worse than VaR threshold',
    example:
      'If VaR(95%) is 2% and CVaR is 3.5%, when the 5% worst days happen, you lose 3.5% on average (not just 2%).',
    interpretation: {
      'Close to VaR': 'Tail risk is manageable',
      'Much larger than VaR': 'Significant tail risk - extreme losses could be severe',
    },
    relatedTerms: ['valueAtRisk', 'maxDrawdown'],
  },

  ulcerIndex: {
    term: 'Ulcer Index',
    category: 'metrics',
    definition:
      'Measures the depth and duration of drawdowns. Named because watching deep, prolonged losses can give you ulcers. Lower is better.',
    formula: 'Square root of mean squared drawdown percentages',
    interpretation: {
      'Below 5': 'Low stress - shallow, short drawdowns',
      '5-10': 'Moderate stress',
      '10-15': 'High stress - significant drawdowns',
      'Above 15': 'Very high stress - severe or prolonged drawdowns',
    },
    warning:
      'Unlike standard deviation, Ulcer Index only penalizes downside movement, making it more relevant for assessing investor discomfort.',
    relatedTerms: ['maxDrawdown', 'sortinoRatio'],
  },

  omegaRatio: {
    term: 'Omega Ratio',
    category: 'metrics',
    definition:
      'The ratio of gains to losses relative to a threshold (usually 0%). Captures the entire return distribution, not just volatility.',
    formula: 'Sum of returns above threshold / Sum of returns below threshold',
    interpretation: {
      'Below 1.0': 'Losses outweigh gains',
      '1.0-2.0': 'Gains moderately exceed losses',
      '2.0-3.0': 'Strong positive skew',
      'Above 3.0': 'Excellent gain/loss ratio',
    },
    relatedTerms: ['profitFactor', 'sharpeRatio'],
  },

  tailRatio: {
    term: 'Tail Ratio',
    category: 'metrics',
    definition:
      'Compares the right tail (big gains) to the left tail (big losses) of the return distribution. Higher means better upside vs downside extremes.',
    formula: '95th percentile return / |5th percentile return|',
    interpretation: {
      'Below 0.8': 'Negative skew - extreme losses exceed extreme gains',
      '0.8-1.2': 'Symmetric tails',
      'Above 1.2': 'Positive skew - extreme gains exceed extreme losses',
    },
    relatedTerms: ['skewness', 'conditionalVaR'],
  },

  gainToPainRatio: {
    term: 'Gain to Pain Ratio',
    category: 'metrics',
    definition:
      'Total returns divided by sum of all monthly losses. Shows how much gain you get for each unit of "pain" (losses) experienced.',
    formula: 'Sum of all returns / |Sum of negative returns|',
    interpretation: {
      'Below 0.5': 'Too much pain for the gains',
      '0.5-1.0': 'Acceptable pain-to-gain tradeoff',
      '1.0-2.0': 'Good - gains significantly exceed pain',
      'Above 2.0': 'Excellent - high gains with low pain',
    },
    relatedTerms: ['profitFactor', 'ulcerIndex'],
  },

  skewness: {
    term: 'Skewness',
    category: 'metrics',
    definition:
      'Measures the asymmetry of the return distribution. Positive skew means more extreme gains than losses; negative skew is the opposite.',
    interpretation: {
      'Below -0.5': 'Negative skew - larger downside risk, avoid',
      '-0.5 to 0.5': 'Roughly symmetric returns',
      'Above 0.5': 'Positive skew - favorable, larger upside potential',
    },
    example:
      'Trend-following strategies often have positive skew (many small losses, few large gains). Mean reversion can have negative skew.',
    relatedTerms: ['kurtosis', 'tailRatio'],
  },

  kurtosis: {
    term: 'Kurtosis',
    category: 'metrics',
    definition:
      'Measures "fat tails" - how often extreme returns occur compared to a normal distribution. Higher kurtosis means more extreme events.',
    interpretation: {
      'Around 3': 'Normal distribution (mesokurtic)',
      'Below 3': 'Thin tails - fewer extremes than normal (platykurtic)',
      'Above 3': 'Fat tails - more extremes than normal (leptokurtic)',
    },
    warning:
      'High kurtosis means black swan events are more likely. Financial returns typically have kurtosis > 3.',
    relatedTerms: ['skewness', 'conditionalVaR'],
  },

  recoveryFactor: {
    term: 'Recovery Factor',
    category: 'metrics',
    definition:
      'Total profit divided by maximum drawdown. Shows how much profit the strategy generates per unit of maximum risk experienced.',
    formula: 'Net Profit / |Max Drawdown|',
    interpretation: {
      'Below 1': "Strategy hasn't recovered from its worst drawdown",
      '1-3': 'Moderate recovery efficiency',
      '3-5': 'Good recovery - profits well exceed worst loss',
      'Above 5': 'Excellent - strong profits relative to risk',
    },
    relatedTerms: ['maxDrawdown', 'calmarRatio'],
  },

  timeInMarket: {
    term: 'Time in Market',
    category: 'metrics',
    definition:
      'The percentage of time the strategy has capital deployed in positions versus holding cash.',
    example: 'If Time in Market is 60%, your capital was invested 60% of the time and in cash 40%.',
    interpretation: {
      'Below 30%': 'Very selective - mostly cash, few positions',
      '30-60%': 'Moderate activity',
      '60-90%': 'Active - usually invested',
      'Above 90%': 'Fully invested most of the time',
    },
    relatedTerms: ['totalTrades', 'avgHoldingPeriod'],
  },

  alpha: {
    term: 'Alpha',
    category: 'metrics',
    definition:
      'The excess return of a strategy compared to a benchmark, adjusted for risk. Positive alpha means the strategy adds value beyond what the market provides.',
    formula: 'Strategy Return - (Risk-Free Rate + Beta × (Market Return - Risk-Free Rate))',
    interpretation: {
      Negative: 'Strategy underperforms on risk-adjusted basis',
      'Around 0': 'Returns match expectations given risk level',
      Positive: 'Strategy generates true value-add above market risk',
    },
    example:
      'Alpha of 2% means the strategy beat the benchmark by 2% after accounting for market risk exposure.',
    relatedTerms: ['beta', 'sharpeRatio'],
  },

  beta: {
    term: 'Beta',
    category: 'metrics',
    definition:
      'Measures how much a strategy moves relative to the market. Beta of 1 means it moves with the market; below 1 is less volatile, above 1 is more volatile.',
    formula: 'Covariance(Strategy, Market) / Variance(Market)',
    interpretation: {
      'Below 0': 'Inverse relationship to market - rare for long-only strategies',
      '0-0.5': 'Low correlation - relatively market-neutral',
      '0.5-1.0': 'Moderate market exposure',
      '1.0-1.5': 'Moves with market but with some amplification',
      'Above 1.5': 'High market sensitivity - amplified moves',
    },
    relatedTerms: ['alpha', 'correlation'],
  },

  correlation: {
    term: 'Correlation',
    category: 'metrics',
    definition:
      "Measures how closely the strategy's returns move with the benchmark. Ranges from -1 (opposite) to +1 (identical).",
    interpretation: {
      '-1 to -0.5': 'Strong negative correlation - hedging potential',
      '-0.5 to 0.5': 'Low correlation - good for diversification',
      '0.5 to 0.8': 'Moderate positive correlation',
      '0.8 to 1.0': 'High correlation - moves similar to benchmark',
    },
    example:
      "Correlation of 0.85 means 85% of the strategy's movement can be explained by benchmark movement.",
    relatedTerms: ['beta', 'alpha'],
  },

  informationRatio: {
    term: 'Information Ratio',
    category: 'metrics',
    definition:
      'Alpha divided by tracking error. Measures how consistently a strategy beats its benchmark.',
    formula: 'Alpha / Tracking Error',
    interpretation: {
      'Below 0': 'Underperforming benchmark',
      '0-0.5': 'Slight outperformance with high variability',
      '0.5-1.0': 'Good - consistent outperformance',
      'Above 1.0': 'Excellent - strong, consistent alpha generation',
    },
    relatedTerms: ['alpha', 'sharpeRatio'],
  },

  treynorRatio: {
    term: 'Treynor Ratio',
    category: 'metrics',
    definition:
      'Measures excess return per unit of systematic (market) risk. Similar to Sharpe but uses beta instead of total volatility.',
    formula: '(Portfolio Return - Risk-Free Rate) / Beta',
    interpretation: {
      'Below 0': 'Underperforming risk-free rate',
      '0-0.1': 'Low reward for market risk taken',
      '0.1-0.2': 'Acceptable risk-adjusted return',
      'Above 0.2': 'Good return per unit of market risk',
    },
    example:
      'Treynor of 0.15 means for every 1 unit of market risk (beta), you earn 15% excess return.',
    relatedTerms: ['beta', 'sharpeRatio', 'alpha'],
  },

  rSquared: {
    term: 'R-Squared',
    category: 'metrics',
    definition:
      "The percentage of a strategy's movements that can be explained by movements in the benchmark. R² of 100% means the strategy perfectly follows the benchmark.",
    interpretation: {
      'Below 30%': 'Low correlation - strategy moves independently of benchmark',
      '30-70%': 'Moderate correlation',
      '70-90%': 'High correlation - mostly driven by benchmark',
      'Above 90%': 'Very high - almost identical to benchmark movement',
    },
    example: "R² of 85% means 85% of the strategy's variance is explained by the benchmark.",
    relatedTerms: ['correlation', 'beta', 'alpha'],
  },

  profitFactorNoLosses: {
    term: 'Profit Factor (No Losses)',
    category: 'metrics',
    definition:
      'When all trades are winners, profit factor becomes undefined (mathematically infinite) because there are no losses to divide by.',
    warning:
      'A backtest with no losing trades typically indicates too few trades, an unrealistically short test period, or severe overfitting. Real trading almost always has some losses.',
    example:
      'If you have 5 winning trades and 0 losing trades, profit factor cannot be calculated meaningfully.',
    relatedTerms: ['profitFactor', 'overfitting'],
  },

  winRate: {
    term: 'Win Rate',
    category: 'metrics',
    definition: 'The percentage of trades that made money.',
    formula: 'Winning Trades / Total Trades × 100',
    warning:
      'Win rate alone is meaningless. You can have 90% win rate but still lose money if your losses are much bigger than your wins.',
    relatedTerms: ['profitFactor', 'expectancy'],
  },

  profitFactor: {
    term: 'Profit Factor',
    category: 'metrics',
    definition:
      'Total profits divided by total losses. Shows how much you make for every dollar you lose.',
    formula: 'Gross Profits / Gross Losses',
    interpretation: {
      'Below 1.0': 'Strategy loses money overall',
      '1.0-1.5': 'Marginally profitable',
      '1.5-2.0': 'Good profitability',
      'Above 2.0': 'Excellent profitability',
    },
    relatedTerms: ['winRate', 'expectancy'],
  },

  totalTrades: {
    term: 'Total Trades',
    category: 'metrics',
    definition:
      'The total number of completed round-trip trades (buy and sell) during the backtest period.',
    interpretation: {
      'Very few (1-5)': 'Results may not be statistically significant - too small a sample',
      'Low (5-20)': 'Be cautious drawing conclusions - sample size is limited',
      'Moderate (20-50)': 'Reasonable sample for initial analysis',
      'High (50+)': 'Good sample size for statistical reliability',
    },
    warning:
      'More trades generally means more reliable statistics, but also more commission costs. A strategy with only 1-2 trades may have performed well by luck.',
    relatedTerms: ['winRate', 'profitFactor'],
  },

  expectancy: {
    term: 'Expectancy',
    category: 'metrics',
    definition: 'The average amount you can expect to win (or lose) per trade.',
    formula: '(Win Rate × Average Win) + (Loss Rate × Average Loss)',
    example:
      'If you win 40% of trades with $300 average win, and lose 60% with $150 average loss, expectancy = (0.4 × $300) + (0.6 × -$150) = $120 - $90 = $30 per trade.',
    relatedTerms: ['winRate', 'profitFactor'],
  },

  roundTripTrades: {
    term: 'Round-Trip Trades',
    category: 'metrics',
    definition:
      'A complete trade cycle: buying (or shorting) a position and then closing it. Each round-trip consists of an entry order and an exit order.',
    example:
      'If you see "3 (6)" it means 3 round-trip trades were completed, involving 6 total orders (3 buys + 3 sells). Win rate and P&L are calculated from completed round-trips.',
    warning:
      'The number in parentheses shows total orders if it differs from round-trips (e.g., when positions are still open).',
    relatedTerms: ['totalTrades', 'winRate'],
  },

  totalSlippageCosts: {
    term: 'Total Slippage Costs',
    category: 'metrics',
    definition:
      'The cumulative cost of slippage across all trades. Slippage is the difference between your expected execution price and the actual price you get.',
    example:
      'If you expected to buy at $100 but filled at $100.10, and sell at $110 but filled at $109.90, your slippage was $0.10 + $0.10 = $0.20 per share.',
    formula: 'Sum of |Actual Price - Expected Price| × Shares for all trades',
    relatedTerms: ['slippage', 'transactionCosts'],
  },

  maxDrawdownEquity: {
    term: 'Max Drawdown (Equity-Based)',
    category: 'metrics',
    definition:
      'Maximum peak-to-trough decline in the equity curve, including unrealized gains and losses from open positions.',
    example:
      'If your account peaked at $15,000, dropped to $12,000 while holding an open position, then recovered to $16,000, max drawdown is -20% even if the trade was eventually profitable.',
    warning:
      'This measures the worst paper loss you experienced, not just closed trade losses. A 100% win rate is possible with significant intra-trade drawdown.',
    relatedTerms: ['maxDrawdown', 'winRate'],
  },

  timeInMarketEquityBased: {
    term: 'Time in Market (Equity-Based)',
    category: 'metrics',
    definition: 'Percentage of total backtest days where you held at least one open position.',
    formula: 'Days with Open Positions / Total Backtest Days × 100',
    example:
      'If your backtest is 252 trading days and you held positions for 63 days total, Time in Market is 25%.',
    interpretation: {
      'Below 10%': 'Very selective - strategy waits for specific conditions',
      '10-30%': 'Active but not always in market',
      '30-70%': 'Frequently engaged in the market',
      'Above 70%': 'Almost always holding positions',
    },
    relatedTerms: ['avgHoldingPeriod', 'totalTrades'],
  },

  // Technical Indicators
  rsi: {
    term: 'RSI (Relative Strength Index)',
    category: 'indicators',
    definition:
      'Momentum indicator measuring speed and magnitude of price changes. Ranges from 0 to 100.',
    interpretation: {
      'Below 30': 'Oversold - price may be due for a bounce',
      '30-70': 'Neutral zone',
      'Above 70': 'Overbought - price may be due for a pullback',
    },
    warning:
      "In strong trends, RSI can stay overbought or oversold for extended periods. Don't blindly buy because RSI is low.",
    relatedTerms: ['macd', 'bollingerBands'],
  },

  sma: {
    term: 'SMA (Simple Moving Average)',
    category: 'indicators',
    definition:
      'Average price over a specified number of periods. Smooths out price data to show the trend.',
    example:
      'A 50-day SMA adds up the last 50 closing prices and divides by 50. When price is above the SMA, the short-term trend is up.',
    relatedTerms: ['ema', 'goldenCross'],
  },

  ema: {
    term: 'EMA (Exponential Moving Average)',
    category: 'indicators',
    definition: 'Like SMA, but gives more weight to recent prices. Reacts faster to price changes.',
    example:
      'A 12-day EMA responds quicker to recent price moves than a 12-day SMA, making it popular for shorter-term trading.',
    relatedTerms: ['sma', 'macd'],
  },

  macd: {
    term: 'MACD (Moving Average Convergence Divergence)',
    category: 'indicators',
    definition:
      'Trend-following momentum indicator showing the relationship between two moving averages.',
    components: {
      'MACD Line': '12-day EMA minus 26-day EMA',
      'Signal Line': '9-day EMA of the MACD line',
      Histogram: 'MACD Line minus Signal Line',
    },
    interpretation: {
      'MACD crosses above Signal': 'Bullish signal - consider buying',
      'MACD crosses below Signal': 'Bearish signal - consider selling',
      'Histogram growing': 'Trend is strengthening',
      'Histogram shrinking': 'Trend may be reversing',
    },
    relatedTerms: ['ema', 'rsi'],
  },

  bollingerBands: {
    term: 'Bollinger Bands',
    category: 'indicators',
    definition:
      'Volatility bands placed above and below a moving average. Bands widen when volatility increases.',
    components: {
      'Middle Band': '20-day SMA',
      'Upper Band': 'Middle + (2 × standard deviation)',
      'Lower Band': 'Middle - (2 × standard deviation)',
    },
    interpretation: {
      'Price at upper band': 'Potentially overbought',
      'Price at lower band': 'Potentially oversold',
      'Bands narrowing': 'Low volatility, potential breakout coming',
      'Bands widening': 'High volatility period',
    },
    relatedTerms: ['sma', 'atr'],
  },

  atr: {
    term: 'ATR (Average True Range)',
    category: 'indicators',
    definition:
      'Measures market volatility by decomposing the entire range of a price for a period.',
    example:
      'If ATR is $5 on a $100 stock, the stock typically moves about $5 per day. Use this to set appropriate stop-losses.',
    usage:
      'Set stop-loss at 2× ATR below entry to give the trade room to breathe while still protecting against large losses.',
    relatedTerms: ['bollingerBands', 'maxDrawdown'],
  },

  // Strategies
  goldenCross: {
    term: 'Golden Cross',
    category: 'strategies',
    definition:
      'A bullish signal when a short-term moving average crosses above a long-term moving average.',
    example:
      "When the 50-day SMA crosses above the 200-day SMA, it's called a golden cross - historically a signal that a bull market may be starting.",
    relatedTerms: ['deathCross', 'sma'],
  },

  deathCross: {
    term: 'Death Cross',
    category: 'strategies',
    definition:
      'A bearish signal when a short-term moving average crosses below a long-term moving average.',
    example:
      "When the 50-day SMA crosses below the 200-day SMA, it's called a death cross - historically a signal that a bear market may be starting.",
    relatedTerms: ['goldenCross', 'sma'],
  },

  meanReversion: {
    term: 'Mean Reversion',
    category: 'strategies',
    definition:
      'The theory that prices tend to return to their average over time. Buy when price is below average, sell when above.',
    example:
      'If a stock typically trades around $100 but dropped to $80, a mean reversion trader might buy expecting it to return to $100.',
    warning:
      'Sometimes prices don\'t revert - the mean itself can change. This is called "regime change."',
    relatedTerms: ['bollingerBands', 'rsi'],
  },

  trendFollowing: {
    term: 'Trend Following',
    category: 'strategies',
    definition:
      'Strategy that tries to capture gains by riding an existing trend in either direction.',
    example:
      'If a stock breaks above its 200-day moving average and MACD is positive, a trend follower might buy and hold until the trend reverses.',
    relatedTerms: ['macd', 'sma'],
  },

  // Trading Terms
  slippage: {
    term: 'Slippage',
    category: 'trading',
    definition: 'The difference between your expected trade price and the actual execution price.',
    example:
      "You want to buy at $100, but by the time your order executes, the price is $100.50. That's $0.50 of slippage.",
    warning:
      'Backtests often underestimate slippage. Real trading usually has more slippage than simulations.',
  },

  commission: {
    term: 'Commission',
    category: 'trading',
    definition: 'The fee charged by a broker for executing a trade.',
    example:
      'A 0.1% commission means you pay $1 for every $1,000 traded. This adds up with frequent trading.',
    relatedTerms: ['slippage', 'profitFactor'],
  },

  position: {
    term: 'Position',
    category: 'trading',
    definition:
      "Your stake in a particular asset. Can be long (you own it) or short (you've borrowed and sold it).",
    example: 'If you own 100 shares of Apple, you have a "long position" of 100 shares in AAPL.',
  },

  equity: {
    term: 'Equity',
    category: 'trading',
    definition: 'The total value of your account - cash plus the current value of all positions.',
    example: 'If you have $5,000 cash and $10,000 in stocks, your equity is $15,000.',
  },

  equityCurve: {
    term: 'Equity Curve',
    category: 'trading',
    definition: 'A chart showing how your portfolio value changes over time.',
    example:
      'A good equity curve rises steadily with small dips. A bad one has huge swings or long periods of decline.',
    relatedTerms: ['maxDrawdown'],
  },

  executionModel: {
    term: 'Execution Model',
    category: 'trading',
    definition: 'Defines when signals are generated and when orders are filled during backtesting.',
    details: {
      'Signal Generation': 'Signals are calculated at market close using end-of-day data',
      'Order Execution': "Orders fill at the next day's opening price plus slippage",
      'Position Updates': 'Portfolio value updates daily after market close',
    },
    example:
      "If RSI drops below 30 at Monday close, a BUY signal is generated. The order fills at Tuesday's open price (e.g., $100.50 instead of Monday's $100.00).",
    warning:
      'This end-of-day model adds realistic delay between signal and execution. Intraday traders would see different results.',
    relatedTerms: ['slippage', 'backtesting'],
  },

  transactionCosts: {
    term: 'Transaction Costs',
    category: 'trading',
    definition:
      'All costs associated with executing trades: commission, slippage, bid-ask spread, and market impact.',
    components: {
      Commission: 'Broker fee per trade',
      Slippage: 'Price movement between decision and execution',
      'Bid-Ask Spread': 'Difference between buy and sell prices',
      'Market Impact': 'Price movement caused by your own order',
    },
    warning:
      'Transaction costs can significantly reduce returns, especially for high-frequency strategies. A strategy with 5% annual return and 4% costs only nets 1%.',
    relatedTerms: ['slippage', 'commission', 'profitFactor'],
  },
}

/**
 * Get glossary term by key
 */
export function getTerm(key) {
  return glossary[key] || null
}

/**
 * Get all terms in a category
 */
export function getTermsByCategory(category) {
  return Object.entries(glossary)
    .filter(([, term]) => term.category === category)
    .map(([key, term]) => ({ key, ...term }))
}

/**
 * Search glossary
 */
export function searchGlossary(query) {
  const lowerQuery = query.toLowerCase()
  return Object.entries(glossary)
    .filter(
      ([key, term]) =>
        key.toLowerCase().includes(lowerQuery) ||
        term.term.toLowerCase().includes(lowerQuery) ||
        term.definition.toLowerCase().includes(lowerQuery)
    )
    .map(([key, term]) => ({ key, ...term }))
}

/**
 * Get terms related to a given term
 */
export function getRelatedTerms(key) {
  const term = glossary[key]
  if (!term || !term.relatedTerms) return []

  return term.relatedTerms
    .map(relatedKey => {
      const related = glossary[relatedKey]
      return related ? { key: relatedKey, ...related } : null
    })
    .filter(Boolean)
}
