import { memo } from 'react'
import { REGIME_COLORS, formatRegimeName } from '../../../services/backtest/regimeDetection'

/**
 * RegimeTab - Market regime analysis
 */
export const RegimeTab = memo(function RegimeTab({ regimeAnalysis }) {
  return (
    <div className="regime-tab">
      <div className="regime-summary">
        <div className="regime-stat-card">
          <span className="regime-stat-label">Best Regime</span>
          <span className="regime-stat-value positive">
            {formatRegimeName(regimeAnalysis.bestRegime)}
          </span>
          <span className="regime-stat-sub">
            {regimeAnalysis.bestRegimeReturn >= 0 ? '+' : ''}
            {regimeAnalysis.bestRegimeReturn}% avg return
          </span>
        </div>
        <div className="regime-stat-card">
          <span className="regime-stat-label">Worst Regime</span>
          <span className="regime-stat-value negative">
            {formatRegimeName(regimeAnalysis.worstRegime)}
          </span>
          <span className="regime-stat-sub">
            {regimeAnalysis.worstRegimeReturn >= 0 ? '+' : ''}
            {regimeAnalysis.worstRegimeReturn}% avg return
          </span>
        </div>
        <div className="regime-stat-card">
          <span className="regime-stat-label">Market Correlation</span>
          <span
            className={`regime-stat-value ${Math.abs(regimeAnalysis.marketCorrelation) > 0.5 ? 'warning' : ''}`}
          >
            {regimeAnalysis.marketCorrelation}
          </span>
          <span className="regime-stat-sub">
            {Math.abs(regimeAnalysis.marketCorrelation) < 0.3
              ? 'Market Neutral'
              : regimeAnalysis.marketCorrelation > 0
                ? 'Directional Long'
                : 'Directional Short'}
          </span>
        </div>
      </div>

      {regimeAnalysis.statistics && (
        <div className="regime-section">
          <h4>Market Regime Distribution</h4>
          <div className="regime-distribution">
            <div className="regime-bar-chart">
              <div
                className="regime-bar bull"
                style={{ width: `${regimeAnalysis.statistics.bullPercentage}%` }}
                title={`Bull: ${regimeAnalysis.statistics.bullPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.bullPercentage}%</span>
              </div>
              <div
                className="regime-bar bear"
                style={{ width: `${regimeAnalysis.statistics.bearPercentage}%` }}
                title={`Bear: ${regimeAnalysis.statistics.bearPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.bearPercentage}%</span>
              </div>
              <div
                className="regime-bar sideways"
                style={{ width: `${regimeAnalysis.statistics.sidewaysPercentage}%` }}
                title={`Sideways: ${regimeAnalysis.statistics.sidewaysPercentage}%`}
              >
                <span>{regimeAnalysis.statistics.sidewaysPercentage}%</span>
              </div>
            </div>
            <div className="regime-legend">
              <span className="legend-item">
                <span className="dot bull"></span> Bull
              </span>
              <span className="legend-item">
                <span className="dot bear"></span> Bear
              </span>
              <span className="legend-item">
                <span className="dot sideways"></span> Sideways
              </span>
            </div>
          </div>
        </div>
      )}

      {regimeAnalysis.performance && Object.keys(regimeAnalysis.performance).length > 0 && (
        <div className="regime-section">
          <h4>Performance by Regime</h4>
          <div className="regime-performance-grid">
            {Object.entries(regimeAnalysis.performance).map(([regime, metrics]) => (
              <div key={regime} className="regime-performance-card">
                <h5 style={{ color: REGIME_COLORS[regime] }}>{formatRegimeName(regime)}</h5>
                <div className="regime-metrics">
                  <div className="regime-metric">
                    <span className="label">Trades</span>
                    <span className="value">{metrics.tradeCount}</span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Win Rate</span>
                    <span className="value">{metrics.winRate}%</span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Avg Return</span>
                    <span className={`value ${metrics.avgReturn >= 0 ? 'positive' : 'negative'}`}>
                      {metrics.avgReturn >= 0 ? '+' : ''}
                      {metrics.avgReturn}%
                    </span>
                  </div>
                  <div className="regime-metric">
                    <span className="label">Profit Factor</span>
                    <span className="value">
                      {metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
})
