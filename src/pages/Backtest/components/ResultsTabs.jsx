import { memo, useMemo } from 'react'
import {
  LineChart,
  List,
  PieChart,
  GitBranch,
  Shuffle,
  Sliders,
  Layers,
  Database,
  BarChart3,
  Shield,
  Circle,
  Brain,
} from 'lucide-react'

/**
 * ResultsTabs - Tab navigation for backtest results
 */
export const ResultsTabs = memo(function ResultsTabs({
  resultsTab,
  setResultsTab,
  validationResults,
  monteCarloResults,
  optimizationResults,
  regimeAnalysis,
  dataQuality,
  comparisonResults,
  factorAnalysis,
  riskParityAnalysis,
  efficientFrontier,
  blackLittermanAnalysis,
  badges = {},
}) {
  // Build visible tabs array for keyboard shortcut mapping
  const visibleTabs = useMemo(() => {
    const tabs = [
      { id: 'performance', label: 'Performance', icon: LineChart, visible: true },
      { id: 'trades', label: 'Trades', icon: List, visible: true, badge: badges.trades },
      { id: 'analysis', label: 'Analysis', icon: PieChart, visible: true },
      {
        id: 'validation',
        label: 'Validation',
        icon: GitBranch,
        visible: !!validationResults,
        badge: badges.warnings,
        badgeVariant: 'warning',
      },
      { id: 'montecarlo', label: 'Monte Carlo', icon: Shuffle, visible: !!monteCarloResults },
      { id: 'optimization', label: 'Optimization', icon: Sliders, visible: !!optimizationResults },
      { id: 'regime', label: 'Regimes', icon: Layers, visible: !!regimeAnalysis },
      { id: 'quality', label: 'Data Quality', icon: Database, visible: !!dataQuality },
      {
        id: 'comparison',
        label: 'Compare',
        icon: GitBranch,
        visible: comparisonResults?.length >= 2,
      },
      { id: 'factors', label: 'Factors', icon: BarChart3, visible: !!factorAnalysis },
      { id: 'riskparity', label: 'Risk Parity', icon: Shield, visible: !!riskParityAnalysis },
      { id: 'frontier', label: 'Frontier', icon: Circle, visible: !!efficientFrontier },
      {
        id: 'blacklitterman',
        label: 'Black-Litterman',
        icon: Brain,
        visible: !!blackLittermanAnalysis,
      },
    ]
    return tabs.filter(t => t.visible)
  }, [
    validationResults,
    monteCarloResults,
    optimizationResults,
    regimeAnalysis,
    dataQuality,
    comparisonResults,
    factorAnalysis,
    riskParityAnalysis,
    efficientFrontier,
    blackLittermanAnalysis,
    badges,
  ])

  return (
    <div className="results-tabs" role="tablist" aria-label="Backtest results">
      {visibleTabs.map((tab, index) => {
        const Icon = tab.icon
        const shortcutNum = index < 9 ? index + 1 : null
        return (
          <button
            key={tab.id}
            className={`results-tab ${resultsTab === tab.id ? 'active' : ''}`}
            onClick={() => setResultsTab(tab.id)}
            role="tab"
            aria-selected={resultsTab === tab.id}
            data-tab-id={tab.id}
          >
            <Icon size={14} />
            {tab.label}
            {tab.badge != null && tab.badge > 0 && (
              <span className={`tab-badge ${tab.badgeVariant || ''}`}>{tab.badge}</span>
            )}
            {shortcutNum && <kbd className="tab-kbd">{shortcutNum}</kbd>}
          </button>
        )
      })}
    </div>
  )
})
