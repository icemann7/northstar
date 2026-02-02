import { useState, useCallback, useEffect } from 'react'
import {
  FlaskConical,
  Play,
  TrendingUp,
  TrendingDown,
  Target,
  AlertTriangle,
  BarChart2,
  Calendar,
  DollarSign,
  Check,
  X,
  Percent,
  Activity,
  PieChart,
  LineChart,
  List,
  ChevronDown,
  ChevronUp,
  Zap,
  Info,
  RotateCcw,
  Loader2,
  Download,
  Settings,
  Shuffle,
  GitBranch,
  Sliders,
  Shield,
  Crosshair,
  Plus,
  Save as _Save,
  Upload as _Upload,
  FileJson as _FileJson,
  Layers,
  TrendingUp as _TrendUp,
  Database,
  Award,
} from 'lucide-react'
import Card from '../components/common/Card'
import { formatCurrency } from '../utils/formatters'
import {
  runBacktest,
  SLIPPAGE_MODELS as _SLIPPAGE_MODELS,
  DEFAULT_TRANSACTION_COSTS as _DEFAULT_TRANSACTION_COSTS,
} from '../services/backtest/engine'
import { runWalkForwardValidation } from '../services/backtest/validation'
import { BENCHMARKS, runBenchmarkComparison } from '../services/backtest/benchmark'
import { POSITION_SIZING_METHODS } from '../services/backtest/positionSizing'
import { runMonteCarloSimulation, generateHistogram } from '../services/backtest/monteCarlo'
import {
  runGridSearch,
  STRATEGY_PARAMETERS,
  getStrategyParameterRanges,
  OPTIMIZATION_OBJECTIVES,
} from '../services/backtest/optimizer'
import {
  exportTradeLog,
  exportEquityCurve,
  exportMetricsSummary,
  exportFullReport,
  exportMonteCarloResults,
  exportOptimizationResults,
  exportPDFReport,
  exportTradeLogPDF,
  exportMetricsSummaryPDF,
} from '../utils/csvExport'
import { StrategyBuilder } from '../components/StrategyBuilder'
import { loadCustomStrategies } from '../services/backtest/strategyCompiler'
import { useStrategies } from '../contexts/StrategyContext'
import {
  analyzeDataQuality,
  generateDataQualityWarnings,
  calculateDataQualityScore,
  getQualityGrade,
} from '../services/backtest/dataQuality'
import { calculateExtendedMetrics, calculateRollingWindows } from '../services/backtest/metrics'
import {
  runRegimeAnalysis,
  REGIME_TYPES as _REGIME_TYPES,
  REGIME_COLORS,
  formatRegimeName,
} from '../services/backtest/regimeDetection'
import { analyzePortfolio } from '../services/backtest/portfolio'
import InteractiveEquityCurve from '../components/Backtest/InteractiveEquityCurve'
import DrawdownChart from '../components/Backtest/DrawdownChart'
import MonteCarloFanChart from '../components/Backtest/MonteCarloFanChart'
import WalkForwardTimeline from '../components/Backtest/WalkForwardTimeline'
import CorrelationHeatmap from '../components/Backtest/CorrelationHeatmap'
import RollingMetricsChart from '../components/Backtest/RollingMetricsChart'
import CandlestickChart from '../components/Backtest/CandlestickChart'
import { ChartSyncProvider } from '../components/Backtest/ChartSyncProvider'

// Sector definitions for filtering
const SECTORS = {
  TECHNOLOGY: 'Technology',
  CONSUMER_DISCRETIONARY: 'Consumer Discretionary',
  COMMUNICATION: 'Communication Services',
  FINANCIAL: 'Financial',
  HEALTHCARE: 'Healthcare',
  INDUSTRIAL: 'Industrial',
  ENERGY: 'Energy',
  ETF: 'ETF',
}

