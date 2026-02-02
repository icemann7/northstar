/**
 * CSV & PDF Export Utility
 * Exports backtest results to CSV and PDF formats
 *
 * Note: jsPDF is loaded dynamically only when PDF export is requested
 * to reduce initial bundle size.
 */

/**
 * Convert data to CSV string
 *
 * @param {Array} data - Array of objects to convert
 * @param {Array} headers - Array of header names (keys)
 * @param {Object} headerLabels - Optional mapping of keys to display labels
 * @returns {string} CSV formatted string
 */
function toCSV(data, headers, headerLabels = {}) {
  // Create header row with labels
  const headerRow = headers.map(h => headerLabels[h] || h).join(',')

  // Create data rows
  const dataRows = data
    .map(row => {
      return headers
        .map(h => {
          const value = row[h]
          // Handle undefined/null
          if (value === undefined || value === null) return ''
          // Handle strings that might contain commas
          if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
            return `"${value.replace(/"/g, '""')}"`
          }
          // Handle numbers
          if (typeof value === 'number') {
            return isNaN(value) ? '' : value
          }
          return value
        })
        .join(',')
    })
    .join('\n')

  return `${headerRow}\n${dataRows}`
}

/**
 * Trigger file download in browser
 *
 * @param {string} content - File content
 * @param {string} filename - Download filename
 * @param {string} mimeType - MIME type (default: text/csv)
 */
function downloadFile(content, filename, mimeType = 'text/csv') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export trade log to CSV
 *
 * @param {Array} trades - Array of trade objects
 * @param {string} filename - Optional filename
 */
export function exportTradeLog(trades, filename = 'trade_log.csv') {
  if (!trades || trades.length === 0) {
    console.warn('No trades to export')
    return
  }

  const headers = [
    'executionDate',
    'symbol',
    'type',
    'executionPrice',
    'shares',
    'cost',
    'proceeds',
    'pnl',
    'pnlPercent',
    'commission',
    'slippage',
  ]

  const headerLabels = {
    executionDate: 'Date',
    symbol: 'Symbol',
    type: 'Type',
    executionPrice: 'Price',
    shares: 'Shares',
    cost: 'Cost',
    proceeds: 'Proceeds',
    pnl: 'P&L',
    pnlPercent: 'P&L %',
    commission: 'Commission',
    slippage: 'Slippage',
  }

  const csv = toCSV(trades, headers, headerLabels)
  downloadFile(csv, filename)
}

/**
 * Export equity curve to CSV
 *
 * @param {Array} equityWithDates - Array of { date, value } objects
 * @param {string} filename - Optional filename
 */
export function exportEquityCurve(equityWithDates, filename = 'equity_curve.csv') {
  if (!equityWithDates || equityWithDates.length === 0) {
    console.warn('No equity data to export')
    return
  }

  const headers = ['date', 'value']
  const headerLabels = {
    date: 'Date',
    value: 'Portfolio Value',
  }

  const csv = toCSV(equityWithDates, headers, headerLabels)
  downloadFile(csv, filename)
}

/**
 * Export metrics summary to CSV
 *
 * @param {Object} metrics - Metrics object
 * @param {string} filename - Optional filename
 */
