import { memo } from 'react'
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
}) {
  return (
    <div className="results-tabs" role="tablist" aria-label="Backtest results">
      <button
        className={`results-tab ${resultsTab === 'performance' ? 'active' : ''}`}
        onClick={() => setResultsTab('performance')}
        role="tab"
        aria-selected={resultsTab === 'performance'}
      >
        <LineChart size={14} />
        Performance
      </button>
      <button
        className={`results-tab ${resultsTab === 'trades' ? 'active' : ''}`}
        onClick={() => setResultsTab('trades')}
        role="tab"
        aria-selected={resultsTab === 'trades'}
      >
        <List size={14} />
        Trades
      </button>
      <button
        className={`results-tab ${resultsTab === 'analysis' ? 'active' : ''}`}
        onClick={() => setResultsTab('analysis')}
        role="tab"
        aria-selected={resultsTab === 'analysis'}
      >
        <PieChart size={14} />
        Analysis
      </button>
      {validationResults && (
        <button
          className={`results-tab ${resultsTab === 'validation' ? 'active' : ''}`}
          onClick={() => setResultsTab('validation')}
          role="tab"
          aria-selected={resultsTab === 'validation'}
        >
          <GitBranch size={14} />
          Validation
        </button>
      )}
      {monteCarloResults && (
        <button
          className={`results-tab ${resultsTab === 'montecarlo' ? 'active' : ''}`}
          onClick={() => setResultsTab('montecarlo')}
          role="tab"
          aria-selected={resultsTab === 'montecarlo'}
        >
          <Shuffle size={14} />
          Monte Carlo
        </button>
      )}
      {optimizationResults && (
        <button
          className={`results-tab ${resultsTab === 'optimization' ? 'active' : ''}`}
          onClick={() => setResultsTab('optimization')}
          role="tab"
          aria-selected={resultsTab === 'optimization'}
        >
          <Sliders size={14} />
          Optimization
        </button>
      )}
      {regimeAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'regime' ? 'active' : ''}`}
          onClick={() => setResultsTab('regime')}
          role="tab"
          aria-selected={resultsTab === 'regime'}
        >
          <Layers size={14} />
          Regimes
        </button>
      )}
      {dataQuality && (
        <button
          className={`results-tab ${resultsTab === 'quality' ? 'active' : ''}`}
          onClick={() => setResultsTab('quality')}
          role="tab"
          aria-selected={resultsTab === 'quality'}
        >
          <Database size={14} />
          Data Quality
        </button>
      )}
      {comparisonResults?.length >= 2 && (
        <button
          className={`results-tab ${resultsTab === 'comparison' ? 'active' : ''}`}
          onClick={() => setResultsTab('comparison')}
          role="tab"
          aria-selected={resultsTab === 'comparison'}
        >
          <GitBranch size={14} />
          Compare
        </button>
      )}
      {factorAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'factors' ? 'active' : ''}`}
          onClick={() => setResultsTab('factors')}
          role="tab"
          aria-selected={resultsTab === 'factors'}
        >
          <BarChart3 size={14} />
          Factors
        </button>
      )}
      {riskParityAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'riskparity' ? 'active' : ''}`}
          onClick={() => setResultsTab('riskparity')}
          role="tab"
          aria-selected={resultsTab === 'riskparity'}
        >
          <Shield size={14} />
          Risk Parity
        </button>
      )}
      {efficientFrontier && (
        <button
          className={`results-tab ${resultsTab === 'frontier' ? 'active' : ''}`}
          onClick={() => setResultsTab('frontier')}
          role="tab"
          aria-selected={resultsTab === 'frontier'}
        >
          <Circle size={14} />
          Frontier
        </button>
      )}
      {blackLittermanAnalysis && (
        <button
          className={`results-tab ${resultsTab === 'blacklitterman' ? 'active' : ''}`}
          onClick={() => setResultsTab('blacklitterman')}
          role="tab"
          aria-selected={resultsTab === 'blacklitterman'}
        >
          <Brain size={14} />
          Black-Litterman
        </button>
      )}
    </div>
  )
})
