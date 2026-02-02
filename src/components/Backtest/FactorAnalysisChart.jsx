import { useState, useMemo } from 'react'
import {
  BarChart3,
  Info,
  Target,
  AlertTriangle,
  CheckCircle,
  PieChart,
  Activity,
} from 'lucide-react'
import { getFactorDescriptions } from '../../services/backtest/factorDataLoader'

/**
 * Factor Analysis Chart Component
 *
 * Displays factor exposures, alpha, and risk attribution from Fama-French analysis.
 * Provides visual breakdown of what drives strategy returns.
 */
export default function FactorAnalysisChart({
  factorAnalysis,
  title = 'Factor Analysis',
  showRiskAttribution = true,
  showInterpretation = true,
}) {
  const [selectedFactor, setSelectedFactor] = useState(null)
  const [viewMode, setViewMode] = useState('exposures') // 'exposures' | 'attribution' | 'risk'

  const factorDescriptions = useMemo(() => getFactorDescriptions(), [])

  // Extract data from factor analysis
  const {
    alpha: _alpha,
    alphaAnnualized,
    alphaTStat,
    alphaPValue: _alphaPValue,
    alphaSignificant,
    rSquared,
    adjRSquared,
    factorExposures,
    attribution,
    riskContribution,
    interpretation,
    model,
    modelName,
    factors: _factors,
  } = factorAnalysis || {}

  // Format factor exposure data for chart
  const exposureData = useMemo(() => {
    if (!factorExposures) return []

    return Object.entries(factorExposures).map(([factor, data]) => ({
      factor,
      beta: data.beta,
      tStat: data.tStat,
      pValue: data.pValue,
      significant: data.significant,
      description: factorDescriptions[factor],
    }))
  }, [factorExposures, factorDescriptions])

  // Format attribution data
  const attributionData = useMemo(() => {
    if (!attribution?.factors) return []

    return Object.entries(attribution.factors).map(([factor, data]) => ({
      factor,
      contribution: data.contributionAnnualized,
      beta: data.beta,
      avgReturn: data.avgReturn,
      description: factorDescriptions[factor],
    }))
  }, [attribution, factorDescriptions])

  // Format risk contribution data
  const riskData = useMemo(() => {
    if (!riskContribution?.factorRisk) return []

    return Object.entries(riskContribution.factorRisk).map(([factor, data]) => ({
      factor,
      riskPercent: data.percentageOfSystematicRisk,
      beta: data.beta,
      factorVol: Math.sqrt(data.factorVariance) * 100,
      description: factorDescriptions[factor],
    }))
  }, [riskContribution, factorDescriptions])

  // Get color based on significance and direction
  const getExposureColor = (beta, significant) => {
    if (!significant) return 'var(--text-muted)'
    if (beta > 0) return 'var(--accent-green)'
    if (beta < 0) return 'var(--accent-red)'
    return 'var(--text-muted)'
  }

  // Get alpha status
  const getAlphaStatus = () => {
    if (!alphaSignificant) {
      return {
        label: 'Not Significant',
        color: 'var(--text-muted)',
        icon: Info,
        description: 'Alpha is not statistically different from zero',
      }
    }
    if (alphaAnnualized > 0) {
      return {
        label: 'Positive Alpha',
        color: 'var(--accent-green)',
        icon: CheckCircle,
        description: 'Strategy generates excess returns above factor exposures',
      }
    }
    return {
      label: 'Negative Alpha',
      color: 'var(--accent-red)',
      icon: AlertTriangle,
      description: 'Strategy underperforms relative to factor exposures',
    }
  }

  // Calculate max absolute beta for scaling
  const maxBeta = useMemo(() => {
    if (exposureData.length === 0) return 1
    return Math.max(...exposureData.map(d => Math.abs(d.beta)), 0.5)
  }, [exposureData])

  // No data state
  if (!factorAnalysis || factorAnalysis.error) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
        <BarChart3 size={48} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
        <h3 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
          Factor Analysis Unavailable
        </h3>
        <p style={{ color: 'var(--text-muted)' }}>
          {factorAnalysis?.error ||
            'Enable factor analysis in backtest settings to see factor exposures.'}
        </p>
      </div>
    )
  }

  const alphaStatus = getAlphaStatus()

  return (
    <div className="factor-analysis-container">
      {/* Header */}
      <div
        className="factor-analysis-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h3
            style={{
              color: 'var(--text-primary)',
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <BarChart3 size={20} />
            {title}
          </h3>
          <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0', fontSize: '0.875rem' }}>
            {modelName || model} Model
          </p>
        </div>

        {/* View mode tabs */}
        <div className="view-tabs" style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setViewMode('exposures')}
            className={`tab-btn ${viewMode === 'exposures' ? 'active' : ''}`}
            style={{
              padding: '0.5rem 1rem',
              background:
                viewMode === 'exposures' ? 'var(--accent-primary)' : 'var(--bg-secondary)',
              color: viewMode === 'exposures' ? 'var(--bg-primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            <Activity size={14} style={{ marginRight: '0.25rem', verticalAlign: 'middle' }} />
            Exposures
          </button>
          <button
            onClick={() => setViewMode('attribution')}
            className={`tab-btn ${viewMode === 'attribution' ? 'active' : ''}`}
            style={{
              padding: '0.5rem 1rem',
              background:
                viewMode === 'attribution' ? 'var(--accent-primary)' : 'var(--bg-secondary)',
              color: viewMode === 'attribution' ? 'var(--bg-primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            <PieChart size={14} style={{ marginRight: '0.25rem', verticalAlign: 'middle' }} />
            Attribution
          </button>
          {showRiskAttribution && (
            <button
              onClick={() => setViewMode('risk')}
              className={`tab-btn ${viewMode === 'risk' ? 'active' : ''}`}
              style={{
                padding: '0.5rem 1rem',
                background: viewMode === 'risk' ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                color: viewMode === 'risk' ? 'var(--bg-primary)' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              <Target size={14} style={{ marginRight: '0.25rem', verticalAlign: 'middle' }} />
              Risk
            </button>
          )}
        </div>
      </div>

      {/* Key Metrics Row */}
      <div
        className="metrics-row"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        {/* Alpha */}
        <div
          className="metric-card"
          style={{
            background: 'var(--bg-secondary)',
            padding: '1rem',
            borderRadius: '8px',
            borderLeft: `3px solid ${alphaStatus.color}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.25rem',
            }}
          >
            <alphaStatus.icon size={16} style={{ color: alphaStatus.color }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Alpha (Annual)</span>
          </div>
          <div style={{ color: alphaStatus.color, fontSize: '1.5rem', fontWeight: 600 }}>
            {alphaAnnualized >= 0 ? '+' : ''}
            {alphaAnnualized?.toFixed(2)}%
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
            t-stat: {alphaTStat?.toFixed(2)} {alphaSignificant ? '**' : ''}
          </div>
        </div>

        {/* R-Squared */}
        <div
          className="metric-card"
          style={{
            background: 'var(--bg-secondary)',
            padding: '1rem',
            borderRadius: '8px',
          }}
        >
          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
            R-Squared
          </div>
          <div style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 600 }}>
            {(rSquared * 100)?.toFixed(1)}%
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
            Adj: {(adjRSquared * 100)?.toFixed(1)}%
          </div>
        </div>

        {/* Market Beta */}
        {factorExposures?.['Mkt-RF'] && (
          <div
            className="metric-card"
            style={{
              background: 'var(--bg-secondary)',
              padding: '1rem',
              borderRadius: '8px',
            }}
          >
            <div
              style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.25rem' }}
            >
              Market Beta
            </div>
            <div
              style={{
                color: getExposureColor(
                  factorExposures['Mkt-RF'].beta,
                  factorExposures['Mkt-RF'].significant
                ),
                fontSize: '1.5rem',
                fontWeight: 600,
              }}
            >
              {factorExposures['Mkt-RF'].beta?.toFixed(2)}
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
              {factorExposures['Mkt-RF'].significant ? 'Significant' : 'Not Significant'}
            </div>
          </div>
        )}

        {/* Idiosyncratic Risk */}
        {riskContribution && (
          <div
            className="metric-card"
            style={{
              background: 'var(--bg-secondary)',
              padding: '1rem',
              borderRadius: '8px',
            }}
          >
            <div
              style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.25rem' }}
            >
              Idiosyncratic Risk
            </div>
            <div style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 600 }}>
              {riskContribution.idiosyncraticRiskPercent?.toFixed(1)}%
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>of total variance</div>
          </div>
        )}
      </div>

      {/* Main Content based on view mode */}
      {viewMode === 'exposures' && (
        <div className="factor-exposures">
          <h4 style={{ color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Factor Exposures (Betas)
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {exposureData.map(({ factor, beta, tStat, significant, description }) => (
              <div
                key={factor}
                className="exposure-row"
                role="button"
                tabIndex={0}
                onClick={() => setSelectedFactor(selectedFactor === factor ? null : factor)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedFactor(selectedFactor === factor ? null : factor)
                  }
                }}
                style={{
                  background:
                    selectedFactor === factor ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                  padding: '0.75rem 1rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span
                      style={{
                        color: 'var(--text-primary)',
                        fontWeight: 500,
                        minWidth: '60px',
                      }}
                    >
                      {factor}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                      {description?.name || factor}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {/* Beta bar */}
                    <div
                      style={{
                        width: '120px',
                        height: '8px',
                        background: 'var(--bg-primary)',
                        borderRadius: '4px',
                        position: 'relative',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: beta >= 0 ? '50%' : `${50 - (Math.abs(beta) / maxBeta) * 50}%`,
                          width: `${(Math.abs(beta) / maxBeta) * 50}%`,
                          height: '100%',
                          background: getExposureColor(beta, significant),
                          borderRadius: '4px',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: '50%',
                          width: '1px',
                          height: '100%',
                          background: 'var(--border-color)',
                        }}
                      />
                    </div>
                    <span
                      style={{
                        color: getExposureColor(beta, significant),
                        fontWeight: 600,
                        minWidth: '60px',
                        textAlign: 'right',
                      }}
                    >
                      {beta >= 0 ? '+' : ''}
                      {beta?.toFixed(3)}
                    </span>
                    <span
                      style={{
                        color: significant ? 'var(--accent-primary)' : 'var(--text-muted)',
                        fontSize: '0.75rem',
                        minWidth: '20px',
                      }}
                    >
                      {significant ? '**' : ''}
                    </span>
                  </div>
                </div>

                {/* Expanded details */}
                {selectedFactor === factor && description && (
                  <div
                    style={{
                      marginTop: '0.75rem',
                      paddingTop: '0.75rem',
                      borderTop: '1px solid var(--border-color)',
                      color: 'var(--text-muted)',
                      fontSize: '0.875rem',
                    }}
                  >
                    <p style={{ margin: '0 0 0.5rem' }}>{description.description}</p>
                    <p style={{ margin: 0, fontStyle: 'italic' }}>{description.interpretation}</p>
                    <div style={{ marginTop: '0.5rem', display: 'flex', gap: '1rem' }}>
                      <span>t-stat: {tStat?.toFixed(2)}</span>
                      <span>p-value: {significant ? '< 0.05' : '> 0.05'}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'attribution' && (
        <div className="factor-attribution">
          <h4 style={{ color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Return Attribution (Annualized)
          </h4>

          {/* Alpha contribution */}
          {attribution && (
            <div
              style={{
                background: 'var(--bg-secondary)',
                padding: '0.75rem 1rem',
                borderRadius: '6px',
                marginBottom: '0.75rem',
                borderLeft: `3px solid ${alphaStatus.color}`,
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>Alpha</span>
                <span
                  style={{
                    color:
                      attribution.alphaContributionAnnualized >= 0
                        ? 'var(--accent-green)'
                        : 'var(--accent-red)',
                    fontWeight: 600,
                  }}
                >
                  {attribution.alphaContributionAnnualized >= 0 ? '+' : ''}
                  {attribution.alphaContributionAnnualized?.toFixed(2)}%
                </span>
              </div>
            </div>
          )}

          {/* Factor contributions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {attributionData.map(({ factor, contribution, description }) => (
              <div
                key={factor}
                style={{
                  background: 'var(--bg-secondary)',
                  padding: '0.75rem 1rem',
                  borderRadius: '6px',
                }}
              >
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{factor}</span>
                    <span
                      style={{
                        color: 'var(--text-muted)',
                        fontSize: '0.875rem',
                        marginLeft: '0.5rem',
                      }}
                    >
                      {description?.name}
                    </span>
                  </div>
                  <span
                    style={{
                      color: contribution >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                      fontWeight: 600,
                    }}
                  >
                    {contribution >= 0 ? '+' : ''}
                    {contribution?.toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Total */}
          {attribution && (
            <div
              style={{
                background: 'var(--bg-tertiary)',
                padding: '0.75rem 1rem',
                borderRadius: '6px',
                marginTop: '0.75rem',
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  Total Factor Contribution
                </span>
                <span
                  style={{
                    color: 'var(--text-primary)',
                    fontWeight: 600,
                  }}
                >
                  {(attribution.totalFactorContribution * 252 * 100)?.toFixed(2)}%
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {viewMode === 'risk' && showRiskAttribution && (
        <div className="factor-risk">
          <h4 style={{ color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Risk Contribution by Factor
          </h4>

          {/* Risk pie visualization */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '2rem',
              marginBottom: '1.5rem',
            }}
          >
            {/* Simple horizontal bar representation of risk */}
            <div style={{ flex: 1 }}>
              <div
                style={{
                  height: '24px',
                  borderRadius: '4px',
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                {riskData.map(({ factor, riskPercent }, index) => {
                  const colors = [
                    'var(--accent-blue)',
                    'var(--accent-green)',
                    'var(--accent-yellow)',
                    'var(--accent-purple)',
                    'var(--accent-orange)',
                    'var(--accent-cyan)',
                  ]
                  return (
                    <div
                      key={factor}
                      style={{
                        width: `${riskPercent}%`,
                        height: '100%',
                        background: colors[index % colors.length],
                        transition: 'width 0.3s',
                      }}
                      title={`${factor}: ${riskPercent?.toFixed(1)}%`}
                    />
                  )
                })}
              </div>
            </div>
          </div>

          {/* Risk breakdown table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {riskData.map(({ factor, riskPercent, beta, description }, index) => {
              const colors = [
                'var(--accent-blue)',
                'var(--accent-green)',
                'var(--accent-yellow)',
                'var(--accent-purple)',
                'var(--accent-orange)',
                'var(--accent-cyan)',
              ]
              return (
                <div
                  key={factor}
                  style={{
                    background: 'var(--bg-secondary)',
                    padding: '0.75rem 1rem',
                    borderRadius: '6px',
                    borderLeft: `3px solid ${colors[index % colors.length]}`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                        {factor}
                      </span>
                      <span
                        style={{
                          color: 'var(--text-muted)',
                          fontSize: '0.875rem',
                          marginLeft: '0.5rem',
                        }}
                      >
                        {description?.name}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        β = {beta?.toFixed(2)}
                      </span>
                      <span
                        style={{
                          color: 'var(--text-primary)',
                          fontWeight: 600,
                          minWidth: '50px',
                          textAlign: 'right',
                        }}
                      >
                        {riskPercent?.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Idiosyncratic risk */}
          {riskContribution && (
            <div
              style={{
                background: 'var(--bg-tertiary)',
                padding: '0.75rem 1rem',
                borderRadius: '6px',
                marginTop: '0.75rem',
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                    Idiosyncratic (Unexplained)
                  </span>
                </div>
                <span
                  style={{
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                  }}
                >
                  {riskContribution.idiosyncraticRiskPercent?.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interpretation Section */}
      {showInterpretation && interpretation && (
        <div
          className="interpretation-section"
          style={{
            marginTop: '1.5rem',
            padding: '1rem',
            background: 'var(--bg-secondary)',
            borderRadius: '8px',
          }}
        >
          <h4
            style={{
              color: 'var(--text-primary)',
              marginTop: 0,
              marginBottom: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Info size={16} />
            Interpretation
          </h4>
          <p style={{ color: 'var(--text-secondary)', margin: '0 0 1rem', lineHeight: 1.5 }}>
            {interpretation.summary}
          </p>
          {interpretation.insights && interpretation.insights.length > 0 && (
            <ul
              style={{
                margin: 0,
                paddingLeft: '1.25rem',
                color: 'var(--text-muted)',
                fontSize: '0.875rem',
              }}
            >
              {interpretation.insights.map((insight, i) => (
                <li key={i} style={{ marginBottom: '0.5rem' }}>
                  {insight}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