export function exportMetricsSummary(metrics, filename = 'metrics_summary.csv') {
  if (!metrics) {
    console.warn('No metrics to export')
    return
  }

  // Define metric display names and order
  const metricLabels = {
    // Returns
    totalReturn: 'Total Return (%)',
    cagr: 'CAGR (%)',
    totalProfit: 'Total Profit ($)',
    initialCapital: 'Initial Capital ($)',
    finalValue: 'Final Value ($)',

    // Risk Metrics
    sharpeRatio: 'Sharpe Ratio',
    sortinoRatio: 'Sortino Ratio',
    maxDrawdown: 'Max Drawdown (%)',
    calmarRatio: 'Calmar Ratio',
    valueAtRisk: 'Value at Risk (%)',
    conditionalVaR: 'Conditional VaR (%)',
    ulcerIndex: 'Ulcer Index',
    recoveryFactor: 'Recovery Factor',

    // Drawdown Duration
    maxDrawdownDuration: 'Max DD Duration (days)',
    avgDrawdownDuration: 'Avg DD Duration (days)',

    // Trade Statistics
    totalTrades: 'Total Trades',
    winningTrades: 'Winning Trades',
    losingTrades: 'Losing Trades',
    winRate: 'Win Rate (%)',
    avgWin: 'Average Win ($)',
    avgLoss: 'Average Loss ($)',
    largestWin: 'Largest Win ($)',
    largestLoss: 'Largest Loss ($)',
    profitFactor: 'Profit Factor',
    expectancy: 'Expectancy ($)',
    avgTrade: 'Average Trade ($)',

    // Consecutive Stats
    maxConsecutiveLosses: 'Max Consecutive Losses',
    maxConsecutiveWins: 'Max Consecutive Wins',

    // Benchmark (if available)
    alpha: 'Alpha (%)',
    beta: 'Beta',
    correlation: 'Correlation',
    informationRatio: 'Information Ratio',

    // Other
    tradingDays: 'Trading Days',
  }

  // Convert metrics object to array format
  const data = Object.entries(metricLabels)
    .filter(([key]) => metrics[key] !== undefined)
    .map(([key, label]) => ({
      metric: label,
      value: metrics[key],
    }))

  const headers = ['metric', 'value']
  const headerLabels = {
    metric: 'Metric',
    value: 'Value',
  }

  const csv = toCSV(data, headers, headerLabels)
  downloadFile(csv, filename)
}

/**
 * Export monthly returns to CSV
 *
 * @param {Array} monthlyReturns - Array of { month, return } objects
 * @param {string} filename - Optional filename
 */
export function exportMonthlyReturns(monthlyReturns, filename = 'monthly_returns.csv') {
  if (!monthlyReturns || monthlyReturns.length === 0) {
    console.warn('No monthly returns to export')
    return
  }

  const headers = ['month', 'return']
  const headerLabels = {
    month: 'Month',
    return: 'Return (%)',
  }

  const csv = toCSV(monthlyReturns, headers, headerLabels)
  downloadFile(csv, filename)
}

/**
 * Export complete backtest results to a single CSV
 * Creates a comprehensive report with all data
 *
 * @param {Object} results - Complete backtest results
 * @param {string} filename - Optional filename
 */
export function exportFullReport(results, filename = 'backtest_report.csv') {
  if (!results) {
    console.warn('No results to export')
    return
  }

  let content = ''

  // Section: Summary Metrics
  content += 'BACKTEST SUMMARY\n'
  content += '-----------------\n'
  content += `Strategy,${results.strategy || 'N/A'}\n`
  content += `Start Date,${results.startDate || 'N/A'}\n`
  content += `End Date,${results.endDate || 'N/A'}\n`
  content += '\n'

  // Section: Performance Metrics
  content += 'PERFORMANCE METRICS\n'
  content += '-------------------\n'

  const metrics = results.metrics || results
  const metricRows = [
    ['Total Return', `${metrics.totalReturn}%`],
    ['CAGR', `${metrics.cagr}%`],
    ['Sharpe Ratio', metrics.sharpeRatio],
    ['Sortino Ratio', metrics.sortinoRatio],
    ['Max Drawdown', `${metrics.maxDrawdown}%`],
    ['Calmar Ratio', metrics.calmarRatio],
    ['Win Rate', `${metrics.winRate}%`],
    ['Profit Factor', metrics.profitFactor],
    ['Total Trades', metrics.totalTrades],
  ]

  metricRows.forEach(([label, value]) => {
    content += `${label},${value}\n`
  })

  content += '\n'

  // Section: Trade Log
  if (results.trades && results.trades.length > 0) {
    content += 'TRADE LOG\n'
    content += '---------\n'
    content += 'Date,Symbol,Type,Price,Shares,P&L,P&L %\n'

    results.trades.forEach(trade => {
      const pnl = trade.pnl !== undefined ? trade.pnl.toFixed(2) : ''
      const pnlPct = trade.pnlPercent !== undefined ? trade.pnlPercent.toFixed(2) : ''
      content += `${trade.executionDate},${trade.symbol},${trade.type},${trade.executionPrice},${trade.shares},${pnl},${pnlPct}\n`
    })

    content += '\n'
  }

  // Section: Equity Curve
  if (results.equityWithDates && results.equityWithDates.length > 0) {
    content += 'EQUITY CURVE\n'
    content += '------------\n'
    content += 'Date,Portfolio Value\n'

    results.equityWithDates.forEach(point => {
      content += `${point.date},${point.value.toFixed(2)}\n`
    })
  }

  downloadFile(content, filename)
}

