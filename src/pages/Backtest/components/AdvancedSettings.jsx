/* eslint-disable jsx-a11y/label-has-associated-control */
import {
  BarChart2,
  Crosshair,
  Shield,
  TrendingDown,
  Target,
  Info,
  Layers,
  PieChart,
  GitBranch,
  Shuffle,
  Sliders,
  AlertTriangle,
} from 'lucide-react'
import { BENCHMARKS } from '../../../services/backtest/benchmark'
import { POSITION_SIZING_METHODS } from '../../../services/backtest/positionSizing'
import { STRATEGY_PARAMETERS, OPTIMIZATION_OBJECTIVES } from '../../../services/backtest/optimizer'
import {
  STRATEGIES,
  POSITION_SIZING_LABELS,
  REBALANCE_FREQUENCIES,
  ORDER_TYPES,
} from '../constants'

/**
 * AdvancedSettings - Collapsible advanced configuration options
 */
export function AdvancedSettings({ state, actions }) {
  const {
    assetClass,
    strategy,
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
    enableBenchmark,
    benchmark,
    enableWalkForward,
    inSampleRatio,
    enableMonteCarlo,
    monteCarloSimulations,
    enableOptimization,
    optimizationObjective,
    enableComparison,
    comparisonStrategies,
  } = state

  return (
    <div className="advanced-settings">
      {/* Transaction Costs */}
      <div className="advanced-subsection">
        <h4>
          <Crosshair size={14} /> Transaction Costs
        </h4>
        <div className="advanced-row">
          <div className="advanced-field">
            <label>Cost Model</label>
            <select
              value={transactionCostModel}
              onChange={e => actions.setTransactionCostModel(e.target.value)}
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
            <label>
              Slippage (%)
              <span className="label-hint">price impact</span>
            </label>
            <input
              type="number"
              value={slippagePercent}
              onChange={e => actions.setSlippagePercent(e.target.value)}
              placeholder="0.1"
              step="0.01"
              disabled={transactionCostModel === 'none'}
            />
            <span className="input-help">Expected price deviation from signal</span>
          </div>
        </div>
        {(transactionCostModel === 'bid_ask_spread' || transactionCostModel === 'composite') && (
          <div className="advanced-row">
            <div className="advanced-field">
              <label>Bid-Ask Spread (bps)</label>
              <input
                type="number"
                value={bidAskSpread}
                onChange={e => actions.setBidAskSpread(e.target.value)}
                placeholder="10"
                step="1"
                min="1"
              />
            </div>
          </div>
        )}
        {(transactionCostModel === 'market_impact' || transactionCostModel === 'composite') && (
          <div className="advanced-row">
            <div className="advanced-field">
              <label>Impact Coefficient</label>
              <input
                type="number"
                value={marketImpactCoeff}
                onChange={e => actions.setMarketImpactCoeff(e.target.value)}
                placeholder="0.1"
                step="0.01"
              />
            </div>
            <div className="toggle-row">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={enablePartialFills}
                  onChange={e => actions.setEnablePartialFills(e.target.checked)}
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
            <label>Method</label>
            <select
              value={positionSizingMethod}
              onChange={e => actions.setPositionSizingMethod(e.target.value)}
            >
              {Object.entries(POSITION_SIZING_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_PERCENT && (
            <div className="advanced-field">
              <label>Allocation (%)</label>
              <input
                type="number"
                value={positionSizingPercent}
                onChange={e => actions.setPositionSizingPercent(e.target.value)}
                placeholder="95"
                step="5"
              />
            </div>
          )}
          {positionSizingMethod === POSITION_SIZING_METHODS.FIXED_FRACTIONAL && (
            <>
              <div className="advanced-field">
                <label>Risk per Trade (%)</label>
                <input
                  type="number"
                  value={riskPerTrade}
                  onChange={e => actions.setRiskPerTrade(e.target.value)}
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
                onChange={e => actions.setEnableStopLoss(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Stop Loss
            </label>
          </div>
          {enableStopLoss && (
            <>
              <div className="advanced-field">
                <label>Type</label>
                <select
                  value={stopLossType}
                  onChange={e => actions.setStopLossType(e.target.value)}
                >
                  <option value="percent">Percentage</option>
                  <option value="atr">ATR Multiplier</option>
                </select>
              </div>
              <div className="advanced-field">
                <label>{stopLossType === 'percent' ? 'Stop Loss (%)' : 'ATR Multiplier'}</label>
                <input
                  type="number"
                  value={stopLossPercent}
                  onChange={e => actions.setStopLossPercent(e.target.value)}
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
                onChange={e => actions.setEnableTakeProfit(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Take Profit
            </label>
          </div>
          {enableTakeProfit && (
            <div className="advanced-field">
              <label>Take Profit (%)</label>
              <input
                type="number"
                value={takeProfitPercent}
                onChange={e => actions.setTakeProfitPercent(e.target.value)}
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
                onChange={e => actions.setEnableTrailingStop(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Trailing Stop
            </label>
          </div>
          {enableTrailingStop && (
            <div className="advanced-field">
              <label>Trail Distance (%)</label>
              <input
                type="number"
                value={trailingStopPercent}
                onChange={e => actions.setTrailingStopPercent(e.target.value)}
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
                onChange={e => actions.setEnableShortSelling(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Allow Short Positions
            </label>
          </div>
          {enableShortSelling && (
            <div className="info-hint">
              <Info size={12} />
              <span>Strategies can now open short positions when bearish signals occur</span>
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
            <label>Order Type</label>
            <select value={orderType} onChange={e => actions.setOrderType(e.target.value)}>
              {ORDER_TYPES.map(t => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          {(orderType === 'limit' || orderType === 'stop_limit') && (
            <div className="advanced-field">
              <label>Limit Offset %</label>
              <input
                type="number"
                value={limitOffsetPercent}
                onChange={e => actions.setLimitOffsetPercent(e.target.value)}
                min="0"
                max="5"
                step="0.1"
              />
            </div>
          )}
          {(orderType === 'stop' || orderType === 'stop_limit') && (
            <div className="advanced-field">
              <label>Stop Trigger %</label>
              <input
                type="number"
                value={stopTriggerPercent}
                onChange={e => actions.setStopTriggerPercent(e.target.value)}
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
              {orderType === 'limit' && 'Limit orders execute at specified price or better'}
              {orderType === 'stop' && 'Stop orders trigger when price reaches threshold'}
              {orderType === 'stop_limit' &&
                'Stop-limit orders become limit orders once stop is triggered'}
            </span>
          </div>
        )}
      </div>

      {/* Position Limits */}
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
                onChange={e => actions.setEnableMaxPositions(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Limit Open Positions
            </label>
          </div>
          {enableMaxPositions && (
            <div className="advanced-field">
              <label>Max Positions</label>
              <input
                type="number"
                value={maxOpenPositions}
                onChange={e => actions.setMaxOpenPositions(e.target.value)}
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
                onChange={e => actions.setEnableRebalancing(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Rebalancing
            </label>
          </div>
          {enableRebalancing && (
            <>
              <div className="advanced-field">
                <label>Frequency</label>
                <select
                  value={rebalanceFrequency}
                  onChange={e => actions.setRebalanceFrequency(e.target.value)}
                >
                  {REBALANCE_FREQUENCIES.map(f => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="advanced-field">
                <label>Threshold %</label>
                <input
                  type="number"
                  value={rebalanceThreshold}
                  onChange={e => actions.setRebalanceThreshold(e.target.value)}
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
            <span>Rebalance when allocation deviates by {rebalanceThreshold}% from target</span>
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
                onChange={e => actions.setEnableBenchmark(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Compare to Benchmark
            </label>
          </div>
          {enableBenchmark && (
            <div className="advanced-field">
              <label>Benchmark</label>
              <select
                value={benchmark}
                onChange={e => actions.setBenchmark({ symbol: e.target.value })}
              >
                {Object.values(BENCHMARKS)
                  .filter(b => b.assetType === (assetClass === 'stocks' ? 'stock' : assetClass))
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
                onChange={e => actions.setEnableWalkForward(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Validation
            </label>
          </div>
          {enableWalkForward && (
            <div className="advanced-field">
              <label>In-Sample Ratio</label>
              <input
                type="range"
                min="0.5"
                max="0.8"
                step="0.05"
                value={inSampleRatio}
                onChange={e => actions.setInSampleRatio(parseFloat(e.target.value))}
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
                onChange={e => actions.setEnableMonteCarlo(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Monte Carlo
            </label>
          </div>
          {enableMonteCarlo && (
            <div className="advanced-field">
              <label>Simulations</label>
              <input
                type="number"
                value={monteCarloSimulations}
                onChange={e => actions.setMonteCarloSimulations(e.target.value)}
                placeholder="1000"
                step="100"
                min="100"
                max="10000"
              />
            </div>
          )}
        </div>
        {enableMonteCarlo && (
          <div className="info-hint">
            <Info size={12} />
            <span>
              Requires at least 2 trades for permutation analysis. Use a longer date range if your
              strategy generates few signals.
            </span>
          </div>
        )}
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
                onChange={e => actions.setEnableOptimization(e.target.checked)}
              />
              <span className="toggle-slider"></span>
              Enable Optimization
            </label>
          </div>
          {enableOptimization && (
            <div className="advanced-field">
              <label>Objective</label>
              <select
                value={optimizationObjective}
                onChange={e => actions.setOptimizationObjective(e.target.value)}
              >
                <option value={OPTIMIZATION_OBJECTIVES.SHARPE_RATIO}>Sharpe Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.TOTAL_RETURN}>Total Return</option>
                <option value={OPTIMIZATION_OBJECTIVES.CALMAR_RATIO}>Calmar Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.SORTINO_RATIO}>Sortino Ratio</option>
                <option value={OPTIMIZATION_OBJECTIVES.PROFIT_FACTOR}>Profit Factor</option>
              </select>
            </div>
          )}
        </div>
        {enableOptimization && STRATEGY_PARAMETERS[strategy] && (
          <div className="param-ranges">
            <p className="param-hint">Parameters will be optimized using grid search</p>
            {Object.entries(STRATEGY_PARAMETERS[strategy]?.params || {}).map(([key, config]) => (
              <div key={key} className="param-range-row">
                <span className="param-name">{config.label}</span>
                <span className="param-values">
                  {config.min} - {config.max} (step: {config.step})
                </span>
              </div>
            ))}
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
                onChange={e => actions.setEnableComparison(e.target.checked)}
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
              {STRATEGIES.map(s => (
                <label key={s.id} className="strategy-checkbox">
                  <input
                    type="checkbox"
                    checked={comparisonStrategies.includes(s.id)}
                    onChange={e => {
                      if (e.target.checked) {
                        if (comparisonStrategies.length < 3) {
                          actions.setComparisonStrategies([...comparisonStrategies, s.id])
                        }
                      } else {
                        actions.setComparisonStrategies(
                          comparisonStrategies.filter(id => id !== s.id)
                        )
                      }
                    }}
                    disabled={
                      !comparisonStrategies.includes(s.id) && comparisonStrategies.length >= 3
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
  )
}
