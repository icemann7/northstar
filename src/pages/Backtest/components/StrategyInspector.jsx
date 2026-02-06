import { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Settings,
  Info,
} from 'lucide-react'
import './StrategyInspector.css'

/**
 * Strategy definitions with detailed logic explanations
 */
const STRATEGY_LOGIC = {
  rsi_momentum: {
    name: 'RSI Momentum',
    description: 'Mean-reversion strategy using the Relative Strength Index (RSI)',
    entryLogic: [{ condition: 'RSI(14) < Oversold Threshold', action: 'BUY', default: 'RSI < 30' }],
    exitLogic: [
      { condition: 'RSI(14) > Overbought Threshold', action: 'SELL', default: 'RSI > 70' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '1-5 trades/year on typical stocks',
    winRateRange: '35-55%',
    riskProfile: 'Moderate',
    notes:
      'RSI measures momentum on a 0-100 scale. Values below 30 indicate oversold conditions (potential buying opportunity), above 70 indicates overbought (potential selling opportunity).',
  },
  rsi_aggressive: {
    name: 'RSI Aggressive',
    description: 'More frequent trading with wider RSI thresholds',
    entryLogic: [{ condition: 'RSI(14) < Oversold Threshold', action: 'BUY', default: 'RSI < 20' }],
    exitLogic: [
      { condition: 'RSI(14) > Overbought Threshold', action: 'SELL', default: 'RSI > 80' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '5-15 trades/year',
    winRateRange: '30-50%',
    riskProfile: 'High',
    notes:
      'Uses more extreme thresholds (20/80 vs 30/70) to capture deeper oversold/overbought conditions. More selective but catches larger moves.',
  },
  ma_crossover: {
    name: 'Moving Average Crossover',
    description: 'Trend-following strategy using golden/death cross signals',
    entryLogic: [
      { condition: 'SMA(50) crosses above SMA(200)', action: 'BUY', default: 'Golden Cross' },
    ],
    exitLogic: [
      { condition: 'SMA(50) crosses below SMA(200)', action: 'SELL', default: 'Death Cross' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '1-3 trades/year',
    winRateRange: '40-60%',
    riskProfile: 'Low',
    notes:
      'The 50/200 day moving average crossover is a classic trend-following signal. Golden cross (50 > 200) signals bullish trend, death cross (50 < 200) signals bearish trend.',
  },
  ma_crossover_fast: {
    name: 'MA Crossover (Fast)',
    description: 'Faster moving averages for more frequent signals',
    entryLogic: [
      { condition: 'SMA(20) crosses above SMA(50)', action: 'BUY', default: 'Fast Golden Cross' },
    ],
    exitLogic: [
      { condition: 'SMA(20) crosses below SMA(50)', action: 'SELL', default: 'Fast Death Cross' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '5-15 trades/year',
    winRateRange: '35-55%',
    riskProfile: 'Moderate',
    notes:
      'Uses 20/50 day moving averages instead of 50/200 for faster response to trend changes. More frequent signals but potentially more whipsaws.',
  },
  breakout: {
    name: 'Breakout Strategy',
    description: 'Momentum strategy buying new highs',
    entryLogic: [
      { condition: 'Price breaks 52-week high', action: 'BUY', default: 'New High Breakout' },
    ],
    exitLogic: [
      { condition: 'Price drops below SMA(20)', action: 'SELL', default: 'Trend Reversal' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: 'Varies by market conditions',
    winRateRange: '30-50%',
    riskProfile: 'High',
    notes:
      'Breakout strategies buy into strength, betting that new highs lead to continued momentum. Works well in trending markets but can suffer in range-bound conditions.',
  },
  mean_reversion: {
    name: 'Mean Reversion',
    description: 'Buy dips and sell rallies using Bollinger Bands',
    entryLogic: [
      { condition: 'Price touches lower Bollinger Band', action: 'BUY', default: 'Oversold (BB)' },
    ],
    exitLogic: [
      {
        condition: 'Price touches upper Bollinger Band',
        action: 'SELL',
        default: 'Overbought (BB)',
      },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '10-30 trades/year',
    winRateRange: '50-65%',
    riskProfile: 'Moderate',
    notes:
      "Bollinger Bands measure price volatility. When price touches the lower band, it's considered oversold. Upper band indicates overbought. Works well in range-bound markets.",
  },
  trend_following: {
    name: 'Trend Following',
    description: 'Multi-indicator trend confirmation strategy',
    entryLogic: [
      { condition: 'Price > EMA(26)', action: 'AND', default: 'Above trend line' },
      { condition: 'MACD Line > 0', action: 'AND', default: 'Bullish momentum' },
      { condition: 'MACD Histogram > 0', action: 'BUY', default: 'Accelerating momentum' },
    ],
    exitLogic: [
      { condition: 'Price < EMA(26)', action: 'OR', default: 'Below trend line' },
      { condition: 'MACD Histogram < 0', action: 'SELL', default: 'Decelerating momentum' },
    ],
    positionSizing: 'Fixed percentage of portfolio (configurable)',
    expectedTrades: '5-15 trades/year',
    winRateRange: '40-55%',
    riskProfile: 'Moderate',
    notes:
      'Combines price position relative to EMA with MACD momentum indicators. Requires multiple confirmations before entry, reducing false signals.',
  },
}

/**
 * Strategy Logic Inspector Component
 * Shows detailed breakdown of how each strategy generates signals
 */
export function StrategyInspector({
  strategyId,
  strategyParams = {},
  expanded: initialExpanded = false,
}) {
  const [expanded, setExpanded] = useState(initialExpanded)

  const logic = STRATEGY_LOGIC[strategyId]
  if (!logic) return null

  // Apply custom parameters to display
  const _getDisplayValue = (defaultValue, paramKey) => {
    if (paramKey && strategyParams[paramKey] !== undefined) {
      return strategyParams[paramKey]
    }
    return defaultValue
  }

  return (
    <div className="strategy-inspector">
      <button className="inspector-toggle" onClick={() => setExpanded(!expanded)}>
        <Info size={16} />
        <span>Strategy Logic</span>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {expanded && (
        <div className="inspector-content">
          <div className="inspector-header">
            <h4>{logic.name}</h4>
            <p>{logic.description}</p>
          </div>

          <div className="logic-section">
            <div className="logic-group entry">
              <div className="logic-title">
                <TrendingUp size={14} />
                <span>Entry Logic</span>
              </div>
              <div className="logic-rules">
                {logic.entryLogic.map((rule, i) => (
                  <div key={i} className="logic-rule">
                    <span className="condition">{rule.condition}</span>
                    <ArrowRight size={12} />
                    <span className={`action ${rule.action.toLowerCase()}`}>{rule.action}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="logic-group exit">
              <div className="logic-title">
                <TrendingDown size={14} />
                <span>Exit Logic</span>
              </div>
              <div className="logic-rules">
                {logic.exitLogic.map((rule, i) => (
                  <div key={i} className="logic-rule">
                    <span className="condition">{rule.condition}</span>
                    <ArrowRight size={12} />
                    <span className={`action ${rule.action.toLowerCase()}`}>{rule.action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="inspector-stats">
            <div className="stat">
              <span className="stat-label">Position Sizing</span>
              <span className="stat-value">{logic.positionSizing}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Expected Frequency</span>
              <span className="stat-value">{logic.expectedTrades}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Typical Win Rate</span>
              <span className="stat-value">{logic.winRateRange}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Risk Profile</span>
              <span className={`stat-value risk-${logic.riskProfile.toLowerCase()}`}>
                {logic.riskProfile}
              </span>
            </div>
          </div>

          {logic.notes && (
            <div className="inspector-notes">
              <Info size={14} />
              <p>{logic.notes}</p>
            </div>
          )}

          {/* Execution Model Information */}
          <div className="execution-model-info">
            <Settings size={14} />
            <div className="execution-details">
              <strong>Execution Model:</strong>
              <span>
                Signals generated at market close; orders fill at next day&apos;s open price +
                slippage
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default StrategyInspector