/**
 * Export optimization results to CSV
 *
 * @param {Array} results - Array of optimization results
 * @param {string} filename - Optional filename
 */
export function exportOptimizationResults(results, filename = 'optimization_results.csv') {
  if (!results || results.length === 0) {
    console.warn('No optimization results to export')
    return
  }

  // Get all unique parameter keys
  const paramKeys = new Set()
  results.forEach(r => {
    if (r.params) {
      Object.keys(r.params).forEach(k => paramKeys.add(k))
    }
  })

  const headers = [
    ...Array.from(paramKeys),
    'totalReturn',
    'sharpeRatio',
    'maxDrawdown',
    'winRate',
    'totalTrades',
  ]

  const headerLabels = {
    totalReturn: 'Return (%)',
    sharpeRatio: 'Sharpe',
    maxDrawdown: 'Max DD (%)',
    winRate: 'Win Rate (%)',
    totalTrades: 'Trades',
  }

  // Flatten params into row
  const data = results.map(r => ({
    ...r.params,
    totalReturn: r.totalReturn,
    sharpeRatio: r.sharpeRatio,
    maxDrawdown: r.maxDrawdown,
    winRate: r.winRate,
    totalTrades: r.totalTrades,
  }))

  const csv = toCSV(data, headers, headerLabels)
  downloadFile(csv, filename)
}

/**
 * Export Monte Carlo simulation results to CSV
 *
 * @param {Object} monteCarloResults - Monte Carlo simulation results
 * @param {string} filename - Optional filename
 */
export function exportMonteCarloResults(monteCarloResults, filename = 'monte_carlo_results.csv') {
  if (!monteCarloResults) {
    console.warn('No Monte Carlo results to export')
    return
  }

  let content = ''

  // Summary statistics
  content += 'MONTE CARLO SIMULATION SUMMARY\n'
  content += '------------------------------\n'
  content += `Simulations,${monteCarloResults.simulations?.length || 0}\n`
  content += '\n'

  const stats = monteCarloResults.statistics
  if (stats) {
    content += 'DISTRIBUTION STATISTICS\n'
    content += 'Metric,Value\n'
    content += `Median Final Value,${stats.median?.toFixed(2)}\n`
    content += `Mean Final Value,${stats.mean?.toFixed(2)}\n`
    content += `5th Percentile,${stats.percentile5?.toFixed(2)}\n`
    content += `25th Percentile,${stats.percentile25?.toFixed(2)}\n`
    content += `75th Percentile,${stats.percentile75?.toFixed(2)}\n`
    content += `95th Percentile,${stats.percentile95?.toFixed(2)}\n`
    content += `Risk of Ruin,${monteCarloResults.riskOfRuin?.toFixed(2)}%\n`
    content += '\n'
  }

  // Confidence intervals
  if (monteCarloResults.confidenceIntervals) {
    content += 'CONFIDENCE INTERVALS\n'
    content += 'Confidence Level,Lower Bound,Upper Bound\n'
    Object.entries(monteCarloResults.confidenceIntervals).forEach(([level, bounds]) => {
      content += `${level}%,${bounds.lower?.toFixed(2)},${bounds.upper?.toFixed(2)}\n`
    })
    content += '\n'
  }

  // Individual simulation results (first 100)
  if (monteCarloResults.simulations && monteCarloResults.simulations.length > 0) {
    const sims = monteCarloResults.simulations.slice(0, 100)
    content += 'SIMULATION RESULTS (first 100)\n'
    content += 'Simulation,Final Value,Max Drawdown\n'
    sims.forEach((sim, i) => {
      content += `${i + 1},${sim.finalValue?.toFixed(2)},${sim.maxDrawdown?.toFixed(2)}\n`
    })
  }

  downloadFile(content, filename)
}

// =============================================================================
// PDF EXPORT FUNCTIONS (Dynamically loaded)
// =============================================================================

// Cache for dynamically loaded jsPDF modules
let pdfModulesPromise = null

/**
 * Dynamically load jsPDF and jspdf-autotable
 * Loads once and caches the result
 */
