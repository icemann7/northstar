import { useState } from 'react'
import {
  ChevronDown,
  Crosshair,
  Sliders,
  Plus,
  X,
  Edit2,
  RotateCcw,
  Shield,
  TrendingUp,
  RefreshCw,
} from 'lucide-react'
import Card from '../../../components/common/Card'
import {
  STRATEGIES,
  STRATEGY_TEMPLATES,
  getStrategyParameters,
  saveStrategyParameters,
  resetStrategyParameters,
} from '../constants'
import { StrategyWizard } from './StrategyWizard'
import { TutorialButton, BacktestTutorial } from './BacktestTutorial'

/**
 * StrategySection - Strategy selection with parameter editor
 */
export function StrategySection({
  strategy,
  setStrategy,
  showStrategyBuilder,
  setShowStrategyBuilder,
  customStrategies,
  selectedStrategy,
}) {
  const [showParamEditor, setShowParamEditor] = useState(false)
  const [showWizard, setShowWizard] = useState(false)
  const [showTutorial, setShowTutorial] = useState(false)
  const [editParams, setEditParams] = useState({})

  // Load parameters when strategy changes or editor opens
  const openParamEditor = () => {
    setEditParams(getStrategyParameters(strategy))
    setShowParamEditor(true)
  }

  const handleParamChange = (key, value) => {
    setEditParams(prev => ({
      ...prev,
      [key]: parseFloat(value),
    }))
  }

  const handleSaveParams = () => {
    saveStrategyParameters(strategy, editParams)
    setShowParamEditor(false)
  }

  const handleResetParams = () => {
    resetStrategyParameters(strategy)
    setEditParams(getStrategyParameters(strategy))
  }

  const strategyConfig = STRATEGIES.find(s => s.id === strategy)
  const hasParams = strategyConfig?.parameters && Object.keys(strategyConfig.parameters).length > 0

  const handleWizardSelect = strategyId => {
    setStrategy(strategyId)
    setShowWizard(false)
  }

  return (
    <Card className="config-section">
      <div className="config-section-header">
        <h3>Strategy</h3>
        <div className="strategy-actions">
          <TutorialButton onClick={() => setShowTutorial(true)} />
          <button
            className="btn btn-accent btn-sm"
            onClick={() => setShowWizard(true)}
            title="Get strategy recommendations"
          >
            <Crosshair size={14} />
            Help Me Choose
          </button>
          {hasParams && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={openParamEditor}
              title="Edit strategy parameters"
            >
              <Edit2 size={14} />
              Parameters
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowStrategyBuilder(!showStrategyBuilder)}
          >
            <Plus size={14} />
            Build Custom
          </button>
        </div>
      </div>
      <div className="strategy-select-wrapper">
        <select
          className="strategy-select"
          value={strategy}
          onChange={e => setStrategy(e.target.value)}
        >
          <optgroup label="Built-in Strategies">
            {STRATEGIES.map(s => (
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

      {/* Strategy Templates */}
      <div className="strategy-templates">
        <span className="strategy-templates-label">Quick Presets:</span>
        <div className="strategy-templates-row">
          {STRATEGY_TEMPLATES.map(template => (
            <button
              key={template.id}
              className="strategy-template-btn"
              onClick={() => {
                setStrategy(template.strategyId)
                saveStrategyParameters(template.strategyId, template.params)
                setShowParamEditor(false)
              }}
              title={template.description}
            >
              {template.icon === 'Shield' && <Shield size={12} />}
              {template.icon === 'TrendingUp' && <TrendingUp size={12} />}
              {template.icon === 'RefreshCw' && <RefreshCw size={12} />}
              {template.name}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Parameter Preview */}
      {strategyConfig?.parameters && Object.keys(strategyConfig.parameters).length > 0 && (
        <div className="strategy-params-preview">
          <div className="params-preview-header">
            <span className="params-preview-label">
              <Sliders size={12} />
              Current Parameters
            </span>
            <button className="btn btn-link btn-xs" onClick={openParamEditor}>
              Edit
            </button>
          </div>
          <div className="params-preview-values">
            {Object.entries(strategyConfig.parameters).map(([key, config]) => {
              const currentValue = editParams[key] ?? config.default
              const isDefault = currentValue === config.default
              return (
                <span key={key} className={`param-chip ${!isDefault ? 'modified' : ''}`}>
                  {config.label}: <strong>{currentValue}</strong>
                  {!isDefault && <small>(default: {config.default})</small>}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* Parameter Editor Modal */}
      {showParamEditor && strategyConfig?.parameters && (
        <div
          className="param-editor-overlay"
          role="button"
          tabIndex={0}
          onClick={() => setShowParamEditor(false)}
          onKeyDown={e => e.key === 'Escape' && setShowParamEditor(false)}
        >
          <div
            className="param-editor-modal"
            role="button"
            tabIndex={0}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => e.stopPropagation()}
          >
            <div className="param-editor-header">
              <h4>
                <Sliders size={16} />
                {strategyConfig.name} Parameters
              </h4>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowParamEditor(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="param-editor-body">
              {Object.entries(strategyConfig.parameters).map(([key, config]) => (
                <div key={key} className="param-field">
                  <label>{config.label}</label>
                  <div className="param-input-row">
                    <input
                      type="range"
                      min={config.min}
                      max={config.max}
                      step={config.step}
                      value={editParams[key] ?? config.default}
                      onChange={e => handleParamChange(key, e.target.value)}
                    />
                    <input
                      type="number"
                      min={config.min}
                      max={config.max}
                      step={config.step}
                      value={editParams[key] ?? config.default}
                      onChange={e => handleParamChange(key, e.target.value)}
                      className="param-number-input"
                    />
                  </div>
                  <span className="param-range-hint">
                    Range: {config.min} - {config.max}
                  </span>
                </div>
              ))}
            </div>
            <div className="param-editor-footer">
              <button className="btn btn-ghost btn-sm" onClick={handleResetParams}>
                <RotateCcw size={14} />
                Reset to Defaults
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveParams}>
                Save Parameters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strategy Selection Wizard */}
      {showWizard && (
        <StrategyWizard
          onSelectStrategy={handleWizardSelect}
          onClose={() => setShowWizard(false)}
        />
      )}

      {/* Interactive Tutorial */}
      {showTutorial && <BacktestTutorial onComplete={() => setShowTutorial(false)} />}
    </Card>
  )
}
