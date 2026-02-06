import { memo } from 'react'
import { AlertTriangle, Check } from 'lucide-react'

/**
 * DataQualityTab - Data quality analysis
 */
export const DataQualityTab = memo(function DataQualityTab({ dataQuality }) {
  return (
    <div className="quality-tab">
      <div className="quality-header">
        <div className="quality-score-circle" style={{ borderColor: dataQuality.grade?.color }}>
          <span className="quality-grade">{dataQuality.grade?.grade}</span>
          <span className="quality-score">{dataQuality.score}</span>
        </div>
        <div className="quality-label">
          <h4>Data Quality Score</h4>
          <span style={{ color: dataQuality.grade?.color }}>{dataQuality.grade?.label}</span>
        </div>
      </div>

      <div className="quality-stats">
        <div className="quality-stat">
          <span className="label">Resolution</span>
          <span className="value">{dataQuality.resolution}</span>
        </div>
        <div className="quality-stat">
          <span className="label">Data Points</span>
          <span className="value">{dataQuality.dataPoints}</span>
        </div>
        <div className="quality-stat">
          <span className="label">Coverage</span>
          <span className="value">{(dataQuality.dateRangeCoverage * 100).toFixed(0)}%</span>
        </div>
        <div className="quality-stat">
          <span className="label">Survivorship Risk</span>
          <span
            className={`value ${dataQuality.survivorshipBiasRisk === 'high' ? 'negative' : dataQuality.survivorshipBiasRisk === 'medium' ? 'warning' : 'positive'}`}
          >
            {dataQuality.survivorshipBiasRisk}
          </span>
        </div>
      </div>

      {dataQuality.warnings?.length > 0 && (
        <div className="quality-warnings">
          <h4>Data Warnings</h4>
          {dataQuality.warnings.map((warning, i) => (
            <div key={i} className={`quality-warning ${warning.level}`}>
              <AlertTriangle size={14} />
              <span>{warning.message}</span>
            </div>
          ))}
        </div>
      )}

      {dataQuality.gapsDetected?.length > 0 && (
        <div className="quality-section">
          <h4>Data Gaps ({dataQuality.gapsDetected.length})</h4>
          <div className="gaps-list">
            {dataQuality.gapsDetected.slice(0, 5).map((gap, i) => (
              <div key={i} className="gap-item">
                <span>
                  {gap.startDate} - {gap.endDate}
                </span>
                <span className="gap-days">{gap.days} days</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {dataQuality.priceAnomaliesCount > 0 && (
        <div className="quality-section">
          <h4>Price Anomalies ({dataQuality.priceAnomaliesCount})</h4>
          <div className="anomalies-list">
            {dataQuality.priceAnomalies.slice(0, 5).map((anomaly, i) => (
              <div key={i} className={`anomaly-item ${anomaly.severity}`}>
                <span className="anomaly-date">{anomaly.date?.split('T')[0]}</span>
                <span className="anomaly-message">{anomaly.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="quality-adjustments">
        <div className={`adjustment-item ${dataQuality.adjustedForSplits ? 'ok' : 'warning'}`}>
          {dataQuality.adjustedForSplits ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>Split Adjusted</span>
        </div>
        <div className={`adjustment-item ${dataQuality.adjustedForDividends ? 'ok' : 'warning'}`}>
          {dataQuality.adjustedForDividends ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>Dividend Adjusted</span>
        </div>
      </div>
    </div>
  )
})