async function loadPdfModules() {
  if (!pdfModulesPromise) {
    pdfModulesPromise = Promise.all([import('jspdf'), import('jspdf-autotable')]).then(
      ([jspdfModule, autoTableModule]) => ({
        jsPDF: jspdfModule.jsPDF,
        autoTable: autoTableModule.default,
      })
    )
  }
  return pdfModulesPromise
}

/**
 * Format a number with commas and optional decimals
 */
function formatNumberPdf(num, decimals = 2) {
  if (num === null || num === undefined || isNaN(num)) return 'N/A'
  return Number(num).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

/**
 * Format currency for PDF
 */
function formatCurrencyPdf(num) {
  if (num === null || num === undefined || isNaN(num)) return 'N/A'
  return '$' + formatNumberPdf(num, 2)
}

/**
 * Format percentage for PDF
 */
function formatPercentPdf(num) {
  if (num === null || num === undefined || isNaN(num)) return 'N/A'
  return formatNumberPdf(num, 2) + '%'
}

/**
 * Export complete backtest report as PDF
 *
 * @param {Object} results - Complete backtest results
 * @param {Object} options - Export options
 * @param {string} filename - Optional filename
 */
export async function exportPDFReport(results, _options = {}, filename = 'backtest_report.pdf') {
  if (!results) {
    console.warn('No results to export')
    return
  }

  // Dynamically load jsPDF
  const { jsPDF, autoTable } = await loadPdfModules()

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15
  let yPos = 20

  // =========== HEADER ===========
  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59) // Slate-800
  doc.text('Backtest Report', margin, yPos)

  yPos += 10
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139) // Slate-500
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, yPos)
  doc.text('Northstar Trading Platform', pageWidth - margin, yPos, { align: 'right' })

  yPos += 10

  // Divider
  doc.setDrawColor(226, 232, 240) // Slate-200
  doc.setLineWidth(0.5)
  doc.line(margin, yPos, pageWidth - margin, yPos)

  yPos += 10

  // =========== CONFIGURATION SUMMARY ===========
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Configuration', margin, yPos)

  yPos += 8
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(71, 85, 105) // Slate-600

  const configItems = [
    ['Strategy', results.strategyId || results.strategy || 'Custom'],
    ['Symbols', Array.isArray(results.symbols) ? results.symbols.join(', ') : 'N/A'],
    ['Date Range', `${results.startDate || 'N/A'} to ${results.endDate || 'N/A'}`],
    ['Initial Capital', formatCurrencyPdf(results.initialCapital)],
  ]

  configItems.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold')
    doc.text(`${label}: `, margin, yPos)
    doc.setFont('helvetica', 'normal')
    doc.text(String(value), margin + 35, yPos)
    yPos += 6
  })

  yPos += 8

  // =========== PERFORMANCE SUMMARY ===========
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Performance Summary', margin, yPos)

  yPos += 8

  const metrics = results.metrics || results

  // Create metrics table
  const performanceData = [
    [
      'Total Return',
      formatPercentPdf(metrics.totalReturn),
      'Sharpe Ratio',
      formatNumberPdf(metrics.sharpeRatio),
    ],
    [
      'CAGR',
      formatPercentPdf(metrics.cagr),
      'Sortino Ratio',
      formatNumberPdf(metrics.sortinoRatio),
    ],
    [
      'Max Drawdown',
      formatPercentPdf(metrics.maxDrawdown),
      'Calmar Ratio',
      formatNumberPdf(metrics.calmarRatio),
    ],
    [
      'Final Value',
      formatCurrencyPdf(metrics.finalValue),
      'Profit Factor',
      formatNumberPdf(metrics.profitFactor),
    ],
  ]

  autoTable(doc, {
    startY: yPos,
    head: [],
    body: performanceData,
    theme: 'plain',
    styles: {
      fontSize: 10,
      cellPadding: 3,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 40 },
      1: { cellWidth: 35 },
      2: { fontStyle: 'bold', cellWidth: 40 },
      3: { cellWidth: 35 },
    },
    margin: { left: margin, right: margin },
  })

  yPos = doc.lastAutoTable.finalY + 10

  // =========== TRADE STATISTICS ===========
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Trade Statistics', margin, yPos)

  yPos += 8

  const tradeStats = [
    ['Total Trades', metrics.totalTrades || 0, 'Win Rate', formatPercentPdf(metrics.winRate)],
    ['Winning Trades', metrics.winningTrades || 0, 'Avg Win', formatCurrencyPdf(metrics.avgWin)],
    ['Losing Trades', metrics.losingTrades || 0, 'Avg Loss', formatCurrencyPdf(metrics.avgLoss)],
    [
      'Largest Win',
      formatCurrencyPdf(metrics.largestWin),
      'Largest Loss',
      formatCurrencyPdf(metrics.largestLoss),
    ],
  ]

  autoTable(doc, {
    startY: yPos,
    head: [],
    body: tradeStats,
    theme: 'plain',
    styles: {
      fontSize: 10,
      cellPadding: 3,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 40 },
      1: { cellWidth: 35 },
      2: { fontStyle: 'bold', cellWidth: 40 },
      3: { cellWidth: 35 },
    },
    margin: { left: margin, right: margin },
  })

  yPos = doc.lastAutoTable.finalY + 10

  // =========== RISK METRICS ===========
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Risk Metrics', margin, yPos)

  yPos += 8

  const riskMetrics = [
    [
      'Value at Risk (95%)',
      formatPercentPdf(metrics.valueAtRisk),
      'Recovery Factor',
      formatNumberPdf(metrics.recoveryFactor),
    ],
    [
      'Conditional VaR',
      formatPercentPdf(metrics.conditionalVaR),
      'Ulcer Index',
      formatNumberPdf(metrics.ulcerIndex),
    ],
    [
      'Max DD Duration',
      `${metrics.maxDrawdownDuration || 0} days`,
      'Tail Ratio',
      formatNumberPdf(metrics.tailRatio),
    ],
    [
      'Avg DD Duration',
      `${metrics.avgDrawdownDuration || 0} days`,
      'Omega Ratio',
      formatNumberPdf(metrics.omegaRatio),
    ],
  ]

  autoTable(doc, {
    startY: yPos,
    head: [],
    body: riskMetrics,
    theme: 'plain',
    styles: {
      fontSize: 10,
      cellPadding: 3,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 40 },
      1: { cellWidth: 35 },
      2: { fontStyle: 'bold', cellWidth: 40 },
      3: { cellWidth: 35 },
    },
    margin: { left: margin, right: margin },
  })

  yPos = doc.lastAutoTable.finalY + 15

  // =========== TRADE LOG (Top 20) ===========
  if (results.trades && results.trades.length > 0) {
    // Check if we need a new page
    if (yPos > 220) {
      doc.addPage()
      yPos = 20
    }

    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(30, 41, 59)
    doc.text('Recent Trades (Top 20)', margin, yPos)

    yPos += 8

    const tradeTableData = results.trades
      .slice(0, 20)
      .map(trade => [
        trade.executionDate || '',
        trade.symbol || '',
        trade.type || '',
        formatCurrencyPdf(trade.executionPrice),
        trade.shares || 0,
        trade.pnl !== undefined ? formatCurrencyPdf(trade.pnl) : '',
        trade.pnlPercent !== undefined ? formatPercentPdf(trade.pnlPercent) : '',
      ])

    autoTable(doc, {
      startY: yPos,
      head: [['Date', 'Symbol', 'Type', 'Price', 'Shares', 'P&L', 'P&L %']],
      body: tradeTableData,
      theme: 'striped',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 9,
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 20 },
        2: { cellWidth: 18 },
        3: { cellWidth: 25 },
        4: { cellWidth: 18 },
        5: { cellWidth: 25 },
        6: { cellWidth: 20 },
      },
      margin: { left: margin, right: margin },
    })

    yPos = doc.lastAutoTable.finalY + 10
  }

  // =========== FOOTER ===========
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(150)
    doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, {
      align: 'center',
    })
  }

  // Save PDF
  doc.save(filename)
}

