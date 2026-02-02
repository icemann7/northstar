/**
 * useBacktestExecution Hook
 *
 * Handles backtest execution, including running the main backtest,
 * walk-forward validation, Monte Carlo simulation, and optimization.
 */

import { useCallback } from 'react'
import { runBacktest } from '../../services/backtest/engine'
import { runWalkForwardValidation } from '../../services/backtest/validation'
import { runBenchmarkComparison } from '../../services/backtest/benchmark'
import { runMonteCarloSimulation } from '../../services/backtest/monteCarlo'
import { runGridSearch } from '../../services/backtest/optimizer'
import {
  analyzeDataQuality,
  generateDataQualityWarnings,
  calculateDataQualityScore,
  getQualityGrade,
} from '../../services/backtest/dataQuality'
import { calculateExtendedMetrics, calculateRollingWindows } from '../../services/backtest/metrics'
import { runRegimeAnalysis } from '../../services/backtest/regimeDetection'
import { analyzePortfolio } from '../../services/backtest/portfolio'
import { runFactorAnalysis } from '../../services/backtest/factorAnalysis'
import { runRiskParityAnalysis } from '../../services/backtest/riskParity'
import { generateEfficientFrontier } from '../../services/backtest/efficientFrontier'
import { runBlackLitterman } from '../../services/backtest/blackLitterman'
import {
  alignFactorDataWithReturns,
  checkFactorDataAvailability,
} from '../../services/backtest/factorDataLoader'
import { saveStrategyPerformance } from '../../services/storage/hybridStorage'
import { STRATEGIES } from './constants'

/**
 * Build configuration object for backtest
 */
function buildBacktestConfig(state, customStrategies, setProgress) {
  const {
    selectedSymbols,
    startDate,
    endDate,
    capital,
    commission,
    strategy,
    assetClass,
    transactionCostModel,
    slippagePercent,
    bidAskSpread,
    marketImpactCoeff,
    enablePartialFills,
    positionSizingMethod,
    positionSizingPercent,
    riskPerTrade,
    enableStopLoss,
    stopLossPercent,
    stopLossType,
    enableTakeProfit,
    takeProfitPercent,
    enableTrailingStop,
    trailingStopPercent,
    enableShortSelling,
    orderType,
    limitOffsetPercent,
    stopTriggerPercent,
    enableMaxPositions,
    maxOpenPositions,
    enableRebalancing,
    rebalanceFrequency,
    rebalanceThreshold,
  } = state

  return {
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
      stopLossPercent: enableStopLoss ? parseFloat(stopLossPercent) : 5,
    },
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
    enableShortSelling,
    orderType,
    orderTypeParams: {
      limitOffsetPercent: parseFloat(limitOffsetPercent) / 100 || 0.005,
      stopTriggerPercent: parseFloat(stopTriggerPercent) / 100 || 0.01,
    },
    maxOpenPositions: enableMaxPositions ? parseInt(maxOpenPositions, 10) : null,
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
}

/**
 * Transform raw backtest results to UI format
 */
