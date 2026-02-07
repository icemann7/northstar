/**
 * Generate plain-language summary of backtest results
 * Returns an object with: headline, bullets (array of insight strings), riskWarnings (array)
 */
export function generateResultsSummary(results, extendedMetrics = null) {
  if (!results) return null

  const bullets = []
  const riskWarnings = []

  // 1. Headline - overall verdict
  let headline = ''
  if (results.totalReturn >= 20) {
    headline = 'Strong positive performance with significant returns'
  } else if (results.totalReturn >= 5) {
    headline = 'Moderate positive returns over the test period'
  } else if (results.totalReturn >= 0) {
    headline = 'Marginal positive returns — consider optimizing parameters'
  } else if (results.totalReturn >= -10) {
    headline = 'Slight loss — strategy needs refinement'
  } else {
    headline = 'Significant losses — strategy underperforms buy-and-hold'
  }

  // 2. Return analysis
  const annReturn = results.annualizedReturn || results.totalReturn
  if (annReturn > 15) {
    bullets.push(`Annualized return of ${annReturn.toFixed(1)}% exceeds typical market averages.`)
  } else if (annReturn > 0) {
    bullets.push(
      `Annualized return of ${annReturn.toFixed(1)}% — positive but may not compensate for risk taken.`
    )
  } else {
    bullets.push(
      `Negative annualized return of ${annReturn.toFixed(1)}% — capital destruction over time.`
    )
  }

  // 3. Win rate analysis
  if (results.winRate >= 55) {
    bullets.push(`Win rate of ${results.winRate.toFixed(0)}% shows reliable trade selection.`)
  } else if (results.winRate >= 45) {
    bullets.push(
      `Win rate of ${results.winRate.toFixed(0)}% is near coin-flip — profits depend on win/loss sizing.`
    )
  } else {
    bullets.push(
      `Low win rate of ${results.winRate.toFixed(0)}% — strategy relies on large winners to offset frequent losses.`
    )
  }

  // 4. Risk-adjusted analysis
  const sharpe = parseFloat(results.sharpeRatio)
  if (!isNaN(sharpe)) {
    if (sharpe >= 1.5) {
      bullets.push(
        `Excellent Sharpe ratio of ${sharpe.toFixed(2)} indicates strong risk-adjusted returns.`
      )
    } else if (sharpe >= 0.5) {
      bullets.push(
        `Acceptable Sharpe ratio of ${sharpe.toFixed(2)} — returns adequately compensate for risk.`
      )
    } else if (sharpe >= 0) {
      bullets.push(
        `Low Sharpe ratio of ${sharpe.toFixed(2)} — returns barely compensate for volatility.`
      )
    } else {
      bullets.push(
        `Negative Sharpe ratio of ${sharpe.toFixed(2)} — risk-free assets would outperform this strategy.`
      )
    }
  }

  // 5. Drawdown warning
  if (results.maxDrawdown <= -30) {
    riskWarnings.push(
      `Maximum drawdown of ${results.maxDrawdown.toFixed(1)}% is severe — most investors would abandon this strategy during such a decline.`
    )
  } else if (results.maxDrawdown <= -20) {
    riskWarnings.push(
      `Maximum drawdown of ${results.maxDrawdown.toFixed(1)}% is significant and may cause emotional distress during live trading.`
    )
  } else if (results.maxDrawdown <= -10) {
    riskWarnings.push(
      `Maximum drawdown of ${results.maxDrawdown.toFixed(1)}% is moderate — manageable for most risk tolerances.`
    )
  }

  // 6. Profit factor
  const pf = parseFloat(results.profitFactor)
  if (!isNaN(pf) && pf > 0) {
    if (pf >= 2.0) {
      bullets.push(
        `Profit factor of ${pf.toFixed(2)}x means gross profits are double gross losses.`
      )
    } else if (pf >= 1.5) {
      bullets.push(`Profit factor of ${pf.toFixed(2)}x shows a healthy edge.`)
    } else if (pf >= 1.0) {
      bullets.push(
        `Profit factor of ${pf.toFixed(2)}x — slim edge that could erode with slippage and fees.`
      )
    }
  }

  // 7. Trade frequency insight
  if (results.totalTrades < 20) {
    riskWarnings.push(
      `Only ${results.totalTrades} trades — sample size too small for statistical confidence.`
    )
  } else if (results.totalTrades > 500) {
    bullets.push(`${results.totalTrades} trades provide a statistically robust sample.`)
  }

  // 8. Consecutive losses
  if (results.consecutiveLosses?.maxConsecutiveLosses >= 8) {
    riskWarnings.push(
      `${results.consecutiveLosses.maxConsecutiveLosses} consecutive losses would test emotional discipline in live trading.`
    )
  }

  // 9. Extended metrics insights
  if (extendedMetrics) {
    if (extendedMetrics.timeInMarket !== undefined && extendedMetrics.timeInMarket < 30) {
      bullets.push(
        `Strategy is in the market only ${extendedMetrics.timeInMarket.toFixed(0)}% of the time — capital sits idle frequently.`
      )
    }
    if (extendedMetrics.skewness !== undefined && extendedMetrics.skewness < -0.5) {
      riskWarnings.push(
        `Negative return skewness (${extendedMetrics.skewness.toFixed(2)}) means occasional large losses outweigh frequent small gains.`
      )
    }
  }

  // 10. Drawdown duration
  if (results.drawdownDuration?.maxDurationDays > 180) {
    riskWarnings.push(
      `Longest drawdown lasted ${results.drawdownDuration.maxDurationDays} days — over ${Math.round(results.drawdownDuration.maxDurationDays / 30)} months underwater.`
    )
  }

  return {
    headline,
    bullets,
    riskWarnings,
    overallScore: computeOverallScore(results),
  }
}

/**
 * Compute a 0-100 overall quality score for the strategy
 */
function computeOverallScore(results) {
  let score = 50 // Start neutral

  // Return contribution (+/-20)
  if (results.totalReturn > 20) score += 20
  else if (results.totalReturn > 10) score += 15
  else if (results.totalReturn > 0) score += 5
  else if (results.totalReturn > -10) score -= 10
  else score -= 20

  // Sharpe contribution (+/-15)
  const sharpe = parseFloat(results.sharpeRatio) || 0
  if (sharpe >= 1.5) score += 15
  else if (sharpe >= 1.0) score += 10
  else if (sharpe >= 0.5) score += 5
  else if (sharpe < 0) score -= 10

  // Drawdown contribution (+/-10)
  if (results.maxDrawdown >= -10) score += 10
  else if (results.maxDrawdown >= -20) score += 5
  else if (results.maxDrawdown < -30) score -= 10

  // Win rate contribution (+/-5)
  if (results.winRate >= 55) score += 5
  else if (results.winRate < 40) score -= 5

  return Math.max(0, Math.min(100, score))
}