/**
 * Export trade log as PDF
 *
 * @param {Array} trades - Array of trade objects
 * @param {string} filename - Optional filename
 */
export async function exportTradeLogPDF(trades, filename = 'trade_log.pdf') {
  if (!trades || trades.length === 0) {
    console.warn('No trades to export')
    return
  }

  // Dynamically load jsPDF
  const { jsPDF, autoTable } = await loadPdfModules()

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15

  // Header
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Trade Log', margin, 20)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139)
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 28)
  doc.text(`Total Trades: ${trades.length}`, pageWidth - margin, 28, { align: 'right' })

  // Trade table
  const tableData = trades.map(trade => [
    trade.executionDate || '',
    trade.symbol || '',
    trade.type || '',
    formatCurrencyPdf(trade.executionPrice),
    trade.shares || 0,
    trade.cost !== undefined ? formatCurrencyPdf(trade.cost) : '',
    trade.proceeds !== undefined ? formatCurrencyPdf(trade.proceeds) : '',
    trade.pnl !== undefined ? formatCurrencyPdf(trade.pnl) : '',
    trade.pnlPercent !== undefined ? formatPercentPdf(trade.pnlPercent) : '',
    trade.commission !== undefined ? formatCurrencyPdf(trade.commission) : '',
    trade.exitReason || '',
  ])

  autoTable(doc, {
    startY: 35,
    head: [
      [
        'Date',
        'Symbol',
        'Type',
        'Price',
        'Shares',
        'Cost',
        'Proceeds',
        'P&L',
        'P&L %',
        'Commission',
        'Exit Reason',
      ],
    ],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
    },
    styles: {
      fontSize: 7,
      cellPadding: 2,
    },
    margin: { left: margin, right: margin },
  })

  // Page numbers
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(150)
    doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, {
      align: 'center',
    })
  }

  doc.save(filename)
}