function transformResults(backtestResults, selectedSymbols, capital) {
  return {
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
}

/**
 * useBacktestExecution - Hook for running backtests
 */
export function useBacktestExecution(state, actions, customStrategies) {
  const handleRunBacktest = useCallback(async () => {
    const {
      selectedSymbols,
      capital,
      startDate,
      endDate,
      strategy,
      enableWalkForward,
      inSampleRatio,
      enableBenchmark,
      benchmark,
      enableMonteCarlo,
      monteCarloSimulations,
      enableOptimization,
      paramRanges,
      optimizationObjective,
      enableComparison,
      comparisonStrategies,
      selectedPriceChartSymbol,
    } = state

    if (selectedSymbols.length === 0) return

    // Create abort controller for cancellation support
    const abortController = new AbortController()
    actions.setAbortController(abortController)

    // Reset state
    actions.setIsRunning(true)
    actions.setError(null)
    actions.setResults(null)
    actions.setRawResults(null)
    actions.setValidationResults(null)
    actions.setBenchmarkResults(null)
    actions.setMonteCarloResults(null)
    actions.setOptimizationResults(null)
    actions.setExtendedMetrics(null)
    actions.setRegimeAnalysis(null)
    actions.setDataQuality(null)
    actions.setPortfolioAnalysis(null)
    actions.setRollingMetrics(null)
    actions.setComparisonResults(null)
    actions.setFactorAnalysis(null)
    actions.setRiskParityAnalysis(null)
    actions.setEfficientFrontier(null)
    actions.setBlackLittermanAnalysis(null)
    actions.setProgress({ message: 'Starting backtest...', progress: 0 })

    try {
      const config = buildBacktestConfig(state, customStrategies, actions.setProgress)
      // Attach abort signal to config for cancellation support
      config.signal = abortController.signal

      // Run optimization if enabled
      if (enableOptimization && Object.keys(paramRanges).length > 0) {
        actions.setIsRunningOptimization(true)
        actions.setProgress({ message: 'Running parameter optimization...', progress: 0 })

        const optResults = await runGridSearch(config, paramRanges, {
          objective: optimizationObjective,
          maxCombinations: 500,
          onProgress: p => {
            actions.setProgress({
              message: `Optimization: Testing combination ${p.current}/${p.total}`,
              progress: (p.current / p.total) * 50,
            })
          },
        })

        actions.setOptimizationResults(optResults)
        actions.setIsRunningOptimization(false)

        if (optResults.best?.params) {
          config.strategyParams = optResults.best.params
        }
      }

      // Run walk-forward validation if enabled
      if (enableWalkForward) {
        actions.setProgress({ message: 'Running walk-forward validation...', progress: 60 })

        const valResults = await runWalkForwardValidation(config, {
          inSampleRatio,
          onProgress: p => {
            actions.setProgress({
              message: p.message || `Walk-forward: ${p.step || 'processing'}`,
              progress: 60 + (p.progress || 0) * 0.2,
            })
          },
        })

        actions.setValidationResults(valResults)
      }

      // Run main backtest
      actions.setProgress({ message: 'Running strategy simulation...', progress: 80 })
      const backtestResults = await runBacktest(config)
      actions.setRawResults(backtestResults)

      // Run benchmark comparison if enabled
      if (enableBenchmark) {
        actions.setProgress({ message: 'Fetching benchmark data...', progress: 90 })
        try {
          const benchResults = await runBenchmarkComparison(
            backtestResults,
            benchmark,
            parseFloat(capital) || 10000
          )
          actions.setBenchmarkResults(benchResults)
        } catch (benchError) {
          console.warn('Benchmark comparison failed:', benchError.message)
        }
      }

      // Transform and set results
      const transformedResults = transformResults(backtestResults, selectedSymbols, capital)
      actions.setResults(transformedResults)

      // Set default price chart symbol
      if (selectedSymbols.length > 0 && !selectedPriceChartSymbol) {
        actions.setSelectedPriceChartSymbol(selectedSymbols[0])
      }

      // Calculate extended metrics
      try {
        const extMetrics = calculateExtendedMetrics(
          backtestResults.equityCurve,
          backtestResults.trades,
          parseFloat(capital) || 10000,
          backtestResults.equityCurve.length
        )
        actions.setExtendedMetrics(extMetrics)
      } catch (extErr) {
        console.warn('Extended metrics calculation failed:', extErr.message)
      }

      // Calculate rolling metrics
      const currentDays = backtestResults.equityWithDates?.length || 0
      const minDaysRequired = 63 // Approx 3 months of trading days

      if (currentDays > minDaysRequired) {
        try {
          const rollingData = calculateRollingWindows(backtestResults.equityWithDates)
          actions.setRollingMetrics(rollingData)
        } catch (rollErr) {
          console.warn('Rolling metrics calculation failed:', rollErr.message)
          actions.setRollingMetrics({
            insufficientData: true,
            message: 'Rolling metrics calculation failed',
            error: rollErr.message,
          })
        }
      } else {
        const daysNeeded = minDaysRequired - currentDays
        actions.setRollingMetrics({
          insufficientData: true,
          message: `Need ${daysNeeded} more trading days for rolling analysis (minimum: ${minDaysRequired} days)`,
          currentDays,
          minDaysRequired,
          daysNeeded,
        })
      }

      // Run regime analysis
      if (backtestResults.priceData && backtestResults.trades.length > 0) {
        try {
          const regimeResults = runRegimeAnalysis(backtestResults.priceData, backtestResults.trades)
          actions.setRegimeAnalysis(regimeResults)
        } catch (regimeErr) {
          console.warn('Regime analysis failed:', regimeErr.message)
        }
      }

      // Run data quality analysis
      if (backtestResults.priceData) {
        try {
          const qualityReport = analyzeDataQuality(backtestResults.priceData, selectedSymbols[0], {
            startDate,
            endDate,
          })
          const warnings = generateDataQualityWarnings(qualityReport)
          const score = calculateDataQualityScore(qualityReport)
          const grade = getQualityGrade(score)
          actions.setDataQuality({ ...qualityReport, warnings, score, grade })
        } catch (qualityErr) {
          console.warn('Data quality analysis failed:', qualityErr.message)
        }
      }

      // Run portfolio analysis for multi-asset backtests
      if (selectedSymbols.length > 1 && backtestResults.symbolPriceData) {
        // Calculate symbol returns once - shared by all multi-asset analyses
        const symbolReturns = {}
        for (const [symbol, priceData] of Object.entries(backtestResults.symbolPriceData)) {
          const returns = []
          for (let i = 1; i < priceData.length; i++) {
            const ret = (priceData[i].close - priceData[i - 1].close) / priceData[i - 1].close
            returns.push(ret)
          }
          symbolReturns[symbol] = returns
        }

        // Portfolio analysis
        try {
          const positions = Object.entries(backtestResults.finalPositions || {}).map(
            ([symbol, pos]) => ({
              symbol,
              shares: pos.shares || 0,
              value: (pos.shares || 0) * (pos.avgCost || 0),
            })
          )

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

          actions.setPortfolioAnalysis(portfolioData)
        } catch (portfolioErr) {
          console.warn('Portfolio analysis failed:', portfolioErr.message)
        }

        // Run Risk Parity analysis for multi-asset portfolios
        try {
          const returnSeriesArray = selectedSymbols.map(symbol => symbolReturns[symbol])
          if (returnSeriesArray.every(arr => arr && arr.length > 20)) {
            const riskParityResults = runRiskParityAnalysis(returnSeriesArray, selectedSymbols)
            if (riskParityResults && !riskParityResults.error) {
              actions.setRiskParityAnalysis(riskParityResults)
            }
          }
        } catch (rpErr) {
          console.warn('Risk parity analysis failed:', rpErr.message)
        }

        // Run Efficient Frontier analysis for multi-asset portfolios
        try {
          const returnSeriesArray = selectedSymbols.map(symbol => symbolReturns[symbol])
          if (returnSeriesArray.every(arr => arr && arr.length > 20)) {
            const frontierResults = generateEfficientFrontier(returnSeriesArray, {
              numPoints: 50,
              riskFreeRate: 0.05,
              minWeight: 0,
              maxWeight: 1,
            })
            if (frontierResults && !frontierResults.error) {
              actions.setEfficientFrontier(frontierResults)
            }
          }
        } catch (efErr) {
          console.warn('Efficient frontier analysis failed:', efErr.message)
        }

        // Run Black-Litterman analysis for multi-asset portfolios
        try {
          const returnSeriesArray = selectedSymbols.map(symbol => symbolReturns[symbol])
          if (returnSeriesArray.every(arr => arr && arr.length > 20)) {
            // Get views from state (if any)
            const views = state.blackLittermanViews || []
            const delta = state.blackLittermanDelta || 2.5
            const tau = state.blackLittermanTau || 0.05

            const blResults = runBlackLitterman(returnSeriesArray, selectedSymbols, views, {
              delta,
              tau,
              riskFreeRate: 0.05,
              minWeight: 0,
              maxWeight: 1,
            })

            if (blResults && !blResults.error) {
              actions.setBlackLittermanAnalysis(blResults)
            }
          }
        } catch (blErr) {
          console.warn('Black-Litterman analysis failed:', blErr.message)
        }
      }

      // Run factor analysis (Fama-French style)
      if (backtestResults.equityWithDates?.length > 20) {
        try {
          // Check if factor data is available
          const factorDataAvailable = await checkFactorDataAvailability()

          if (factorDataAvailable) {
            // Calculate daily returns from equity curve
            const strategyDailyReturns = backtestResults.equityWithDates.slice(1).map((data, i) => {
              const prevValue = backtestResults.equityWithDates[i].value
              const currValue = data.value
              return {
                date: data.date,
                return: (currValue - prevValue) / prevValue,
              }
            })

            // Align strategy returns with factor data
            const alignedData = await alignFactorDataWithReturns(strategyDailyReturns)

            if (alignedData && alignedData.strategyReturns.length >= 20) {
              // Convert Mkt-RF to MKT for factor analysis
              const factorReturns = { ...alignedData.factorReturns }
              if (factorReturns['Mkt-RF']) {
                factorReturns.MKT = factorReturns['Mkt-RF']
              }

              // Calculate excess returns (strategy return - risk-free rate)
              const rfReturns = factorReturns.RF || []
              const excessReturns = alignedData.strategyReturns.map((ret, i) => {
                const rf = rfReturns[i] || 0
                return ret - rf
              })

              // Run factor analysis with FF5 model (or FF3 if not all factors available)
              const modelId = factorReturns.RMW && factorReturns.CMA ? 'FF5' : 'FF3'
              const factorResults = runFactorAnalysis(excessReturns, factorReturns, modelId)

              if (factorResults && !factorResults.error) {
                actions.setFactorAnalysis({
                  ...factorResults,
                  dateRange: {
                    start: alignedData.dates[0],
                    end: alignedData.dates[alignedData.dates.length - 1],
                  },
                  observationCount: alignedData.dates.length,
                })
              }
            }
          }
        } catch (factorErr) {
          console.warn('Factor analysis failed:', factorErr.message)
        }
      }

      // Run strategy comparison if enabled
      if (enableComparison && comparisonStrategies.length >= 2) {
        actions.setProgress({ message: 'Running strategy comparison...', progress: 92 })

        const compResults = []
        for (let i = 0; i < comparisonStrategies.length; i++) {
          const stratId = comparisonStrategies[i]
          actions.setProgress({
            message: `Comparing: ${STRATEGIES.find(s => s.id === stratId)?.name || stratId}`,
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
              strategyName: STRATEGIES.find(s => s.id === stratId)?.name || stratId,
              metrics: stratResults.metrics,
              equityWithDates: stratResults.equityWithDates,
              trades: stratResults.trades,
            })
          } catch (stratErr) {
            console.warn(`Comparison failed for ${stratId}:`, stratErr.message)
          }
        }

        actions.setComparisonResults(compResults)
      }

      // Run Monte Carlo if enabled
      if (enableMonteCarlo) {
        actions.setIsRunningMonteCarlo(true)
        actions.setProgress({ message: 'Running Monte Carlo simulation...', progress: 95 })

        const mcResults = await runMonteCarloSimulation(backtestResults, {
          simulations: parseInt(monteCarloSimulations) || 1000,
          onProgress: p => {
            actions.setProgress({
              message: `Monte Carlo: Simulation ${p.current}/${p.total}`,
              progress: 95 + (p.current / p.total) * 5,
            })
          },
        })

        actions.setMonteCarloResults(mcResults)
        actions.setIsRunningMonteCarlo(false)
      }

      // Save strategy performance if using a custom strategy
      if (strategy.startsWith('custom_')) {
        try {
          const performanceData = {
            totalReturn: transformedResults.totalReturn,
            winRate: transformedResults.winRate,
            sharpeRatio: transformedResults.sharpeRatio,
            maxDrawdown: transformedResults.maxDrawdown,
            totalTrades: transformedResults.totalTrades,
            profitFactor: transformedResults.profitFactor,
            symbols: selectedSymbols,
            dateRange: { start: startDate, end: endDate },
          }

          // Get userId from auth context if available
          const userId = state.userId || null
          await saveStrategyPerformance(userId, strategy, performanceData)
          // Strategy performance saved successfully
        } catch (perfError) {
          console.warn('Failed to save strategy performance:', perfError)
          // Don't fail the backtest if performance save fails
        }
      }
    } catch (err) {
      // Handle cancellation separately - don't show as error
      if (err.name === 'AbortError' || err.message === 'Backtest cancelled') {
        // Backtest was cancelled by user
        actions.setError(null) // Clear any previous error
        return
      }
      console.error('Backtest error:', err)
      actions.setError(err.message || 'An error occurred while running the backtest')
    } finally {
      actions.setIsRunning(false)
      actions.setIsRunningMonteCarlo(false)
      actions.setIsRunningOptimization(false)
      actions.setAbortController(null)
      actions.setProgress({ message: '', progress: 0 })
    }
  }, [state, actions, customStrategies])

  const handleReset = useCallback(() => {
    actions.setResults(null)
    actions.setRawResults(null)
    actions.setError(null)
    actions.setValidationResults(null)
    actions.setBenchmarkResults(null)
    actions.setMonteCarloResults(null)
    actions.setOptimizationResults(null)
    actions.setExtendedMetrics(null)
    actions.setRegimeAnalysis(null)
    actions.setDataQuality(null)
    actions.setPortfolioAnalysis(null)
    actions.setRollingMetrics(null)
    actions.setFactorAnalysis(null)
    actions.setRiskParityAnalysis(null)
    actions.setSelectedSymbols(
      state.assetClass === 'stocks' ? ['AAPL', 'MSFT'] : ['bitcoin', 'ethereum']
    )
    actions.setStrategy('rsi_momentum')
    actions.setStartDate('2023-01-01')
    actions.setEndDate('2024-01-01')
    actions.setCapital('10000')
  }, [state.assetClass, actions])

  return {
    handleRunBacktest,
    handleReset,
  }
}

export default useBacktestExecution
