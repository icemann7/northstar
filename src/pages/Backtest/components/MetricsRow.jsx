/**
 * MetricsRow Component
 *
 * Key performance metrics display for backtest results.
 * Extracted from BacktestResults.jsx for better modularity.
 */

import { useState, useEffect, useRef, memo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Activity,
  AlertTriangle,
  Target,
  Zap,
  BarChart2,
  Share2,
  Download,
  FileText,
  Table,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import {
  exportPDFReport,
  exportTradeLogPDF,
  exportMetricsSummaryPDF,
  exportFullReport,
  exportTradeLog,
} from '../../../utils/csvExport'
import { getMetricColorClass } from '../resultHelpers'

/**
 * MetricsRow - Key performance metrics display
 */
export const MetricsRow = memo(function MetricsRow({
  results,
  isPositive,
  onShare,
  rawResults,
  benchmarkResults,
  validationResults,
  monteCarloResults,
}) {
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const exportDropdownRef = useRef(null)

  // Close export dropdown on Escape key or click outside
  useEffect(() => {
    if (!showExportMenu) return

    const handleKeyDown = e => {
      if (e.key === 'Escape') setShowExportMenu(false)
    }
    const handleClickOutside = e => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target)) {
        setShowExportMenu(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showExportMenu])

  const handleExport = async exportType => {
    setIsExporting(true)
    setShowExportMenu(false)

    try {
      switch (exportType) {
        case 'pdf-full':
          await exportPDFReport(
            { ...results, ...rawResults },
            {
              benchmarkData: benchmarkResults?.comparison,
              validationWarnings: validationResults?.warnings || [],
              monteCarloResults,
              walkForwardResults: validationResults,
            },
            `northstar_backtest_report_${new Date().toISOString().split('T')[0]}.pdf`
          )
          break
        case 'pdf-trades':
          await exportTradeLogPDF(
            rawResults?.trades || [],
            `northstar_trade_log_${new Date().toISOString().split('T')[0]}.pdf`
          )
          break
        case 'pdf-metrics':
          await exportMetricsSummaryPDF(
            results,
            `northstar_metrics_${new Date().toISOString().split('T')[0]}.pdf`
          )
          break
        case 'csv-full':
          exportFullReport(
            { ...results, ...rawResults },
            `northstar_report_${new Date().toISOString().split('T')[0]}.csv`
          )
          break
        case 'csv-trades':
          exportTradeLog(
            rawResults?.trades || [],
            `northstar_trades_${new Date().toISOString().split('T')[0]}.csv`
          )
          break
        default:
          break
      }
    } catch (error) {
      console.error('Export failed:', error)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="metrics-row backtest-summary-metrics">
      <div className={`metric-card primary ${isPositive ? 'positive' : 'negative'}`}>
        <div className="metric-icon">
          {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
        </div>
        <div className="metric-content">
          <span className="metric-value">
            {isPositive ? '+' : ''}
            {results.totalReturn}%
          </span>
          <span className="metric-label">
            Total Return <InfoTooltip termKey="totalReturn" position="bottom" />
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('sharpeRatio', parseFloat(results.sharpeRatio))}`}
        title="Risk-free rate: 5% annual | Annualized using √252"
      >
        <div className="metric-icon blue">
          <Activity size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('sharpeRatio', parseFloat(results.sharpeRatio))}`}
          >
            {results.sharpeRatio}
          </span>
          <span className="metric-label">
            Sharpe Ratio <InfoTooltip termKey="sharpeRatio" position="bottom" />
            <small className="metric-sublabel">(Rf: 5%)</small>
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('maxDrawdown', parseFloat(results.maxDrawdown))}`}
      >
        <div className="metric-icon orange">
          <AlertTriangle size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('maxDrawdown', parseFloat(results.maxDrawdown))}`}
          >
            {results.totalTrades === 0 ? 'N/A' : `${results.maxDrawdown}%`}
          </span>
          <span className="metric-label">
            Max Drawdown <InfoTooltip termKey="maxDrawdownEquity" position="bottom" />
            <small className="metric-sublabel">(Equity-Based)</small>
          </span>
        </div>
      </div>

      <div className={`metric-card ${getMetricColorClass('winRate', parseFloat(results.winRate))}`}>
        <div className="metric-icon green">
          <Target size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${getMetricColorClass('winRate', parseFloat(results.winRate))}`}
          >
            {results.winRate}%
          </span>
          <span className="metric-label">
            Win Rate <InfoTooltip termKey="winRate" position="bottom" />
          </span>
        </div>
      </div>

      <div
        className={`metric-card ${getMetricColorClass('profitFactor', results.profitFactor === Infinity ? null : parseFloat(results.profitFactor))}`}
      >
        <div className="metric-icon purple">
          <Zap size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${results.profitFactor === Infinity ? 'positive' : getMetricColorClass('profitFactor', results.profitFactor === Infinity ? null : parseFloat(results.profitFactor))}`}
          >
            {results.profitFactor === Infinity ? (
              <span
                className="profit-factor-perfect"
                title="All trades were profitable - no losing trades"
              >
                N/A <InfoTooltip termKey="profitFactorNoLosses" position="bottom" />
                <small className="no-losses-label">(No Losses)</small>
              </span>
            ) : results.profitFactor === 0 ? (
              <span title="No winning trades">
                N/A <small>(No Wins)</small>
              </span>
            ) : (
              results.profitFactor
            )}
          </span>
          <span className="metric-label">
            Profit Factor <InfoTooltip termKey="profitFactor" position="bottom" />
          </span>
        </div>
      </div>

      <div className="metric-card">
        <div className="metric-icon">
          <BarChart2 size={24} />
        </div>
        <div className="metric-content">
          <span className="metric-value">
            {results.totalTrades}
            {results.totalOrders && results.totalOrders !== results.totalTrades && (
              <small
                className="secondary-metric"
                title={`${results.totalOrders} total orders (buys + sells)`}
              >
                {' '}
                ({results.totalOrders})
              </small>
            )}
          </span>
          <span className="metric-label">
            Round-Trip Trades <InfoTooltip termKey="roundTripTrades" position="bottom" />
          </span>
        </div>
      </div>

      {/* Share Button */}
      <button className="metric-card share-btn" onClick={onShare} title="Share to Community">
        <div className="metric-icon share">
          <Share2 size={24} />
        </div>
        <div className="metric-content">
          <span className="metric-label">Share Strategy</span>
        </div>
      </button>

      {/* Export Button with Dropdown */}
      <div className="export-dropdown-container" ref={exportDropdownRef}>
        <button
          className={`metric-card export-btn ${isExporting ? 'exporting' : ''}`}
          onClick={() => setShowExportMenu(!showExportMenu)}
          title="Export Report"
          disabled={isExporting}
        >
          <div className="metric-icon export">
            <Download size={24} className={isExporting ? 'spin' : ''} />
          </div>
          <div className="metric-content">
            <span className="metric-label">{isExporting ? 'Exporting...' : 'Export'}</span>
          </div>
        </button>

        {showExportMenu && (
          <div className="export-dropdown-menu">
            <div className="export-menu-section">
              <span className="export-menu-header">
                <FileText size={14} /> PDF Reports
              </span>
              <button onClick={() => handleExport('pdf-full')} className="export-menu-item">
                Full Report
                <span className="export-hint">Complete analysis with charts</span>
              </button>
              <button onClick={() => handleExport('pdf-trades')} className="export-menu-item">
                Trade Log
                <span className="export-hint">All trades with P&L details</span>
              </button>
              <button onClick={() => handleExport('pdf-metrics')} className="export-menu-item">
                Metrics Summary
                <span className="export-hint">Performance statistics</span>
              </button>
            </div>
            <div className="export-menu-divider" />
            <div className="export-menu-section">
              <span className="export-menu-header">
                <Table size={14} /> CSV Data
              </span>
              <button onClick={() => handleExport('csv-full')} className="export-menu-item">
                Full Report CSV
                <span className="export-hint">All data in spreadsheet format</span>
              </button>
              <button onClick={() => handleExport('csv-trades')} className="export-menu-item">
                Trade Log CSV
                <span className="export-hint">Trades only</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})