// Popular symbols for quick selection with sector/industry info
const stockSymbols = [
  { symbol: 'AAPL', name: 'Apple', sector: SECTORS.TECHNOLOGY, industry: 'Consumer Electronics' },
  { symbol: 'GOOGL', name: 'Google', sector: SECTORS.COMMUNICATION, industry: 'Internet Services' },
  { symbol: 'MSFT', name: 'Microsoft', sector: SECTORS.TECHNOLOGY, industry: 'Software' },
  {
    symbol: 'AMZN',
    name: 'Amazon',
    sector: SECTORS.CONSUMER_DISCRETIONARY,
    industry: 'E-Commerce',
  },
  { symbol: 'NVDA', name: 'NVIDIA', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  {
    symbol: 'TSLA',
    name: 'Tesla',
    sector: SECTORS.CONSUMER_DISCRETIONARY,
    industry: 'Electric Vehicles',
  },
  { symbol: 'META', name: 'Meta', sector: SECTORS.COMMUNICATION, industry: 'Social Media' },
  { symbol: 'SPY', name: 'S&P 500 ETF', sector: SECTORS.ETF, industry: 'Index Fund' },
  { symbol: 'JPM', name: 'JPMorgan', sector: SECTORS.FINANCIAL, industry: 'Banking' },
  {
    symbol: 'JNJ',
    name: 'Johnson & Johnson',
    sector: SECTORS.HEALTHCARE,
    industry: 'Pharmaceuticals',
  },
  { symbol: 'XOM', name: 'Exxon Mobil', sector: SECTORS.ENERGY, industry: 'Oil & Gas' },
  { symbol: 'BA', name: 'Boeing', sector: SECTORS.INDUSTRIAL, industry: 'Aerospace' },
  { symbol: 'V', name: 'Visa', sector: SECTORS.FINANCIAL, industry: 'Payment Services' },
  { symbol: 'DIS', name: 'Disney', sector: SECTORS.COMMUNICATION, industry: 'Entertainment' },
  { symbol: 'AMD', name: 'AMD', sector: SECTORS.TECHNOLOGY, industry: 'Semiconductors' },
  { symbol: 'NFLX', name: 'Netflix', sector: SECTORS.COMMUNICATION, industry: 'Streaming' },
]

// Crypto symbols mapped to CoinGecko IDs with categories
const cryptoSymbols = [
  { symbol: 'bitcoin', name: 'Bitcoin', displaySymbol: 'BTC', category: 'Store of Value' },
  { symbol: 'ethereum', name: 'Ethereum', displaySymbol: 'ETH', category: 'Smart Contract' },
  { symbol: 'solana', name: 'Solana', displaySymbol: 'SOL', category: 'Smart Contract' },
  { symbol: 'ripple', name: 'Ripple', displaySymbol: 'XRP', category: 'Payment' },
  { symbol: 'cardano', name: 'Cardano', displaySymbol: 'ADA', category: 'Smart Contract' },
  { symbol: 'dogecoin', name: 'Dogecoin', displaySymbol: 'DOGE', category: 'Meme' },
  { symbol: 'avalanche-2', name: 'Avalanche', displaySymbol: 'AVAX', category: 'Smart Contract' },
  { symbol: 'chainlink', name: 'Chainlink', displaySymbol: 'LINK', category: 'Oracle' },
]

// Pre-built strategies
const strategies = [
  {
    id: 'rsi_momentum',
    name: 'RSI Momentum',
    description: 'Buy oversold, sell overbought',
    risk: 'moderate',
  },
  {
    id: 'ma_crossover',
    name: 'Moving Average Crossover',
    description: '50/200 day MA strategy',
    risk: 'low',
  },
  { id: 'breakout', name: 'Breakout Strategy', description: 'Buy on 52-week highs', risk: 'high' },
  {
    id: 'mean_reversion',
    name: 'Mean Reversion',
    description: 'Buy dips, sell rallies',
    risk: 'moderate',
  },
  {
    id: 'trend_following',
    name: 'Trend Following',
    description: 'Follow the trend with stops',
    risk: 'moderate',
  },
]

// Position sizing method labels
const positionSizingLabels = {
  [POSITION_SIZING_METHODS.FIXED_PERCENT]: 'Fixed Percent',
  [POSITION_SIZING_METHODS.KELLY_CRITERION]: 'Kelly Criterion',
  [POSITION_SIZING_METHODS.FIXED_FRACTIONAL]: 'Fixed Fractional',
  [POSITION_SIZING_METHODS.VOLATILITY_BASED]: 'Volatility Based',
  [POSITION_SIZING_METHODS.EQUAL_WEIGHT]: 'Equal Weight',
}

function Backtest() {
  // Basic config state
  const [assetClass, setAssetClass] = useState('stocks')
  const [selectedSymbols, setSelectedSymbols] = useState(['AAPL', 'MSFT'])
  const [strategy, setStrategy] = useState('rsi_momentum')
  const [startDate, setStartDate] = useState('2023-01-01')
  const [endDate, setEndDate] = useState('2024-01-01')
  const [capital, setCapital] = useState('10000')
  const [commission, setCommission] = useState('0.001')

  // Results state
  const [results, setResults] = useState(null)
  const [rawResults, setRawResults] = useState(null) // Raw backtest results for advanced features
  const [isRunning, setIsRunning] = useState(false)
  const [resultsTab, setResultsTab] = useState('performance')
  const [progress, setProgress] = useState({ message: '', progress: 0 })
  const [error, setError] = useState(null)

  // Advanced config sections expanded state
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [showStrategyBuilder, setShowStrategyBuilder] = useState(false)

  // Walk-Forward Validation state
  const [enableWalkForward, setEnableWalkForward] = useState(false)
  const [inSampleRatio, setInSampleRatio] = useState(0.7)
  const [validationResults, setValidationResults] = useState(null)

  // Benchmark Comparison state
  const [enableBenchmark, setEnableBenchmark] = useState(false)
  const [benchmark, setBenchmark] = useState('SPY')
  const [benchmarkResults, setBenchmarkResults] = useState(null)

  // Position Sizing state
  const [positionSizingMethod, setPositionSizingMethod] = useState(
    POSITION_SIZING_METHODS.FIXED_PERCENT
  )
  const [positionSizingPercent, setPositionSizingPercent] = useState('95')
  const [riskPerTrade, setRiskPerTrade] = useState('2')

  // Slippage state
  const [slippagePercent, setSlippagePercent] = useState('0.1')
  const [slippageModel, _setSlippageModel] = useState('percentage')

  // Monte Carlo state
  const [enableMonteCarlo, setEnableMonteCarlo] = useState(false)
  const [monteCarloSimulations, setMonteCarloSimulations] = useState('1000')
  const [monteCarloResults, setMonteCarloResults] = useState(null)
  const [_isRunningMonteCarlo, setIsRunningMonteCarlo] = useState(false)

  // Optimization state
  const [enableOptimization, setEnableOptimization] = useState(false)
  const [optimizationObjective, setOptimizationObjective] = useState(
    OPTIMIZATION_OBJECTIVES.SHARPE_RATIO
  )
  const [paramRanges, setParamRanges] = useState({})
  const [optimizationResults, setOptimizationResults] = useState(null)
  const [_isRunningOptimization, setIsRunningOptimization] = useState(false)

  // Custom Strategies state (from localStorage)
  const [customStrategies, setCustomStrategies] = useState([])
  const [currentStrategyDefinition, setCurrentStrategyDefinition] = useState(null)

  // Saved Strategies from StrategyContext (Supabase-backed)
  const { userStrategies: savedStrategies, loading: _strategiesLoading } = useStrategies()

  // Export dropdown state
  const [showExportMenu, setShowExportMenu] = useState(false)

  // Extended Analytics state
  const [extendedMetrics, setExtendedMetrics] = useState(null)
  const [regimeAnalysis, setRegimeAnalysis] = useState(null)
  const [dataQuality, setDataQuality] = useState(null)
  const [portfolioAnalysis, setPortfolioAnalysis] = useState(null)

  // Rolling Metrics state
  const [rollingMetrics, setRollingMetrics] = useState(null)
  const [selectedRollingMetric, setSelectedRollingMetric] = useState('rollingSharpe')

  // Candlestick Chart state
  const [showCandlestickChart, setShowCandlestickChart] = useState(true)
  const [selectedPriceChartSymbol, setSelectedPriceChartSymbol] = useState(null)

  // Transaction Cost Model state (enhanced)
  const [transactionCostModel, setTransactionCostModel] = useState('percentage')
  const [bidAskSpread, setBidAskSpread] = useState('10') // basis points
  const [marketImpactCoeff, setMarketImpactCoeff] = useState('0.1')
  const [enablePartialFills, setEnablePartialFills] = useState(false)

  // Risk Management state
  const [enableStopLoss, setEnableStopLoss] = useState(false)
  const [stopLossPercent, setStopLossPercent] = useState('5')
  const [stopLossType, setStopLossType] = useState('percent') // 'percent' | 'atr'
  const [enableTakeProfit, setEnableTakeProfit] = useState(false)
  const [takeProfitPercent, setTakeProfitPercent] = useState('10')
  const [enableTrailingStop, setEnableTrailingStop] = useState(false)
  const [trailingStopPercent, setTrailingStopPercent] = useState('5')

  // Short Selling state
  const [enableShortSelling, setEnableShortSelling] = useState(false)

  // Order Type state (Limit/Stop Orders)
  const [orderType, setOrderType] = useState('market') // 'market' | 'limit' | 'stop' | 'stop_limit'
  const [limitOffsetPercent, setLimitOffsetPercent] = useState('0.5') // Limit price offset from signal
  const [stopTriggerPercent, setStopTriggerPercent] = useState('1') // Stop trigger offset

  // Maximum Open Positions state
  const [maxOpenPositions, setMaxOpenPositions] = useState('5')
  const [enableMaxPositions, setEnableMaxPositions] = useState(false)

  // Strategy Comparison state
  const [enableComparison, setEnableComparison] = useState(false)
  const [comparisonStrategies, setComparisonStrategies] = useState(['rsi_momentum', 'ma_crossover'])
  const [comparisonResults, setComparisonResults] = useState(null)

  // Sector/Industry Filter state
  const [sectorFilter, setSectorFilter] = useState('all') // 'all' or specific sector

  // Portfolio Rebalancing state
  const [enableRebalancing, setEnableRebalancing] = useState(false)
  const [rebalanceFrequency, setRebalanceFrequency] = useState('monthly') // 'weekly', 'monthly', 'quarterly'
  const [rebalanceThreshold, setRebalanceThreshold] = useState('5') // % deviation to trigger rebalance

  // Load custom strategies on mount
  useEffect(() => {
    const loaded = loadCustomStrategies()
    setCustomStrategies(loaded)
  }, [])

  // Update param ranges when strategy changes
  useEffect(() => {
    if (enableOptimization && STRATEGY_PARAMETERS[strategy]) {
      setParamRanges(getStrategyParameterRanges(strategy))
    }
  }, [strategy, enableOptimization])

  const allSymbols = assetClass === 'stocks' ? stockSymbols : cryptoSymbols

  // Filter symbols by sector/category
  const symbols =
    sectorFilter === 'all'
      ? allSymbols
      : allSymbols.filter(s =>
          assetClass === 'stocks' ? s.sector === sectorFilter : s.category === sectorFilter
        )

  // Get unique sectors/categories for filter dropdown
  const filterOptions =
    assetClass === 'stocks'
      ? [...new Set(stockSymbols.map(s => s.sector))]
      : [...new Set(cryptoSymbols.map(s => s.category))]

  const toggleSymbol = symbol => {
    setSelectedSymbols(prev =>
      prev.includes(symbol) ? prev.filter(s => s !== symbol) : [...prev, symbol]
    )
  }

  // Get all available strategies (built-in + custom + saved)
  const allStrategies = [
    ...strategies,
    ...customStrategies.map(cs => ({
      id: `custom_${cs.id}`,
      name: cs.name,
      description: 'Custom Strategy',
      risk: 'custom',
      isCustom: true,
      definition: cs,
    })),
    ...(savedStrategies || []).map(s => ({
      id: `saved_${s.id}`,
      name: s.name,
      description: s.description || 'Saved Strategy',
      risk: s.risk || 'medium',
      isSaved: true,
      definition: s,
    })),
  ]

  const handleRunBacktest = useCallback(async () => {
    if (selectedSymbols.length === 0) return

    setIsRunning(true)
    setError(null)
    setResults(null)
    setRawResults(null)
    setValidationResults(null)
    setBenchmarkResults(null)
    setMonteCarloResults(null)
    setOptimizationResults(null)
    setExtendedMetrics(null)
    setRegimeAnalysis(null)
    setDataQuality(null)
    setPortfolioAnalysis(null)
    setRollingMetrics(null)
    setComparisonResults(null)
    setProgress({ message: 'Starting backtest...', progress: 0 })

    try {
      // Build config with enhanced transaction costs
      const config = {
        symbols: selectedSymbols,
        startDate,
        endDate,
        initialCapital: parseFloat(capital) || 10000,
        commission: parseFloat(commission) || 0.001,
        strategyId: strategy.startsWith('custom_') ? null : strategy,
        customStrategy: strategy.startsWith('custom_')
          ? customStrategies.find(cs => `custom_${cs.id}` === strategy)
          : null,
        assetType: assetClass,
        slippageModel: transactionCostModel,
        slippagePercent: parseFloat(slippagePercent) || 0,
        // Enhanced transaction costs
        transactionCosts: {
          commission: parseFloat(commission) || 0.001,
          bidAskSpreadBps: parseFloat(bidAskSpread) || 10,
          marketImpactCoeff: parseFloat(marketImpactCoeff) || 0.1,
          enablePartialFills,
          maxParticipationRate: 0.05,
        },
        positionSizing: positionSizingMethod,
        positionSizingParams: {
          percent: parseFloat(positionSizingPercent) / 100 || 0.95,
          riskPercent: parseFloat(riskPerTrade) || 2,
          // Pass stop loss percent for Fixed Fractional sizing
          stopLossPercent: enableStopLoss ? parseFloat(stopLossPercent) : 5,
        },
        // Risk Management
        riskManagement: {
          stopLoss: enableStopLoss
            ? {
                type: stopLossType,
                value: parseFloat(stopLossPercent) / 100,
              }
            : null,
          takeProfit: enableTakeProfit ? parseFloat(takeProfitPercent) / 100 : null,
          trailingStop: enableTrailingStop ? parseFloat(trailingStopPercent) / 100 : null,
        },
        // Short Selling
        enableShortSelling,
        // Order Types (Limit/Stop)
        orderType,
        orderTypeParams: {
          limitOffsetPercent: parseFloat(limitOffsetPercent) / 100 || 0.005,
          stopTriggerPercent: parseFloat(stopTriggerPercent) / 100 || 0.01,
        },
        // Max Positions
        maxOpenPositions: enableMaxPositions ? parseInt(maxOpenPositions, 10) : null,
        // Portfolio Rebalancing
        rebalancing: enableRebalancing
          ? {
              frequency: rebalanceFrequency,
              threshold: parseFloat(rebalanceThreshold) / 100 || 0.05,
            }
          : null,
        onProgress: progressData => {
          setProgress({
            message: progressData.message || progressData.step || 'Processing...',
            progress: progressData.progress || 0,
          })
        },
      }

      // Run optimization if enabled
      if (enableOptimization && Object.keys(paramRanges).length > 0) {
        setIsRunningOptimization(true)
        setProgress({ message: 'Running parameter optimization...', progress: 0 })

        const optResults = await runGridSearch(config, paramRanges, {
          objective: optimizationObjective,
          maxCombinations: 500,
          onProgress: p => {
            setProgress({
              message: `Optimization: Testing combination ${p.current}/${p.total}`,
              progress: (p.current / p.total) * 50,
            })
          },
        })

        setOptimizationResults(optResults)
        setIsRunningOptimization(false)

        // Use best parameters for main backtest
        if (optResults.best && optResults.best.params) {
          config.strategyParams = optResults.best.params
        }
      }

      // Run walk-forward validation if enabled
      if (enableWalkForward) {
        setProgress({ message: 'Running walk-forward validation...', progress: 60 })

        const valResults = await runWalkForwardValidation(config, {
          inSampleRatio,
          onProgress: p => {
            setProgress({
              message: `Walk-forward: ${p.phase} phase`,
              progress: 60 + (p.progress || 0) * 0.2,
            })
          },
        })

        setValidationResults(valResults)
      }

      // Run main backtest
      setProgress({ message: 'Running strategy simulation...', progress: 80 })
      const backtestResults = await runBacktest(config)
      setRawResults(backtestResults)

      // Run benchmark comparison if enabled
      if (enableBenchmark) {
        setProgress({ message: 'Fetching benchmark data...', progress: 90 })
        try {
          const benchResults = await runBenchmarkComparison(
            backtestResults,
            benchmark,
            parseFloat(capital) || 10000
          )
          setBenchmarkResults(benchResults)
        } catch (benchError) {
          console.warn('Benchmark comparison failed:', benchError.message)
        }
      }

      // Transform results to match the UI's expected format
      const transformedResults = {
        symbols: selectedSymbols,
        totalReturn: Number(backtestResults.metrics.totalReturn.toFixed(2)),
        sharpeRatio: backtestResults.metrics.sharpeRatio,
        sortinoRatio: backtestResults.metrics.sortinoRatio,
        maxDrawdown: Number(backtestResults.metrics.maxDrawdown.toFixed(2)),
        winRate: backtestResults.metrics.winRate,
        profitFactor: backtestResults.metrics.profitFactor,
        totalTrades: backtestResults.metrics.totalTrades,
        winningTrades: backtestResults.metrics.winningTrades,
        losingTrades: backtestResults.metrics.losingTrades,
        avgWin: backtestResults.metrics.avgWin,
        avgLoss: backtestResults.metrics.avgLoss,
        largestWin: backtestResults.metrics.largestWin,
        largestLoss: backtestResults.metrics.largestLoss,
        avgHoldingDays: backtestResults.metrics.avgHoldingDays || 5,
        initialCapital: parseFloat(capital) || 10000,
        finalValue: backtestResults.metrics.finalValue,
        totalProfit: backtestResults.metrics.finalValue - (parseFloat(capital) || 10000),
        equityCurve: backtestResults.equityCurve,
        equityWithDates: backtestResults.equityWithDates,
        monthlyReturns: backtestResults.monthlyReturns || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        // Advanced metrics
        calmarRatio: backtestResults.metrics.calmarRatio,
        cagr: backtestResults.metrics.cagr,
        valueAtRisk: backtestResults.metrics.valueAtRisk,
        conditionalVaR: backtestResults.metrics.conditionalVaR,
        ulcerIndex: backtestResults.metrics.ulcerIndex,
        recoveryFactor: backtestResults.metrics.recoveryFactor,
        drawdownDuration: backtestResults.metrics.drawdownDuration,
        consecutiveLosses: backtestResults.metrics.consecutiveLosses,
        trades: backtestResults.trades.map((trade, index) => ({
          id: trade.id || index + 1,
          symbol: trade.symbol,
          type: trade.type,
          date: trade.executionDate,
          price: trade.executionPrice,
          shares: trade.shares,
          pnl: trade.pnl || 0,
          pnlPercent: trade.pnlPercent || 0,
          slippage: trade.slippage || 0,
          exitReason: trade.exitReason || null,
        })),
      }

      setResults(transformedResults)

      // Set default price chart symbol to the first selected symbol
      if (selectedSymbols.length > 0 && !selectedPriceChartSymbol) {
        setSelectedPriceChartSymbol(selectedSymbols[0])
      }

      // Calculate extended metrics (Omega, Tail ratio, etc.)
      try {
        const extMetrics = calculateExtendedMetrics(
          backtestResults.equityCurve,
          backtestResults.trades,
          parseFloat(capital) || 10000,
          backtestResults.equityCurve.length
        )
        setExtendedMetrics(extMetrics)
      } catch (extErr) {
        console.warn('Extended metrics calculation failed:', extErr.message)
      }

      // Calculate rolling metrics (Rolling Sharpe, Returns, Volatility, Max DD)
      if (backtestResults.equityWithDates && backtestResults.equityWithDates.length > 63) {
        try {
          const rollingData = calculateRollingWindows(backtestResults.equityWithDates)
          setRollingMetrics(rollingData)
        } catch (rollErr) {
          console.warn('Rolling metrics calculation failed:', rollErr.message)
          setRollingMetrics(null)
        }
      } else {
        setRollingMetrics(null)
      }

      // Run regime analysis if we have price data
      if (backtestResults.priceData && backtestResults.trades.length > 0) {
        try {
          const regimeResults = runRegimeAnalysis(backtestResults.priceData, backtestResults.trades)
          setRegimeAnalysis(regimeResults)
        } catch (regimeErr) {
          console.warn('Regime analysis failed:', regimeErr.message)
        }
      }

      // Run data quality analysis if we have price data
      if (backtestResults.priceData) {
        try {
          const qualityReport = analyzeDataQuality(backtestResults.priceData, selectedSymbols[0], {
            startDate,
            endDate,
          })
          const warnings = generateDataQualityWarnings(qualityReport)
          const score = calculateDataQualityScore(qualityReport)
          const grade = getQualityGrade(score)
          setDataQuality({ ...qualityReport, warnings, score, grade })
        } catch (qualityErr) {
          console.warn('Data quality analysis failed:', qualityErr.message)
        }
      }

      // Run portfolio analysis for multi-asset backtests
      if (selectedSymbols.length > 1 && backtestResults.symbolPriceData) {
        try {
          // Calculate symbol returns from price data
          const symbolReturns = {}
          for (const [symbol, priceData] of Object.entries(backtestResults.symbolPriceData)) {
            const returns = []
            for (let i = 1; i < priceData.length; i++) {
              const ret = (priceData[i].close - priceData[i - 1].close) / priceData[i - 1].close
              returns.push(ret)
            }
            symbolReturns[symbol] = returns
          }

          // Create positions from final positions
          const positions = Object.entries(backtestResults.finalPositions || {}).map(
            ([symbol, pos]) => ({
              symbol,
              shares: pos.shares || 0,
              value: (pos.shares || 0) * (pos.avgCost || 0),
            })
          )

          // If no positions, create equal-weight mock positions for correlation analysis
          if (positions.length === 0) {
            const equalWeight = (parseFloat(capital) || 10000) / selectedSymbols.length
            selectedSymbols.forEach(symbol => {
              positions.push({ symbol, shares: 1, value: equalWeight })
            })
          }

          const portfolioData = analyzePortfolio(
            positions,
            symbolReturns,
            backtestResults.equityCurve,
            { riskFreeRate: 0.02 / 252 }
          )

          setPortfolioAnalysis(portfolioData)
        } catch (portfolioErr) {
          console.warn('Portfolio analysis failed:', portfolioErr.message)
        }
      }

      // Run strategy comparison if enabled
      if (enableComparison && comparisonStrategies.length >= 2) {
        setProgress({ message: 'Running strategy comparison...', progress: 92 })

        const compResults = []
        for (let i = 0; i < comparisonStrategies.length; i++) {
          const stratId = comparisonStrategies[i]
          setProgress({
            message: `Comparing: ${strategies.find(s => s.id === stratId)?.name || stratId}`,
            progress: 92 + (i / comparisonStrategies.length) * 3,
          })

          const compConfig = {
            ...config,
            strategyId: stratId,
            customStrategy: null,
            onProgress: null,
          }

          try {
            const stratResults = await runBacktest(compConfig)
            compResults.push({
              strategyId: stratId,
              strategyName: strategies.find(s => s.id === stratId)?.name || stratId,
              metrics: stratResults.metrics,
              equityWithDates: stratResults.equityWithDates,
              trades: stratResults.trades,
            })
          } catch (stratErr) {
            console.warn(`Comparison failed for ${stratId}:`, stratErr.message)
          }
        }

        setComparisonResults(compResults)
      }

      // Run Monte Carlo if enabled (after main backtest)
      if (enableMonteCarlo) {
        setIsRunningMonteCarlo(true)
        setProgress({ message: 'Running Monte Carlo simulation...', progress: 95 })

        const mcResults = await runMonteCarloSimulation(backtestResults, {
          simulations: parseInt(monteCarloSimulations) || 1000,
          onProgress: p => {
            setProgress({
              message: `Monte Carlo: Simulation ${p.current}/${p.total}`,
              progress: 95 + (p.current / p.total) * 5,
            })
          },
        })

        setMonteCarloResults(mcResults)
        setIsRunningMonteCarlo(false)
      }
    } catch (err) {
      console.error('Backtest error:', err)
      setError(err.message || 'An error occurred while running the backtest')
    } finally {
      setIsRunning(false)
      setIsRunningMonteCarlo(false)
      setIsRunningOptimization(false)
      setProgress({ message: '', progress: 0 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedSymbols,
    startDate,
    endDate,
    capital,
    commission,
    strategy,
    assetClass,
    enableWalkForward,
    inSampleRatio,
    enableBenchmark,
    benchmark,
    positionSizingMethod,
    positionSizingPercent,
    riskPerTrade,
    slippagePercent,
    slippageModel,
    enableMonteCarlo,
    monteCarloSimulations,
    enableOptimization,
    paramRanges,
    optimizationObjective,
    customStrategies,
    enableComparison,
    comparisonStrategies,
  ])

  const handleReset = () => {
    setResults(null)
    setRawResults(null)
    setError(null)
    setValidationResults(null)
    setBenchmarkResults(null)
    setMonteCarloResults(null)
    setOptimizationResults(null)
    setExtendedMetrics(null)
    setRegimeAnalysis(null)
    setDataQuality(null)
    setPortfolioAnalysis(null)
    setRollingMetrics(null)
    setSelectedSymbols(assetClass === 'stocks' ? ['AAPL', 'MSFT'] : ['bitcoin', 'ethereum'])
    setStrategy('rsi_momentum')
    setStartDate('2023-01-01')
    setEndDate('2024-01-01')
    setCapital('10000')
  }

  const handleExport = type => {
    if (!results || !rawResults) return

    const filename = `backtest_${strategy}_${startDate}_${endDate}`

    switch (type) {
      case 'trades':
        exportTradeLog(rawResults.trades, `${filename}_trades.csv`)
        break
      case 'equity':
        exportEquityCurve(rawResults.equityWithDates, `${filename}_equity.csv`)
        break
      case 'metrics':
        exportMetricsSummary(rawResults.metrics, `${filename}_metrics.csv`)
        break
      case 'full':
        exportFullReport(rawResults, `${filename}_full_report.csv`)
        break
      case 'montecarlo':
        if (monteCarloResults) {
          exportMonteCarloResults(monteCarloResults, `${filename}_monte_carlo.csv`)
        }
        break
      case 'optimization':
        if (optimizationResults) {
          exportOptimizationResults(optimizationResults, `${filename}_optimization.csv`)
        }
        break
      // PDF Exports
      case 'pdf_full':
        exportPDFReport(rawResults, {}, `${filename}_report.pdf`)
        break
      case 'pdf_trades':
        exportTradeLogPDF(rawResults.trades, `${filename}_trades.pdf`)
        break
      case 'pdf_metrics':
        exportMetricsSummaryPDF(rawResults.metrics, `${filename}_metrics.pdf`)
        break
      default:
        break
    }
    setShowExportMenu(false)
  }

  const handleSaveStrategy = definition => {
    setCurrentStrategyDefinition(definition)
    const loaded = loadCustomStrategies()
    setCustomStrategies(loaded)
  }

  const selectedStrategy = allStrategies.find(s => s.id === strategy)
  const isPositive = results?.totalReturn >= 0

  // Get robustness grade for walk-forward
  const getRobustnessGrade = score => {
    if (score >= 90) return { grade: 'A', color: 'var(--accent-green)' }
    if (score >= 75) return { grade: 'B', color: 'var(--accent-primary)' }
    if (score >= 60) return { grade: 'C', color: 'var(--accent-yellow)' }
    if (score >= 40) return { grade: 'D', color: 'var(--accent-orange)' }
    return { grade: 'F', color: 'var(--accent-red)' }
  }

  return (
    <div className="page-container backtest-page">
      {/* Header with results summary if available */}
      <div className="backtest-header">
        <div className="page-header">
          <h1 className="page-title">
            <FlaskConical size={28} />
            Backtest Laboratory
          </h1>
          <p className="page-subtitle">Test your trading strategies with historical data</p>
        </div>

        {results && (
          <div className="backtest-summary-bar">
            <div className="summary-item">
              <span className="summary-label">Strategy</span>
              <span className="summary-value">{selectedStrategy?.name}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Period</span>
              <span className="summary-value">
                {startDate} → {endDate}
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Symbols</span>
              <span className="summary-value">{results.symbols.join(', ')}</span>
            </div>
            <div className={`summary-item highlight ${isPositive ? 'positive' : 'negative'}`}>
              <span className="summary-label">Return</span>
              <span className="summary-value">
                {isPositive ? '+' : ''}
                {results.totalReturn}%
              </span>
            </div>

            {/* Export Button */}
            <div className="export-dropdown">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowExportMenu(!showExportMenu)}
              >
                <Download size={14} />
                Export
                <ChevronDown size={12} />
              </button>
              {showExportMenu && (
                <div className="export-menu">
                  <div className="export-menu-section">
                    <span className="export-menu-label">CSV Export</span>
                    <button onClick={() => handleExport('trades')}>Trade Log</button>
                    <button onClick={() => handleExport('equity')}>Equity Curve</button>
                    <button onClick={() => handleExport('metrics')}>Metrics Summary</button>
                    <button onClick={() => handleExport('full')}>Full Report</button>
                    {monteCarloResults && (
                      <button onClick={() => handleExport('montecarlo')}>
                        Monte Carlo Results
                      </button>
                    )}
                    {optimizationResults && (
                      <button onClick={() => handleExport('optimization')}>
                        Optimization Results
                      </button>
                    )}
                  </div>
                  <div className="export-menu-section">
                    <span className="export-menu-label">PDF Export</span>
                    <button onClick={() => handleExport('pdf_full')}>Full Report</button>
                    <button onClick={() => handleExport('pdf_trades')}>Trade Log</button>
                    <button onClick={() => handleExport('pdf_metrics')}>Metrics Summary</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="backtest-layout">
        {/* Left Panel - Configuration */}
        <div className="backtest-config">
          {/* Asset Class Toggle */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Asset Class</h3>
            </div>
            <div className="asset-toggle">
              <button
                className={`asset-btn ${assetClass === 'stocks' ? 'active' : ''}`}
                onClick={() => {
                  setAssetClass('stocks')
                  setSelectedSymbols(['AAPL', 'MSFT'])
                  setError(null)
                }}
              >
                <BarChart2 size={16} />
                Stocks
              </button>
              <button
                className={`asset-btn ${assetClass === 'crypto' ? 'active' : ''}`}
                onClick={() => {
                  setAssetClass('crypto')
                  setSelectedSymbols(['bitcoin', 'ethereum'])
                  setError(null)
                }}
              >
                <Activity size={16} />
                Crypto
              </button>
            </div>
          </Card>

          {/* Symbol Selection */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Symbols</h3>
              <span className="selection-count">{selectedSymbols.length} selected</span>
            </div>

            {/* Sector/Category Filter */}
            <div className="sector-filter">
              <label className="filter-label">
                {assetClass === 'stocks' ? 'Sector' : 'Category'}:
              </label>
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value)}
                className="sector-select"
              >
                <option value="all">
                  All {assetClass === 'stocks' ? 'Sectors' : 'Categories'}
                </option>
                {filterOptions.map(option => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="symbol-grid">
              {symbols.map(s => (
                <button
                  key={s.symbol}
                  className={`symbol-chip ${selectedSymbols.includes(s.symbol) ? 'selected' : ''}`}
                  onClick={() => toggleSymbol(s.symbol)}
                  title={assetClass === 'stocks' ? `${s.name} - ${s.industry}` : s.name}
                >
                  {selectedSymbols.includes(s.symbol) && <Check size={12} />}
                  <span className="symbol-chip-symbol">{s.displaySymbol || s.symbol}</span>
                </button>
              ))}
            </div>
            <div className="symbol-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedSymbols(symbols.map(s => s.symbol))}
              >
                Select All
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedSymbols([])}>
                Clear
              </button>
            </div>
          </Card>

          {/* Strategy Selection */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Strategy</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowStrategyBuilder(!showStrategyBuilder)}
              >
                <Plus size={14} />
                Build Custom
              </button>
            </div>
            <div className="strategy-select-wrapper">
              <select
                className="strategy-select"
                value={strategy}
                onChange={e => setStrategy(e.target.value)}
              >
                <optgroup label="Built-in Strategies">
                  {strategies.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
                {customStrategies.length > 0 && (
                  <optgroup label="Custom Strategies">
                    {customStrategies.map(cs => (
                      <option key={`custom_${cs.id}`} value={`custom_${cs.id}`}>
                        {cs.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {savedStrategies && savedStrategies.length > 0 && (
                  <optgroup label="Saved Strategies">
                    {savedStrategies.map(s => (
                      <option key={`saved_${s.id}`} value={`saved_${s.id}`}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronDown size={16} className="select-arrow" />
            </div>
            {selectedStrategy && (
              <div className="strategy-info">
                <p className="strategy-description">{selectedStrategy.description}</p>
                <span className={`risk-badge risk-${selectedStrategy.risk}`}>
                  {selectedStrategy.risk} risk
                </span>
              </div>
            )}
          </Card>

          {/* Strategy Builder Modal */}
          {showStrategyBuilder && (
            <Card className="config-section strategy-builder-section">
              <div className="config-section-header">
                <h3>Strategy Builder</h3>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowStrategyBuilder(false)}
                >
                  <X size={14} />
                </button>
              </div>
              <StrategyBuilder
                initialDefinition={currentStrategyDefinition}
                onSave={handleSaveStrategy}
                onClose={() => setShowStrategyBuilder(false)}
              />
            </Card>
          )}

          {/* Date Range */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Date Range</h3>
            </div>
            {/* Date Range Presets */}
            <div className="date-presets">
              {[
                { label: '1Y', months: 12 },
                { label: '3Y', months: 36 },
                { label: '5Y', months: 60 },
                { label: '10Y', months: 120 },
                { label: 'YTD', type: 'ytd' },
                { label: 'MAX', type: 'max' },
              ].map(preset => (
                <button
                  key={preset.label}
                  className="date-preset-btn"
                  onClick={() => {
                    const today = new Date()
                    let start
                    if (preset.type === 'ytd') {
                      start = new Date(today.getFullYear(), 0, 1)
                    } else if (preset.type === 'max') {
                      start = new Date('2010-01-01')
                    } else {
                      start = new Date(today)
                      start.setMonth(start.getMonth() - preset.months)
                    }
                    setStartDate(start.toISOString().split('T')[0])
                    setEndDate(today.toISOString().split('T')[0])
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="date-inputs">
              <div className="date-field">
                <label htmlFor="backtest-start-date">Start</label>
                <div className="date-input-wrapper">
                  <Calendar size={14} />
                  <input
                    id="backtest-start-date"
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="date-field">
                <label htmlFor="backtest-end-date">End</label>
                <div className="date-input-wrapper">
                  <Calendar size={14} />
                  <input
                    id="backtest-end-date"
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Capital & Costs */}
          <Card className="config-section">
            <div className="config-section-header">
              <h3>Capital & Costs</h3>
            </div>
            <div className="capital-inputs">
              <div className="capital-field">
                <label htmlFor="initial-capital">Initial Capital</label>
                <div className="capital-input-wrapper">
                  <DollarSign size={14} />
                  <input
                    id="initial-capital"
                    type="number"
                    value={capital}
                    onChange={e => setCapital(e.target.value)}
                    placeholder="10000"
                  />
                </div>
              </div>
              <div className="capital-field">
                <label htmlFor="commission">Commission</label>
                <div className="capital-input-wrapper">
                  <Percent size={14} />
                  <input
                    id="commission"
                    type="number"
                    value={commission}
                    onChange={e => setCommission(e.target.value)}
                    placeholder="0.001"
                    step="0.001"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Advanced Settings Accordion */}
          <Card className="config-section">
            <div
              className="config-section-header clickable"
              onClick={() => setShowAdvanced(!showAdvanced)}
              onKeyDown={e => e.key === 'Enter' && setShowAdvanced(!showAdvanced)}
              role="button"
              tabIndex={0}
            >
              <h3>
                <Settings size={16} />
                Advanced Settings
              </h3>
              {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>

            {showAdvanced && (
              <div className="advanced-settings">
                {/* Enhanced Transaction Costs */}
                <div className="advanced-subsection">
                  <h4>
                    <Crosshair size={14} /> Transaction Costs
                  </h4>
                  <div className="advanced-row">
                    <div className="advanced-field">
                      <label htmlFor="cost-model">Cost Model</label>
                      <select
                        id="cost-model"
                        value={transactionCostModel}
                        onChange={e => setTransactionCostModel(e.target.value)}
                      >
                        <option value="none">No Costs</option>
                        <option value="percentage">Percentage</option>
                        <option value="fixed">Fixed Amount</option>
                        <option value="volume_based">Volume Based</option>
                        <option value="bid_ask_spread">Bid-Ask Spread</option>
                        <option value="market_impact">Market Impact</option>
                        <option value="composite">Composite (Realistic)</option>
                      </select>
                    </div>
                    <div className="advanced-field">
                      <label htmlFor="slippage-percent">Slippage (%)</label>
                      <input
                        id="slippage-percent"
                        type="number"
                        value={slippagePercent}
                        onChange={e => setSlippagePercent(e.target.value)}
                        placeholder="0.1"
                        step="0.01"
                        disabled={transactionCostModel === 'none'}
                      />
                    </div>
                  </div>
                  {(transactionCostModel === 'bid_ask_spread' ||
                    transactionCostModel === 'composite') && (
                    <div className="advanced-row">
                      <div className="advanced-field">
                        <label htmlFor="bid-ask-spread">Bid-Ask Spread (bps)</label>
                        <input
                          id="bid-ask-spread"
                          type="number"
                          value={bidAskSpread}
                          onChange={e => setBidAskSpread(e.target.value)}
                          placeholder="10"
                          step="1"
                          min="1"
                        />
                      </div>
                    </div>
                  )}
                  {(transactionCostModel === 'market_impact' ||
                    transactionCostModel === 'composite') && (
                    <div className="advanced-row">
                      <div className="advanced-field">
                        <label htmlFor="impact-coefficient">Impact Coefficient</label>
                        <input
                          id="impact-coefficient"
                          type="number"
                          value={marketImpactCoeff}
                          onChange={e => setMarketImpactCoeff(e.target.value)}
                          placeholder="0.1"
                          step="0.01"
                        />
                      </div>
                      <div className="toggle-row">
                        <label className="toggle-label">
                          <input
                            type="checkbox"
                            checked={enablePartialFills}
                            onChange={e => setEnablePartialFills(e.target.checked)}
                          />
                          <span className="toggle-slider"></span>
                          Partial Fills
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Position Sizing */}
                <div className="advanced-subsection">
                  <h4>
                    <Shield size={14} /> Position Sizing
                  </h4>
                  <div className="advanced-row">
                    <div className="advanced-field">
                      <label htmlFor="position-sizing-method">Method</label>
                      <select
                        id="position-sizing-method"
                        value={positionSizingMethod}
                        onChange={e => setPositionSizingMethod(e.target.value)}
                      >
                        {Object.entries(positionSizingLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_PERCENT && (
                      <div className="advanced-field">
                        <label htmlFor="allocation-percent">Allocation (%)</label>
                        <input
                          id="allocation-percent"
                          type="number"
                          value={positionSizingPercent}
                          onChange={e => setPositionSizingPercent(e.target.value)}
                          placeholder="95"
                          step="5"
                        />
                      </div>
                    )}
                    {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_FRACTIONAL && (
                      <>
                        <div className="advanced-field">
                          <label htmlFor="risk-per-trade">Risk per Trade (%)</label>
                          <input
                            id="risk-per-trade"
                            type="number"
                            value={riskPerTrade}
                            onChange={e => setRiskPerTrade(e.target.value)}
                            placeholder="2"
                            step="0.5"
                          />
                        </div>
                        {!enableStopLoss && (
                          <div className="sizing-warning">
                            <AlertTriangle size={12} />
                            <span>Enable Stop Loss for accurate risk-based sizing</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Risk Management */}
                <div className="advanced-subsection">
                  <h4>
                    <Shield size={14} /> Risk Management
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableStopLoss}
                          onChange={e => setEnableStopLoss(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Stop Loss
                      </label>
                    </div>
                    {enableStopLoss && (
                      <>
                        <div className="advanced-field">
                          <label htmlFor="stop-loss-type">Type</label>
                          <select
                            id="stop-loss-type"
                            value={stopLossType}
                            onChange={e => setStopLossType(e.target.value)}
                          >
                            <option value="percent">Percentage</option>
                            <option value="atr">ATR Multiplier</option>
                          </select>
                        </div>
                        <div className="advanced-field">
                          <label htmlFor="stop-loss-percent">
                            {stopLossType === 'percent' ? 'Stop Loss (%)' : 'ATR Multiplier'}
                          </label>
                          <input
                            id="stop-loss-percent"
                            type="number"
                            value={stopLossPercent}
                            onChange={e => setStopLossPercent(e.target.value)}
                            placeholder={stopLossType === 'percent' ? '5' : '2'}
                            step={stopLossType === 'percent' ? '0.5' : '0.1'}
                            min="0.1"
                          />
                        </div>
                      </>
                    )}
                  </div>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableTakeProfit}
                          onChange={e => setEnableTakeProfit(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Take Profit
                      </label>
                    </div>
                    {enableTakeProfit && (
                      <div className="advanced-field">
                        <label htmlFor="take-profit-percent">Take Profit (%)</label>
                        <input
                          id="take-profit-percent"
                          type="number"
                          value={takeProfitPercent}
                          onChange={e => setTakeProfitPercent(e.target.value)}
                          placeholder="10"
                          step="1"
                          min="0.5"
                        />
                      </div>
                    )}
                  </div>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableTrailingStop}
                          onChange={e => setEnableTrailingStop(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Trailing Stop
                      </label>
                    </div>
                    {enableTrailingStop && (
                      <div className="advanced-field">
                        <label htmlFor="trailing-stop-percent">Trail Distance (%)</label>
                        <input
                          id="trailing-stop-percent"
                          type="number"
                          value={trailingStopPercent}
                          onChange={e => setTrailingStopPercent(e.target.value)}
                          placeholder="5"
                          step="0.5"
                          min="0.5"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Short Selling */}
                <div className="advanced-subsection">
                  <h4>
                    <TrendingDown size={14} /> Short Selling
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableShortSelling}
                          onChange={e => setEnableShortSelling(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Allow Short Positions
                      </label>
                    </div>
                    {enableShortSelling && (
                      <div className="info-hint">
                        <Info size={12} />
                        <span>
                          Strategies can now open short positions when bearish signals occur
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Order Types */}
                <div className="advanced-subsection">
                  <h4>
                    <Target size={14} /> Order Types
                  </h4>
                  <div className="advanced-row">
                    <div className="advanced-field">
                      <label htmlFor="order-type">Order Type</label>
                      <select
                        id="order-type"
                        value={orderType}
                        onChange={e => setOrderType(e.target.value)}
                      >
                        <option value="market">Market Order</option>
                        <option value="limit">Limit Order</option>
                        <option value="stop">Stop Order</option>
                        <option value="stop_limit">Stop-Limit Order</option>
                      </select>
                    </div>
                    {(orderType === 'limit' || orderType === 'stop_limit') && (
                      <div className="advanced-field">
                        <label htmlFor="limit-offset-percent">Limit Offset %</label>
                        <input
                          id="limit-offset-percent"
                          type="number"
                          value={limitOffsetPercent}
                          onChange={e => setLimitOffsetPercent(e.target.value)}
                          min="0"
                          max="5"
                          step="0.1"
                        />
                      </div>
                    )}
                    {(orderType === 'stop' || orderType === 'stop_limit') && (
                      <div className="advanced-field">
                        <label htmlFor="stop-trigger-percent">Stop Trigger %</label>
                        <input
                          id="stop-trigger-percent"
                          type="number"
                          value={stopTriggerPercent}
                          onChange={e => setStopTriggerPercent(e.target.value)}
                          min="0"
                          max="10"
                          step="0.1"
                        />
                      </div>
                    )}
                  </div>
                  {orderType !== 'market' && (
                    <div className="info-hint">
                      <Info size={12} />
                      <span>
                        {orderType === 'limit' &&
                          'Limit orders execute at specified price or better'}
                        {orderType === 'stop' && 'Stop orders trigger when price reaches threshold'}
                        {orderType === 'stop_limit' &&
                          'Stop-limit orders become limit orders once stop is triggered'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Maximum Open Positions */}
                <div className="advanced-subsection">
                  <h4>
                    <Layers size={14} /> Position Limits
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableMaxPositions}
                          onChange={e => setEnableMaxPositions(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Limit Open Positions
                      </label>
                    </div>
                    {enableMaxPositions && (
                      <div className="advanced-field">
                        <label htmlFor="max-positions">Max Positions</label>
                        <input
                          id="max-positions"
                          type="number"
                          value={maxOpenPositions}
                          onChange={e => setMaxOpenPositions(e.target.value)}
                          min="1"
                          max="50"
                        />
                      </div>
                    )}
                  </div>
                  {enableMaxPositions && (
                    <div className="info-hint">
                      <Info size={12} />
                      <span>New positions blocked when {maxOpenPositions} positions are open</span>
                    </div>
                  )}
                </div>

                {/* Portfolio Rebalancing */}
                <div className="advanced-subsection">
                  <h4>
                    <PieChart size={14} /> Portfolio Rebalancing
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableRebalancing}
                          onChange={e => setEnableRebalancing(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Enable Rebalancing
                      </label>
                    </div>
                    {enableRebalancing && (
                      <>
                        <div className="advanced-field">
                          <label htmlFor="rebalance-frequency">Frequency</label>
                          <select
                            id="rebalance-frequency"
                            value={rebalanceFrequency}
                            onChange={e => setRebalanceFrequency(e.target.value)}
                          >
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                          </select>
                        </div>
                        <div className="advanced-field">
                          <label htmlFor="rebalance-threshold">Threshold %</label>
                          <input
                            id="rebalance-threshold"
                            type="number"
                            value={rebalanceThreshold}
                            onChange={e => setRebalanceThreshold(e.target.value)}
                            min="1"
                            max="20"
                            step="1"
                          />
                        </div>
                      </>
                    )}
                  </div>
                  {enableRebalancing && (
                    <div className="info-hint">
                      <Info size={12} />
                      <span>
                        Rebalance when allocation deviates by {rebalanceThreshold}% from target
                      </span>
                    </div>
                  )}
                </div>

                {/* Benchmark Comparison */}
                <div className="advanced-subsection">
                  <h4>
                    <BarChart2 size={14} /> Benchmark Comparison
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableBenchmark}
                          onChange={e => setEnableBenchmark(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Compare to Benchmark
                      </label>
                    </div>
                    {enableBenchmark && (
                      <div className="advanced-field">
                        <label htmlFor="benchmark-select">Benchmark</label>
                        <select
                          id="benchmark-select"
                          value={benchmark}
                          onChange={e => setBenchmark(e.target.value)}
                        >
                          {Object.values(BENCHMARKS)
                            .filter(
                              b => b.assetType === (assetClass === 'stocks' ? 'stock' : assetClass)
                            )
                            .map(b => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                {/* Walk-Forward Validation */}
                <div className="advanced-subsection">
                  <h4>
                    <GitBranch size={14} /> Walk-Forward Validation
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableWalkForward}
                          onChange={e => setEnableWalkForward(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Enable Validation
                      </label>
                    </div>
                    {enableWalkForward && (
                      <div className="advanced-field">
                        <label htmlFor="in-sample-ratio">In-Sample Ratio</label>
                        <input
                          id="in-sample-ratio"
                          type="range"
                          min="0.5"
                          max="0.8"
                          step="0.05"
                          value={inSampleRatio}
                          onChange={e => setInSampleRatio(parseFloat(e.target.value))}
                        />
                        <span className="range-value">{Math.round(inSampleRatio * 100)}%</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Monte Carlo Simulation */}
                <div className="advanced-subsection">
                  <h4>
                    <Shuffle size={14} /> Monte Carlo Simulation
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableMonteCarlo}
                          onChange={e => setEnableMonteCarlo(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Enable Monte Carlo
                      </label>
                    </div>
                    {enableMonteCarlo && (
                      <div className="advanced-field">
                        <label htmlFor="monte-carlo-simulations">Simulations</label>
                        <input
                          id="monte-carlo-simulations"
                          type="number"
                          value={monteCarloSimulations}
                          onChange={e => setMonteCarloSimulations(e.target.value)}
                          placeholder="1000"
                          step="100"
                          min="100"
                          max="10000"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Parameter Optimization */}
                <div className="advanced-subsection">
                  <h4>
                    <Sliders size={14} /> Parameter Optimization
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableOptimization}
                          onChange={e => setEnableOptimization(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Enable Optimization
                      </label>
                    </div>
                    {enableOptimization && (
                      <div className="advanced-field">
                        <label htmlFor="optimization-objective">Objective</label>
                        <select
                          id="optimization-objective"
                          value={optimizationObjective}
                          onChange={e => setOptimizationObjective(e.target.value)}
                        >
                          <option value={OPTIMIZATION_OBJECTIVES.SHARPE_RATIO}>Sharpe Ratio</option>
                          <option value={OPTIMIZATION_OBJECTIVES.TOTAL_RETURN}>Total Return</option>
                          <option value={OPTIMIZATION_OBJECTIVES.CALMAR_RATIO}>Calmar Ratio</option>
                          <option value={OPTIMIZATION_OBJECTIVES.SORTINO_RATIO}>
                            Sortino Ratio
                          </option>
                          <option value={OPTIMIZATION_OBJECTIVES.PROFIT_FACTOR}>
                            Profit Factor
                          </option>
                        </select>
                      </div>
                    )}
                  </div>
                  {enableOptimization && STRATEGY_PARAMETERS[strategy] && (
                    <div className="param-ranges">
                      <p className="param-hint">Parameters will be optimized using grid search</p>
                      {Object.entries(STRATEGY_PARAMETERS[strategy]?.params || {}).map(
                        ([key, config]) => (
                          <div key={key} className="param-range-row">
                            <span className="param-name">{config.label}</span>
                            <span className="param-values">
                              {config.min} - {config.max} (step: {config.step})
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>

                {/* Strategy Comparison */}
                <div className="advanced-subsection">
                  <h4>
                    <Layers size={14} /> Strategy Comparison
                  </h4>
                  <div className="advanced-row">
                    <div className="toggle-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={enableComparison}
                          onChange={e => setEnableComparison(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                        Compare Strategies
                      </label>
                    </div>
                  </div>
                  {enableComparison && (
                    <div className="comparison-strategy-selection">
                      <p className="param-hint">Select 2-3 strategies to compare side-by-side</p>
                      <div className="strategy-checkboxes">
                        {strategies.map(s => (
                          <label key={s.id} className="strategy-checkbox">
                            <input
                              type="checkbox"
                              checked={comparisonStrategies.includes(s.id)}
                              onChange={e => {
                                if (e.target.checked) {
                                  if (comparisonStrategies.length < 3) {
                                    setComparisonStrategies([...comparisonStrategies, s.id])
                                  }
                                } else {
                                  setComparisonStrategies(
                                    comparisonStrategies.filter(id => id !== s.id)
                                  )
                                }
                              }}
                              disabled={
                                !comparisonStrategies.includes(s.id) &&
                                comparisonStrategies.length >= 3
                              }
                            />
                            <span>{s.name}</span>
                          </label>
                        ))}
                      </div>
                      {comparisonStrategies.length < 2 && (
                        <div className="sizing-warning">
                          <AlertTriangle size={12} />
                          <span>Select at least 2 strategies to compare</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* Action Buttons */}
          <div className="backtest-actions">
            <button
              className="btn btn-primary btn-lg btn-run"
              onClick={handleRunBacktest}
              disabled={isRunning || selectedSymbols.length === 0}
            >
              {isRunning ? (
                <>
                  <Loader2 size={18} className="spin" />
                  Running Backtest...
                </>
              ) : (
                <>
                  <Play size={18} />
                  Run Backtest
                </>
              )}
            </button>
            {results && (
              <button className="btn btn-secondary btn-lg" onClick={handleReset}>
                <RotateCcw size={16} />
                Reset
              </button>
            )}
          </div>

          {/* Progress Indicator */}
          {isRunning && progress.message && (
            <Card className="progress-card">
              <div className="progress-info">
                <Loader2 size={16} className="spin" />
                <span>{progress.message}</span>
              </div>
              <div className="progress-bar-container">
                <div className="progress-bar-fill" style={{ width: `${progress.progress}%` }} />
              </div>
              <span className="progress-percent">{Math.round(progress.progress)}%</span>
            </Card>
          )}

          {/* Error Display */}
          {error && (
            <Card className="error-card">
              <div className="error-content">
                <AlertTriangle size={20} />
                <div className="error-text">
                  <strong>Backtest Failed</strong>
                  <p>{error}</p>
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setError(null)}>
                <X size={14} />
              </button>
            </Card>
          )}
        </div>

        {/* Right Panel - Results */}
        <div className="backtest-results">
          {results ? (
            <>
              {/* Key Metrics Cards */}
              <div className="metrics-row">
                <div className={`metric-card primary ${isPositive ? 'positive' : 'negative'}`}>
                  <div className="metric-icon">
                    {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">
                      {isPositive ? '+' : ''}
                      {results.totalReturn}%
                    </span>
                    <span className="metric-label">Total Return</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon blue">
                    <Activity size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.sharpeRatio}</span>
                    <span className="metric-label">Sharpe Ratio</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon orange">
                    <AlertTriangle size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value negative">
                      {results.totalTrades === 0 ? 'N/A' : `${results.maxDrawdown}%`}
                    </span>
                    <span className="metric-label">Max Drawdown</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon green">
                    <Target size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.winRate}%</span>
                    <span className="metric-label">Win Rate</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon purple">
                    <Zap size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">
                      {results.profitFactor === Infinity
                        ? '∞'
                        : results.profitFactor === 0
                          ? 'N/A'
                          : results.profitFactor}
                    </span>
                    <span className="metric-label">Profit Factor</span>
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-icon">
                    <BarChart2 size={24} />
                  </div>
                  <div className="metric-content">
                    <span className="metric-value">{results.totalTrades}</span>
                    <span className="metric-label">Total Trades</span>
                  </div>
                </div>
              </div>

              {/* Results Tabs */}
              <Card className="results-detail-card">
                <div className="results-tabs">
                  <button
                    className={`results-tab ${resultsTab === 'performance' ? 'active' : ''}`}
                    onClick={() => setResultsTab('performance')}
                  >
                    <LineChart size={14} />
                    Performance
                  </button>
                  <button
                    className={`results-tab ${resultsTab === 'trades' ? 'active' : ''}`}
                    onClick={() => setResultsTab('trades')}
                  >
                    <List size={14} />
                    Trades
                  </button>
                  <button
                    className={`results-tab ${resultsTab === 'analysis' ? 'active' : ''}`}
                    onClick={() => setResultsTab('analysis')}
                  >
                    <PieChart size={14} />
                    Analysis
                  </button>
                  {validationResults && (
                    <button
                      className={`results-tab ${resultsTab === 'validation' ? 'active' : ''}`}
                      onClick={() => setResultsTab('validation')}
                    >
                      <GitBranch size={14} />
                      Validation
                    </button>
                  )}
                  {monteCarloResults && (
                    <button
                      className={`results-tab ${resultsTab === 'montecarlo' ? 'active' : ''}`}
                      onClick={() => setResultsTab('montecarlo')}
                    >
                      <Shuffle size={14} />
                      Monte Carlo
                    </button>
                  )}
                  {optimizationResults && (
                    <button
                      className={`results-tab ${resultsTab === 'optimization' ? 'active' : ''}`}
                      onClick={() => setResultsTab('optimization')}
                    >
                      <Sliders size={14} />
                      Optimization
                    </button>
                  )}
                  {regimeAnalysis && (
                    <button
                      className={`results-tab ${resultsTab === 'regime' ? 'active' : ''}`}
                      onClick={() => setResultsTab('regime')}
                    >
                      <Layers size={14} />
                      Regimes
                    </button>
                  )}
                  {dataQuality && (
                    <button
                      className={`results-tab ${resultsTab === 'quality' ? 'active' : ''}`}
                      onClick={() => setResultsTab('quality')}
                    >
                      <Database size={14} />
                      Data Quality
                    </button>
                  )}
                  {comparisonResults && comparisonResults.length >= 2 && (
                    <button
                      className={`results-tab ${resultsTab === 'comparison' ? 'active' : ''}`}
                      onClick={() => setResultsTab('comparison')}
                    >
                      <GitBranch size={14} />
                      Compare
                    </button>
                  )}
                </div>

                <div className="results-tab-content">
                  {resultsTab === 'performance' && (
                    <div className="performance-tab">
                      <ChartSyncProvider>
                        {/* Candlestick Price Chart */}
                        {showCandlestickChart && rawResults?.ohlcvData && (
                          <div className="chart-section candlestick-section">
                            <div className="chart-section-header">
                              <h4>Price Action</h4>
                              <div className="chart-controls-inline">
                                {selectedSymbols.length > 1 && (
                                  <select
                                    value={selectedPriceChartSymbol || selectedSymbols[0]}
                                    onChange={e => setSelectedPriceChartSymbol(e.target.value)}
                                    className="symbol-select"
                                  >
                                    {selectedSymbols.map(sym => (
                                      <option key={sym} value={sym}>
                                        {sym}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  className="chart-toggle-btn"
                                  onClick={() => setShowCandlestickChart(false)}
                                  title="Hide price chart"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                            <CandlestickChart
                              ohlcvData={
                                rawResults.ohlcvData[
                                  selectedPriceChartSymbol || selectedSymbols[0]
                                ] || []
                              }
                              trades={(rawResults?.trades || []).filter(
                                t => t.symbol === (selectedPriceChartSymbol || selectedSymbols[0])
                              )}
                              symbol={selectedPriceChartSymbol || selectedSymbols[0]}
                              height={350}
                              showVolume={true}
                              showTradeMarkers={true}
                            />
                          </div>
                        )}

                        {/* Toggle to show candlestick chart if hidden */}
                        {!showCandlestickChart && (
                          <button
                            className="show-chart-btn"
                            onClick={() => setShowCandlestickChart(true)}
                          >
                            <BarChart2 size={14} />
                            Show Price Chart
                          </button>
                        )}

                        {/* Interactive Equity Curve */}
                        <div className="chart-section">
                          <InteractiveEquityCurve
                            equityCurve={results.equityCurve}
                            equityWithDates={results.equityWithDates}
                            trades={rawResults?.trades || []}
                            benchmarkEquity={benchmarkResults?.benchmarkEquity || null}
                            initialCapital={parseFloat(capital) || 10000}
                            showDrawdown={true}
                            showTradeMarkers={true}
                            showBenchmark={enableBenchmark && !!benchmarkResults}
                            height={320}
                          />
                        </div>
                      </ChartSyncProvider>

                      {/* Drawdown Duration Chart */}
                      <div className="chart-section">
                        <h4>Drawdown Analysis</h4>
                        <DrawdownChart
                          equityWithDates={results.equityWithDates}
                          initialCapital={parseFloat(capital) || 10000}
                          height={200}
                        />
                      </div>

                      {/* Benchmark Comparison Card */}
                      {benchmarkResults?.comparison && (
                        <div className="chart-section benchmark-comparison">
                          <h4>vs {BENCHMARKS[benchmark]?.name}</h4>
                          <div className="comparison-metrics">
                            <div
                              className={`comparison-metric ${benchmarkResults.comparison.outperformedReturn ? 'positive' : 'negative'}`}
                            >
                              <span className="comparison-label">Excess Return</span>
                              <span className="comparison-value">
                                {benchmarkResults.comparison.excessReturn >= 0 ? '+' : ''}
                                {benchmarkResults.comparison.excessReturn.toFixed(2)}%
                              </span>
                            </div>
                            <div className="comparison-metric">
                              <span className="comparison-label">Alpha</span>
                              <span className="comparison-value">
                                {benchmarkResults.comparison.alpha}%
                              </span>
                            </div>
                            <div className="comparison-metric">
                              <span className="comparison-label">Beta</span>
                              <span className="comparison-value">
                                {benchmarkResults.comparison.beta}
                              </span>
                            </div>
                            <div className="comparison-metric">
                              <span className="comparison-label">Correlation</span>
                              <span className="comparison-value">
                                {benchmarkResults.comparison.correlation}
                              </span>
                            </div>
                            <div className="comparison-metric">
                              <span className="comparison-label">Info Ratio</span>
                              <span className="comparison-value">
                                {benchmarkResults.comparison.informationRatio}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Monthly Returns */}
                      <div className="chart-section">
                        <h4>Monthly Returns</h4>
                        <div className="monthly-returns">
                          {results.monthlyReturns.map((ret, i) => (
                            <div key={i} className="monthly-bar-container">
                              <div
                                className={`monthly-bar ${ret >= 0 ? 'positive' : 'negative'}`}
                                style={{ height: `${Math.abs(ret) * 8}px` }}
                              />
                              <span className="monthly-label">
                                {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {resultsTab === 'trades' && (
                    <div className="trades-tab">
                      {results.trades.length === 0 ? (
                        <div className="no-trades-message">
                          <Info size={24} />
                          <h4>No Trades Generated</h4>
                          <p>
                            The strategy did not generate any trade signals during this period. This
                            can happen when market conditions don&apos;t trigger the strategy&apos;s
                            buy/sell rules.
                          </p>
                          <ul>
                            <li>
                              RSI Momentum: Only trades when RSI drops below 30 or rises above 70
                            </li>
                            <li>MA Crossover: Only trades when 50-day MA crosses the 200-day MA</li>
                            <li>
                              Try a longer date range or different symbols to see more signals
                            </li>
                          </ul>
                        </div>
                      ) : (
                        <div className="trades-table">
                          <div className="trades-header">
                            <span>Symbol</span>
                            <span>Type</span>
                            <span>Date</span>
                            <span>Price</span>
                            <span>Shares</span>
                            <span>P&L</span>
                            <span>Exit Reason</span>
                            {parseFloat(slippagePercent) > 0 && <span>Slippage</span>}
                          </div>
                          {results.trades.map(trade => (
                            <div key={trade.id} className="trades-row">
                              <span className="trade-symbol">{trade.symbol}</span>
                              <span className={`trade-type ${trade.type.toLowerCase()}`}>
                                {trade.type}
                              </span>
                              <span className="trade-date">{trade.date}</span>
                              <span className="trade-price">{formatCurrency(trade.price)}</span>
                              <span className="trade-shares">{trade.shares}</span>
                              <span
                                className={`trade-pnl ${trade.pnl >= 0 ? 'positive' : 'negative'}`}
                              >
                                {trade.pnl >= 0 ? '+' : ''}
                                {formatCurrency(trade.pnl)}
                                <small>
                                  ({trade.pnlPercent >= 0 ? '+' : ''}
                                  {Number(trade.pnlPercent).toFixed(2)}%)
                                </small>
                              </span>
                              <span className={`trade-exit-reason ${trade.exitReason || ''}`}>
                                {trade.exitReason
                                  ? trade.exitReason.replace('_', ' ').toUpperCase()
                                  : '-'}
                              </span>
                              {parseFloat(slippagePercent) > 0 && (
                                <span className="trade-slippage negative">
                                  -{formatCurrency(Math.abs(trade.slippage || 0))}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {resultsTab === 'analysis' && (
                    <div className="analysis-tab">
                      <div className="analysis-grid">
                        <div className="analysis-section">
                          <h4>Win/Loss Breakdown</h4>
                          <div className="win-loss-visual">
                            <div className="win-bar" style={{ width: `${results.winRate}%` }}>
                              <span>{results.winningTrades} wins</span>
                            </div>
                            <div
                              className="loss-bar"
                              style={{ width: `${100 - results.winRate}%` }}
                            >
                              <span>{results.losingTrades} losses</span>
                            </div>
                          </div>
                        </div>

                        <div className="analysis-section">
                          <h4>Trade Statistics</h4>
                          <div className="stats-list">
                            <div className="stat-row">
                              <span>Average Win</span>
                              <span className="positive">+{formatCurrency(results.avgWin)}</span>
                            </div>
                            <div className="stat-row">
                              <span>Average Loss</span>
                              <span className="negative">{formatCurrency(results.avgLoss)}</span>
                            </div>
                            <div className="stat-row">
                              <span>Largest Win</span>
                              <span className="positive">
                                +{formatCurrency(results.largestWin)}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>Largest Loss</span>
                              <span className="negative">
                                {formatCurrency(results.largestLoss)}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>Avg Holding Period</span>
                              <span>{results.avgHoldingDays} days</span>
                            </div>
                            {results.consecutiveLosses && (
                              <div className="stat-row">
                                <span>Max Consecutive Losses</span>
                                <span className="negative">
                                  {results.consecutiveLosses.maxConsecutiveLosses}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="analysis-section">
                          <h4>Portfolio Summary</h4>
                          <div className="stats-list">
                            <div className="stat-row">
                              <span>Initial Capital</span>
                              <span>{formatCurrency(results.initialCapital)}</span>
                            </div>
                            <div className="stat-row">
                              <span>Final Value</span>
                              <span className="highlight">
                                {formatCurrency(results.finalValue)}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>Total Profit</span>
                              <span className={results.totalProfit >= 0 ? 'positive' : 'negative'}>
                                {results.totalProfit >= 0 ? '+' : ''}
                                {formatCurrency(results.totalProfit)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Advanced Risk Metrics */}
                        <div className="analysis-section">
                          <h4>Risk Metrics</h4>
                          <div className="stats-list">
                            <div className="stat-row">
                              <span>Sortino Ratio</span>
                              <span>{results.sortinoRatio || 'N/A'}</span>
                            </div>
                            <div className="stat-row">
                              <span>Calmar Ratio</span>
                              <span>{results.calmarRatio || 'N/A'}</span>
                            </div>
                            <div className="stat-row">
                              <span>Value at Risk (95%)</span>
                              <span className="negative">
                                {results.valueAtRisk ? `${results.valueAtRisk.toFixed(2)}%` : 'N/A'}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>CVaR / Expected Shortfall</span>
                              <span className="negative">
                                {results.conditionalVaR
                                  ? `${results.conditionalVaR.toFixed(2)}%`
                                  : 'N/A'}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>Ulcer Index</span>
                              <span>
                                {results.ulcerIndex ? results.ulcerIndex.toFixed(2) : 'N/A'}
                              </span>
                            </div>
                            <div className="stat-row">
                              <span>Recovery Factor</span>
                              <span>{results.recoveryFactor || 'N/A'}</span>
                            </div>
                            {results.drawdownDuration && (
                              <div className="stat-row">
                                <span>Max Drawdown Duration</span>
                                <span>{results.drawdownDuration.maxDurationDays} days</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Extended Institutional Metrics */}
                        {extendedMetrics && (
                          <div className="analysis-section extended-metrics">
                            <h4>
                              <Award size={14} /> Extended Metrics
                            </h4>
                            <div className="stats-list">
                              <div className="stat-row">
                                <span>Omega Ratio</span>
                                <span
                                  className={
                                    extendedMetrics.omegaRatio > 1 ? 'positive' : 'negative'
                                  }
                                >
                                  {extendedMetrics.omegaRatio?.toFixed(2) || 'N/A'}
                                </span>
                              </div>
                              <div className="stat-row">
                                <span>Tail Ratio</span>
                                <span
                                  className={
                                    extendedMetrics.tailRatio > 1 ? 'positive' : 'negative'
                                  }
                                >
                                  {extendedMetrics.tailRatio?.toFixed(2) || 'N/A'}
                                </span>
                              </div>
                              <div className="stat-row">
                                <span>Gain to Pain Ratio</span>
                                <span>{extendedMetrics.gainToPainRatio?.toFixed(2) || 'N/A'}</span>
                              </div>
                              <div className="stat-row">
                                <span>Skewness</span>
                                <span
                                  className={extendedMetrics.skewness > 0 ? 'positive' : 'negative'}
                                >
                                  {extendedMetrics.skewness?.toFixed(2) || 'N/A'}
                                </span>
                              </div>
                              <div className="stat-row">
                                <span>Kurtosis</span>
                                <span>{extendedMetrics.kurtosis?.toFixed(2) || 'N/A'}</span>
                              </div>
                              {extendedMetrics.streakAnalysis && (
                                <>
                                  <div className="stat-row">
                                    <span>Max Win Streak</span>
                                    <span className="positive">
                                      {extendedMetrics.streakAnalysis.maxWinStreak}
                                    </span>
                                  </div>
                                  <div className="stat-row">
                                    <span>Max Loss Streak</span>
                                    <span className="negative">
                                      {extendedMetrics.streakAnalysis.maxLossStreak}
                                    </span>
                                  </div>
                                </>
                              )}
                              {extendedMetrics.timeInMarket !== undefined && (
                                <div className="stat-row">
                                  <span>Time in Market</span>
                                  <span>{(extendedMetrics.timeInMarket * 100).toFixed(1)}%</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Portfolio Correlation Heatmap - show for multi-asset backtests */}
                      {portfolioAnalysis?.correlationMatrix && selectedSymbols.length > 1 && (
                        <div className="correlation-section">
                          <CorrelationHeatmap
                            correlationMatrix={portfolioAnalysis.correlationMatrix}
                            symbols={selectedSymbols}
                            title="Asset Correlation Matrix"
                          />
                        </div>
                      )}

                      {/* Rolling Performance Metrics */}
                      {rollingMetrics && Object.keys(rollingMetrics).length > 0 && (
                        <div className="rolling-metrics-section">
                          <h4>
                            <Activity size={14} /> Rolling Performance
                          </h4>
                          <p className="section-description">
                            Track how key metrics vary over time with 3-month, 6-month, and 1-year
                            rolling windows.
                          </p>
                          <RollingMetricsChart
                            rollingData={rollingMetrics}
                            selectedMetric={selectedRollingMetric}
                            onMetricChange={setSelectedRollingMetric}
                            height={280}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Walk-Forward Validation Tab */}
                  {resultsTab === 'validation' && validationResults && (
                    <div className="validation-tab">
                      {/* Visual Timeline */}
                      <div className="validation-timeline-section">
                        <WalkForwardTimeline
                          validationResults={
                            validationResults.robustness
                              ? validationResults
                              : {
                                  inSample: validationResults.inSample,
                                  outOfSample: validationResults.outOfSample,
                                  robustness: {
                                    score: validationResults.robustnessScore || 0,
                                    grade: getRobustnessGrade(
                                      validationResults.robustnessScore || 0
                                    ).grade,
                                    returnDegradation:
                                      validationResults.inSample?.metrics?.totalReturn &&
                                      validationResults.outOfSample?.metrics?.totalReturn
                                        ? ((validationResults.inSample.metrics.totalReturn -
                                            validationResults.outOfSample.metrics.totalReturn) /
                                            Math.abs(
                                              validationResults.inSample.metrics.totalReturn || 1
                                            )) *
                                          100
                                        : 0,
                                    sharpeDegradation:
                                      validationResults.inSample?.metrics?.sharpeRatio &&
                                      validationResults.outOfSample?.metrics?.sharpeRatio
                                        ? ((validationResults.inSample.metrics.sharpeRatio -
                                            validationResults.outOfSample.metrics.sharpeRatio) /
                                            Math.abs(
                                              validationResults.inSample.metrics.sharpeRatio || 1
                                            )) *
                                          100
                                        : 0,
                                    winRateDegradation:
                                      validationResults.inSample?.metrics?.winRate &&
                                      validationResults.outOfSample?.metrics?.winRate
                                        ? ((validationResults.inSample.metrics.winRate -
                                            validationResults.outOfSample.metrics.winRate) /
                                            Math.abs(
                                              validationResults.inSample.metrics.winRate || 1
                                            )) *
                                          100
                                        : 0,
                                    drawdownIncrease:
                                      validationResults.inSample?.metrics?.maxDrawdown &&
                                      validationResults.outOfSample?.metrics?.maxDrawdown
                                        ? Math.abs(
                                            validationResults.outOfSample.metrics.maxDrawdown
                                          ) -
                                          Math.abs(validationResults.inSample.metrics.maxDrawdown)
                                        : 0,
                                    comparison: {
                                      inSampleReturn:
                                        validationResults.inSample?.metrics?.totalReturn,
                                      outOfSampleReturn:
                                        validationResults.outOfSample?.metrics?.totalReturn,
                                      inSampleSharpe:
                                        validationResults.inSample?.metrics?.sharpeRatio,
                                      outOfSampleSharpe:
                                        validationResults.outOfSample?.metrics?.sharpeRatio,
                                      inSampleWinRate: validationResults.inSample?.metrics?.winRate,
                                      outOfSampleWinRate:
                                        validationResults.outOfSample?.metrics?.winRate,
                                      inSampleDrawdown:
                                        validationResults.inSample?.metrics?.maxDrawdown,
                                      outOfSampleDrawdown:
                                        validationResults.outOfSample?.metrics?.maxDrawdown,
                                    },
                                  },
                                }
                          }
                          height={140}
                        />
                      </div>

                      <div className="validation-header">
                        <div className="robustness-score">
                          <div
                            className="score-circle"
                            style={{
                              borderColor: getRobustnessGrade(
                                validationResults.robustnessScore || 0
                              ).color,
                            }}
                          >
                            <span className="score-grade">
                              {getRobustnessGrade(validationResults.robustnessScore || 0).grade}
                            </span>
                            <span className="score-value">
                              {Math.round(validationResults.robustnessScore || 0)}
                            </span>
                          </div>
                          <div className="score-label">Robustness Score</div>
                        </div>

                        {validationResults.warnings?.length > 0 && (
                          <div className="validation-warnings">
                            {validationResults.warnings.map((warning, i) => (
                              <div key={i} className={`warning-card ${warning.level || ''}`}>
                                <AlertTriangle size={16} />
                                <span>
                                  {typeof warning === 'string' ? warning : warning.message}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="validation-comparison">
                        <h4>In-Sample vs Out-of-Sample</h4>
                        <div className="comparison-table">
                          <div className="comparison-header">
                            <span>Metric</span>
                            <span>In-Sample ({Math.round(inSampleRatio * 100)}%)</span>
                            <span>Out-of-Sample ({Math.round((1 - inSampleRatio) * 100)}%)</span>
                            <span>Degradation</span>
                          </div>
                          {validationResults.inSample && validationResults.outOfSample && (
                            <>
                              <div className="comparison-row">
                                <span>Total Return</span>
                                <span>
                                  {validationResults.inSample.metrics?.totalReturn?.toFixed(2)}%
                                </span>
                                <span>
                                  {validationResults.outOfSample.metrics?.totalReturn?.toFixed(2)}%
                                </span>
                                <span
                                  className={
                                    validationResults.outOfSample.metrics?.totalReturn <
                                    validationResults.inSample.metrics?.totalReturn
                                      ? 'negative'
                                      : 'positive'
                                  }
                                >
                                  {(
                                    ((validationResults.outOfSample.metrics?.totalReturn -
                                      validationResults.inSample.metrics?.totalReturn) /
                                      Math.abs(
                                        validationResults.inSample.metrics?.totalReturn || 1
                                      )) *
                                    100
                                  ).toFixed(0)}
                                  %
                                </span>
                              </div>
                              <div className="comparison-row">
                                <span>Sharpe Ratio</span>
                                <span>{validationResults.inSample.metrics?.sharpeRatio}</span>
                                <span>{validationResults.outOfSample.metrics?.sharpeRatio}</span>
                                <span
                                  className={
                                    validationResults.outOfSample.metrics?.sharpeRatio <
                                    validationResults.inSample.metrics?.sharpeRatio
                                      ? 'negative'
                                      : 'positive'
                                  }
                                >
                                  {(
                                    ((validationResults.outOfSample.metrics?.sharpeRatio -
                                      validationResults.inSample.metrics?.sharpeRatio) /
                                      Math.abs(
                                        validationResults.inSample.metrics?.sharpeRatio || 1
                                      )) *
                                    100
                                  ).toFixed(0)}
                                  %
                                </span>
                              </div>
                              <div className="comparison-row">
                                <span>Win Rate</span>
                                <span>{validationResults.inSample.metrics?.winRate}%</span>
                                <span>{validationResults.outOfSample.metrics?.winRate}%</span>
                                <span
                                  className={
                                    validationResults.outOfSample.metrics?.winRate <
                                    validationResults.inSample.metrics?.winRate
                                      ? 'negative'
                                      : 'positive'
                                  }
                                >
                                  {(
                                    validationResults.outOfSample.metrics?.winRate -
                                    validationResults.inSample.metrics?.winRate
                                  ).toFixed(1)}
                                  pp
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Monte Carlo Tab */}
                  {resultsTab === 'montecarlo' && monteCarloResults && (
                    <div className="montecarlo-tab">
                      {monteCarloResults.error ? (
                        <div className="no-trades-message">
                          <AlertTriangle size={24} />
                          <h4>Monte Carlo Error</h4>
                          <p>{monteCarloResults.error}</p>
                        </div>
                      ) : (
                        <>
                          {/* Monte Carlo Fan Chart */}
                          <div className="mc-section">
                            <MonteCarloFanChart
                              monteCarloResults={monteCarloResults}
                              originalEquityCurve={results?.equityCurve}
                              initialCapital={parseFloat(capital) || 10000}
                              height={280}
                            />
                          </div>

                          <div className="mc-summary">
                            <div className="mc-stat">
                              <span className="mc-stat-label">Original Percentile</span>
                              <span className="mc-stat-value">
                                {monteCarloResults.percentileOfOriginal?.toFixed(0)}th
                              </span>
                            </div>
                            <div className="mc-stat">
                              <span className="mc-stat-label">Simulations</span>
                              <span className="mc-stat-value">
                                {monteCarloResults.simulations?.length || 0}
                              </span>
                            </div>
                            <div className="mc-stat">
                              <span className="mc-stat-label">Elapsed Time</span>
                              <span className="mc-stat-value">
                                {(monteCarloResults.elapsedMs / 1000).toFixed(1)}s
                              </span>
                            </div>
                          </div>

                          <div className="mc-section">
                            <h4>Confidence Intervals (Final Value)</h4>
                            <div className="confidence-intervals">
                              {monteCarloResults.confidenceIntervals &&
                                Object.entries(monteCarloResults.confidenceIntervals).map(
                                  ([level, data]) => (
                                    <div key={level} className="ci-row">
                                      <span className="ci-level">{level}% CI</span>
                                      <span className="ci-range">
                                        {formatCurrency(data.lower)} - {formatCurrency(data.upper)}
                                      </span>
                                    </div>
                                  )
                                )}
                            </div>
                          </div>

                          <div className="mc-section">
                            <h4>Distribution Statistics</h4>
                            <div className="stats-list">
                              {monteCarloResults.statistics?.totalReturn && (
                                <>
                                  <div className="stat-row">
                                    <span>Median Return</span>
                                    <span>
                                      {monteCarloResults.statistics.totalReturn.median?.toFixed(2)}%
                                    </span>
                                  </div>
                                  <div className="stat-row">
                                    <span>5th Percentile (Worst)</span>
                                    <span className="negative">
                                      {monteCarloResults.statistics.totalReturn.percentile5?.toFixed(
                                        2
                                      )}
                                      %
                                    </span>
                                  </div>
                                  <div className="stat-row">
                                    <span>95th Percentile (Best)</span>
                                    <span className="positive">
                                      {monteCarloResults.statistics.totalReturn.percentile95?.toFixed(
                                        2
                                      )}
                                      %
                                    </span>
                                  </div>
                                  <div className="stat-row">
                                    <span>Standard Deviation</span>
                                    <span>
                                      {monteCarloResults.statistics.totalReturn.std?.toFixed(2)}%
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Simple histogram visualization */}
                          <div className="mc-section">
                            <h4>Return Distribution</h4>
                            <div className="mc-histogram">
                              {monteCarloResults.simulations &&
                                (() => {
                                  const histogram = generateHistogram(
                                    monteCarloResults.simulations.map(s => s.totalReturn),
                                    20
                                  )
                                  const maxCount = Math.max(...histogram.map(h => h.count))
                                  return histogram.map((bin, i) => (
                                    <div key={i} className="histogram-bar-container">
                                      <div
                                        className={`histogram-bar ${bin.binMid >= 0 ? 'positive' : 'negative'}`}
                                        style={{ height: `${(bin.count / maxCount) * 100}%` }}
                                        title={`${bin.binStart.toFixed(1)}% to ${bin.binEnd.toFixed(1)}%: ${bin.count} simulations`}
                                      />
                                    </div>
                                  ))
                                })()}
                            </div>
                            <div className="histogram-labels">
                              <span>
                                {monteCarloResults.statistics?.totalReturn?.min?.toFixed(0)}%
                              </span>
                              <span>Return Distribution</span>
                              <span>
                                {monteCarloResults.statistics?.totalReturn?.max?.toFixed(0)}%
                              </span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Optimization Tab */}
                  {resultsTab === 'optimization' && optimizationResults && (
                    <div className="optimization-tab">
                      <div className="opt-summary">
                        <div className="opt-stat">
                          <span className="opt-stat-label">Combinations Tested</span>
                          <span className="opt-stat-value">
                            {optimizationResults.totalCombinations}
                          </span>
                        </div>
                        <div className="opt-stat">
                          <span className="opt-stat-label">Best {optimizationObjective}</span>
                          <span className="opt-stat-value positive">
                            {optimizationResults.best?.objectiveValue?.toFixed(2)}
                          </span>
                        </div>
                        <div className="opt-stat">
                          <span className="opt-stat-label">Time Elapsed</span>
                          <span className="opt-stat-value">
                            {(optimizationResults.elapsedMs / 1000).toFixed(1)}s
                          </span>
                        </div>
                      </div>

                      {optimizationResults.best && (
                        <div className="opt-section">
                          <h4>Best Parameters</h4>
                          <div className="best-params">
                            {Object.entries(optimizationResults.best.params || {}).map(
                              ([key, value]) => (
                                <div key={key} className="param-chip">
                                  <span className="param-key">{key}</span>
                                  <span className="param-value">{value}</span>
                                </div>
                              )
                            )}
                          </div>
                          {optimizationResults.best.metrics && (
                            <div className="best-metrics">
                              <span>
                                Return: {optimizationResults.best.metrics.totalReturn?.toFixed(2)}%
                              </span>
                              <span>Sharpe: {optimizationResults.best.metrics.sharpeRatio}</span>
                              <span>
                                Drawdown: {optimizationResults.best.metrics.maxDrawdown?.toFixed(2)}
                                %
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="opt-section">
                        <h4>Top 10 Results</h4>
                        <div className="opt-results-table">
                          <div className="opt-header">
                            <span>Rank</span>
                            <span>Parameters</span>
                            <span>{optimizationObjective}</span>
                            <span>Return</span>
                            <span>Sharpe</span>
                          </div>
                          {optimizationResults.results?.slice(0, 10).map((result, i) => (
                            <div key={i} className={`opt-row ${i === 0 ? 'best' : ''}`}>
                              <span className="opt-rank">#{i + 1}</span>
                              <span className="opt-params">
                                {Object.entries(result.params || {})
                                  .map(([k, v]) => `${k}=${v}`)
                                  .join(', ')}
                              </span>
                              <span className="opt-objective">
                                {result.objectiveValue?.toFixed(2)}
                              </span>
                              <span
                                className={
                                  result.metrics?.totalReturn >= 0 ? 'positive' : 'negative'
                                }
                              >
                                {result.metrics?.totalReturn?.toFixed(2)}%
                              </span>
                              <span>{result.metrics?.sharpeRatio}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {optimizationResults.paretoFrontier?.length > 0 && (
                        <div className="opt-section">
                          <h4>
                            Pareto Frontier ({optimizationResults.paretoFrontier.length} solutions)
                          </h4>
                          <p className="pareto-description">
                            Non-dominated solutions that offer optimal trade-offs between return and
                            risk.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Regime Analysis Tab */}
                  {resultsTab === 'regime' && regimeAnalysis && (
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
                                style={{
                                  width: `${regimeAnalysis.statistics.sidewaysPercentage}%`,
                                }}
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

                      {regimeAnalysis.performance &&
                        Object.keys(regimeAnalysis.performance).length > 0 && (
                          <div className="regime-section">
                            <h4>Performance by Regime</h4>
                            <div className="regime-performance-grid">
                              {Object.entries(regimeAnalysis.performance).map(
                                ([regime, metrics]) => (
                                  <div key={regime} className="regime-performance-card">
                                    <h5 style={{ color: REGIME_COLORS[regime] }}>
                                      {formatRegimeName(regime)}
                                    </h5>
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
                                        <span
                                          className={`value ${metrics.avgReturn >= 0 ? 'positive' : 'negative'}`}
                                        >
                                          {metrics.avgReturn >= 0 ? '+' : ''}
                                          {metrics.avgReturn}%
                                        </span>
                                      </div>
                                      <div className="regime-metric">
                                        <span className="label">Profit Factor</span>
                                        <span className="value">
                                          {metrics.profitFactor === Infinity
                                            ? '∞'
                                            : metrics.profitFactor}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Data Quality Tab */}
                  {resultsTab === 'quality' && dataQuality && (
                    <div className="quality-tab">
                      <div className="quality-header">
                        <div
                          className="quality-score-circle"
                          style={{ borderColor: dataQuality.grade?.color }}
                        >
                          <span className="quality-grade">{dataQuality.grade?.grade}</span>
                          <span className="quality-score">{dataQuality.score}</span>
                        </div>
                        <div className="quality-label">
                          <h4>Data Quality Score</h4>
                          <span style={{ color: dataQuality.grade?.color }}>
                            {dataQuality.grade?.label}
                          </span>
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
                          <span className="value">
                            {(dataQuality.dateRangeCoverage * 100).toFixed(0)}%
                          </span>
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

                      {dataQuality.warnings && dataQuality.warnings.length > 0 && (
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

                      {dataQuality.gapsDetected && dataQuality.gapsDetected.length > 0 && (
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
                        <div
                          className={`adjustment-item ${dataQuality.adjustedForSplits ? 'ok' : 'warning'}`}
                        >
                          {dataQuality.adjustedForSplits ? (
                            <Check size={14} />
                          ) : (
                            <AlertTriangle size={14} />
                          )}
                          <span>Split Adjusted</span>
                        </div>
                        <div
                          className={`adjustment-item ${dataQuality.adjustedForDividends ? 'ok' : 'warning'}`}
                        >
                          {dataQuality.adjustedForDividends ? (
                            <Check size={14} />
                          ) : (
                            <AlertTriangle size={14} />
                          )}
                          <span>Dividend Adjusted</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Strategy Comparison Tab */}
                  {resultsTab === 'comparison' &&
                    comparisonResults &&
                    comparisonResults.length >= 2 && (
                      <div className="comparison-tab">
                        {/* Comparison Metrics Table */}
                        <div className="comparison-table-section">
                          <h4>Strategy Performance Comparison</h4>
                          <div className="comparison-table-wrapper">
                            <table className="comparison-table">
                              <thead>
                                <tr>
                                  <th>Metric</th>
                                  {comparisonResults.map(res => (
                                    <th key={res.strategyId}>{res.strategyName}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  <td>Total Return</td>
                                  {comparisonResults.map(res => (
                                    <td
                                      key={res.strategyId}
                                      className={
                                        res.metrics.totalReturn >= 0 ? 'positive' : 'negative'
                                      }
                                    >
                                      {res.metrics.totalReturn >= 0 ? '+' : ''}
                                      {res.metrics.totalReturn.toFixed(2)}%
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Sharpe Ratio</td>
                                  {comparisonResults.map(res => (
                                    <td
                                      key={res.strategyId}
                                      className={
                                        res.metrics.sharpeRatio >= 1
                                          ? 'positive'
                                          : res.metrics.sharpeRatio >= 0
                                            ? ''
                                            : 'negative'
                                      }
                                    >
                                      {res.metrics.sharpeRatio.toFixed(2)}
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Max Drawdown</td>
                                  {comparisonResults.map(res => (
                                    <td key={res.strategyId} className="negative">
                                      -{res.metrics.maxDrawdown.toFixed(2)}%
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Win Rate</td>
                                  {comparisonResults.map(res => (
                                    <td
                                      key={res.strategyId}
                                      className={
                                        res.metrics.winRate >= 50 ? 'positive' : 'negative'
                                      }
                                    >
                                      {res.metrics.winRate.toFixed(1)}%
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Profit Factor</td>
                                  {comparisonResults.map(res => (
                                    <td
                                      key={res.strategyId}
                                      className={
                                        res.metrics.profitFactor >= 1.5
                                          ? 'positive'
                                          : res.metrics.profitFactor >= 1
                                            ? ''
                                            : 'negative'
                                      }
                                    >
                                      {res.metrics.profitFactor.toFixed(2)}
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Total Trades</td>
                                  {comparisonResults.map(res => (
                                    <td key={res.strategyId}>{res.metrics.totalTrades}</td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Calmar Ratio</td>
                                  {comparisonResults.map(res => (
                                    <td
                                      key={res.strategyId}
                                      className={res.metrics.calmarRatio >= 1 ? 'positive' : ''}
                                    >
                                      {res.metrics.calmarRatio?.toFixed(2) || 'N/A'}
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td>Final Value</td>
                                  {comparisonResults.map(res => (
                                    <td key={res.strategyId}>
                                      $
                                      {res.metrics.finalValue.toLocaleString(undefined, {
                                        maximumFractionDigits: 0,
                                      })}
                                    </td>
                                  ))}
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Overlaid Equity Curves */}
                        <div className="chart-section">
                          <h4>Equity Curves Comparison</h4>
                          <div className="comparison-chart">
                            <svg viewBox="0 0 600 300" className="comparison-equity-svg">
                              {/* Grid lines */}
                              <g className="grid-lines">
                                {[0, 1, 2, 3, 4].map(i => (
                                  <line
                                    key={i}
                                    x1="50"
                                    y1={50 + i * 50}
                                    x2="580"
                                    y2={50 + i * 50}
                                    stroke="var(--border-subtle)"
                                    strokeDasharray="2,4"
                                  />
                                ))}
                              </g>

                              {/* Equity curves for each strategy */}
                              {comparisonResults.map((res, idx) => {
                                if (!res.equityWithDates || res.equityWithDates.length < 2)
                                  return null
                                const colors = [
                                  'var(--accent-primary)',
                                  'var(--accent-success)',
                                  'var(--accent-purple)',
                                ]
                                const values = res.equityWithDates.map(e => e.value)
                                const minVal = Math.min(
                                  ...comparisonResults.flatMap(
                                    r => r.equityWithDates?.map(e => e.value) || []
                                  )
                                )
                                const maxVal = Math.max(
                                  ...comparisonResults.flatMap(
                                    r => r.equityWithDates?.map(e => e.value) || []
                                  )
                                )
                                const range = maxVal - minVal || 1

                                const points = values
                                  .map((val, i) => {
                                    const x = 50 + (i / (values.length - 1)) * 530
                                    const y = 250 - ((val - minVal) / range) * 200
                                    return `${x},${y}`
                                  })
                                  .join(' ')

                                return (
                                  <polyline
                                    key={res.strategyId}
                                    points={points}
                                    fill="none"
                                    stroke={colors[idx]}
                                    strokeWidth="2"
                                    opacity="0.8"
                                  />
                                )
                              })}

                              {/* Legend */}
                              {comparisonResults.map((res, idx) => {
                                const colors = [
                                  'var(--accent-primary)',
                                  'var(--accent-success)',
                                  'var(--accent-purple)',
                                ]
                                return (
                                  <g key={res.strategyId}>
                                    <rect
                                      x={60 + idx * 150}
                                      y="10"
                                      width="12"
                                      height="12"
                                      fill={colors[idx]}
                                      rx="2"
                                    />
                                    <text
                                      x={76 + idx * 150}
                                      y="20"
                                      fill="var(--text-secondary)"
                                      fontSize="11"
                                    >
                                      {res.strategyName}
                                    </text>
                                  </g>
                                )
                              })}
                            </svg>
                          </div>
                        </div>

                        {/* Best Strategy Summary */}
                        <div className="comparison-summary">
                          {(() => {
                            const best = comparisonResults.reduce((a, b) =>
                              a.metrics.sharpeRatio > b.metrics.sharpeRatio ? a : b
                            )
                            return (
                              <div className="best-strategy-card">
                                <Award size={24} />
                                <div>
                                  <strong>Best Risk-Adjusted: {best.strategyName}</strong>
                                  <span>
                                    Sharpe Ratio: {best.metrics.sharpeRatio.toFixed(2)} | Return:{' '}
                                    {best.metrics.totalReturn.toFixed(2)}%
                                  </span>
                                </div>
                              </div>
                            )
                          })()}
                        </div>
                      </div>
                    )}
                </div>
              </Card>
            </>
          ) : (
            <Card className="results-empty">
              <div className="empty-state-large">
                <div className="empty-icon">
                  <FlaskConical size={80} />
                </div>
                <h2>Ready to Test Your Strategy</h2>
                <p>
                  Select your symbols, choose a strategy, and run a backtest to see how it would
                  have performed historically.
                </p>
                <div className="empty-tips">
                  <div className="tip">
                    <Info size={16} />
                    <span>Start with a single symbol to understand the strategy</span>
                  </div>
                  <div className="tip">
                    <Info size={16} />
                    <span>Use longer date ranges for more reliable results</span>
                  </div>
                  <div className="tip">
                    <Info size={16} />
                    <span>Enable Monte Carlo to test strategy robustness</span>
                  </div>
                  <div className="tip">
                    <Info size={16} />
                    <span>Use parameter optimization to find the best settings</span>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default Backtest