/**
 * Export metrics summary as PDF
 *
 * @param {Object} metrics - Metrics object
 * @param {string} filename - Optional filename
 */
export async function exportMetricsSummaryPDF(metrics, filename = 'metrics_summary.pdf') {
  if (!metrics) {
    console.warn('No metrics to export')
    return
  }

  // Dynamically load jsPDF
  const { jsPDF, autoTable } = await loadPdfModules()

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const _pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15
  let yPos = 20

  // Header
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 41, 59)
  doc.text('Performance Metrics Summary', margin, yPos)

  yPos += 15

  // Define metric groups
  const metricGroups = [
    {
      title: 'Returns',
      items: [
        ['Total Return', formatPercentPdf(metrics.totalReturn)],
        ['CAGR', formatPercentPdf(metrics.cagr)],
        ['Total Profit', formatCurrencyPdf(metrics.totalProfit)],
        ['Initial Capital', formatCurrencyPdf(metrics.initialCapital)],
        ['Final Value', formatCurrencyPdf(metrics.finalValue)],
      ],
    },
    {
      title: 'Risk-Adjusted Returns',
      items: [
        ['Sharpe Ratio', formatNumberPdf(metrics.sharpeRatio)],
        ['Sortino Ratio', formatNumberPdf(metrics.sortinoRatio)],
        ['Calmar Ratio', formatNumberPdf(metrics.calmarRatio)],
        ['Omega Ratio', formatNumberPdf(metrics.omegaRatio)],
        ['Tail Ratio', formatNumberPdf(metrics.tailRatio)],
      ],
    },
    {
      title: 'Risk Metrics',
      items: [
        ['Max Drawdown', formatPercentPdf(metrics.maxDrawdown)],
        ['Value at Risk (95%)', formatPercentPdf(metrics.valueAtRisk)],
        ['Conditional VaR', formatPercentPdf(metrics.conditionalVaR)],
        ['Ulcer Index', formatNumberPdf(metrics.ulcerIndex)],
        ['Recovery Factor', formatNumberPdf(metrics.recoveryFactor)],
      ],
    },
    {
      title: 'Trade Statistics',
      items: [
        ['Total Trades', metrics.totalTrades],
        ['Win Rate', formatPercentPdf(metrics.winRate)],
        ['Profit Factor', formatNumberPdf(metrics.profitFactor)],
        ['Expectancy', formatCurrencyPdf(metrics.expectancy)],
        ['Avg Trade', formatCurrencyPdf(metrics.avgTrade)],
      ],
    },
  ]

  metricGroups.forEach(group => {
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(30, 41, 59)
    doc.text(group.title, margin, yPos)
    yPos += 5

    autoTable(doc, {
      startY: yPos,
      head: [],
      body: group.items,
      theme: 'plain',
      styles: {
        fontSize: 10,
        cellPadding: 3,
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 50 },
        1: { cellWidth: 40 },
      },
      margin: { left: margin, right: margin },
    })

    yPos = doc.lastAutoTable.finalY + 10
  })

  doc.save(filename)
}
