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
  Link2,
} from 'lucide-react'
import InfoTooltip from '../../../components/AIGuide/InfoTooltip'
import { useAnimatedNumber } from '../../../hooks/useAnimatedNumber'
import {
  exportPDFReport,
  exportTradeLogPDF,
  exportMetricsSummaryPDF,
  exportFullReport,
  exportTradeLog,
} from '../../../utils/csvExport'
import { getMetricColorClass } from '../resultHelpers'
import { copyShareableLink } from '../../../hooks/useShareableLink'
import { formatNumber } from '../../../utils/formatters'

/**
 * Get qualitative trend label for a metric
 */
function getTrendLabel(metric, value) {
  if (value === null || value === undefined || isNaN(value)) return null

  const labels = {
    sharpeRatio: [
      { min: 1.5, label: 'Excellent', className: 'trend-good' },
      { min: 0.5, label: 'Acceptable', className: 'trend-neutral' },
      { min: -Infinity, label: 'Poor', className: 'trend-bad' },
    ],
    winRate: [
      { min: 55, label: 'Strong', className: 'trend-good' },
      { min: 45, label: 'Average', className: 'trend-neutral' },
      { min: -Infinity, label: 'Weak', className: 'trend-bad' },
    ],
    maxDrawdown: [
      { min: -10, label: 'Low Risk', className: 'trend-good' },
      { min: -20, label: 'Moderate', className: 'trend-neutral' },
      { min: -Infinity, label: 'High Risk', className: 'trend-bad' },
    ],
  }

  const tiers = labels[metric]
  if (!tiers) return null

  // For maxDrawdown, value is negative — "less negative" is better
  const v = metric === 'maxDrawdown' ? value : value
  for (const tier of tiers) {
    if (v >= tier.min) return tier
  }
  return tiers[tiers.length - 1]
}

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
  backtestConfig,
}) {
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const exportDropdownRef = useRef(null)

  // Whether any trades were generated
  const noTrades = !results.totalTrades || results.totalTrades === 0

  // Animated metric values (animate from 0 to final value on load)
  const animatedReturn = useAnimatedNumber(parseFloat(results.totalReturn) || 0, {
    duration: 800,
    decimals: 2,
  })
  const animatedSharpe = useAnimatedNumber(parseFloat(results.sharpeRatio) || 0, {
    duration: 800,
    decimals: 2,
  })
  const animatedDrawdown = useAnimatedNumber(parseFloat(results.maxDrawdown) || 0, {
    duration: 800,
    decimals: 2,
  })
  const animatedWinRate = useAnimatedNumber(parseFloat(results.winRate) || 0, {
    duration: 800,
    decimals: 1,
  })
  const animatedPF = useAnimatedNumber(parseFloat(results.profitFactor) || 0, {
    duration: 800,
    decimals: 2,
  })
  const animatedTrades = useAnimatedNumber(results.totalTrades || 0, { duration: 600, decimals: 0 })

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
            rawResults?.allTrades || rawResults?.trades || [],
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
            {
              ...results,
              ...rawResults,
              allTrades: rawResults?.allTrades || rawResults?.trades || results?.trades || [],
            },
            `northstar_report_${new Date().toISOString().split('T')[0]}.csv`
          )
          break
        case 'csv-trades':
          exportTradeLog(
            rawResults?.allTrades || rawResults?.trades || [],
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

  const handleCopyLink = async () => {
    if (!backtestConfig) return
    const success = await copyShareableLink(backtestConfig)
    if (success) {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    }
  }

  return (
    <div className="metrics-row backtest-summary-metrics">
      <div
        className={`metric-card primary ${noTrades ? 'muted' : isPositive ? 'positive' : 'negative'} ${noTrades ? '' : getMetricColorClass('totalReturn', parseFloat(results.totalReturn))}`}
      >
        <div className="metric-icon">
          {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
        </div>
        <div className="metric-content">
          <span className="metric-value metric-value-primary">
            {noTrades
              ? 'N/A'
              : `${isPositive ? '+' : ''}${formatNumber(animatedReturn, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}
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
            className={`metric-value ${noTrades ? '' : getMetricColorClass('sharpeRatio', parseFloat(results.sharpeRatio))}`}
          >
            {noTrades
              ? 'N/A'
              : formatNumber(animatedSharpe, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
          </span>
          <span className="metric-label">
            Sharpe Ratio <InfoTooltip termKey="sharpeRatio" position="bottom" />
            <small className="metric-sublabel">(Rf: 5%)</small>
          </span>
          {(() => {
            const trend = getTrendLabel('sharpeRatio', parseFloat(results.sharpeRatio))
            return trend ? (
              <span className={`metric-trend ${trend.className}`}>{trend.label}</span>
            ) : null
          })()}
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
            {results.totalTrades === 0
              ? 'N/A'
              : `${formatNumber(animatedDrawdown, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}
          </span>
          <span className="metric-label">
            Max Drawdown <InfoTooltip termKey="maxDrawdownEquity" position="bottom" />
            <small className="metric-sublabel">(Equity-Based)</small>
          </span>
          {results.totalTrades !== 0 &&
            (() => {
              const trend = getTrendLabel('maxDrawdown', parseFloat(results.maxDrawdown))
              return trend ? (
                <span className={`metric-trend ${trend.className}`}>{trend.label}</span>
              ) : null
            })()}
        </div>
      </div>

      <div className={`metric-card ${getMetricColorClass('winRate', parseFloat(results.winRate))}`}>
        <div className="metric-icon green">
          <Target size={24} />
        </div>
        <div className="metric-content">
          <span
            className={`metric-value ${noTrades ? '' : getMetricColorClass('winRate', parseFloat(results.winRate))}`}
          >
            {noTrades
              ? 'N/A'
              : `${formatNumber(animatedWinRate, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}
          </span>
          <span className="metric-label">
            Win Rate <InfoTooltip termKey="winRate" position="bottom" />
          </span>
          {(() => {
            const trend = getTrendLabel('winRate', parseFloat(results.winRate))
            return trend ? (
              <span className={`metric-trend ${trend.className}`}>{trend.label}</span>
            ) : null
          })()}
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
            {noTrades ? (
              <span>N/A</span>
            ) : results.profitFactor === Infinity ? (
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
              <>
                {formatNumber(animatedPF, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x
              </>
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
            {formatNumber(Math.round(animatedTrades), {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
            {results.totalOrders && results.totalOrders !== results.totalTrades && (
              <small
                className="secondary-metric"
                title={`${results.totalOrders} total orders (buys + sells)`}
              >
                {' '}
                (
                {formatNumber(results.totalOrders, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
                )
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
            <div className="export-menu-divider" />
            <div className="export-menu-section">
              <span className="export-menu-header">
                <Link2 size={14} /> Share
              </span>
              <button onClick={handleCopyLink} className="export-menu-item">
                {linkCopied ? 'Link Copied!' : 'Copy Shareable Link'}
                <span className="export-hint">Share config via URL</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})
