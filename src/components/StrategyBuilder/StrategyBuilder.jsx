import React, { useState, useEffect, useCallback } from 'react'
import {
  Plus,
  Trash2,
  Save,
  Download,
  Upload,
  Play,
  AlertCircle,
  CheckCircle,
  Code,
  Sliders,
  X,
} from 'lucide-react'
import ConditionBlock from './ConditionBlock'
import LogicConnector from './LogicConnector'
import CodeEditor, { STRATEGY_TEMPLATES } from './CodeEditor'
import {
  createEmptyStrategy,
  validateStrategyDefinition,
  compileStrategy,
  saveCustomStrategy,
  loadCustomStrategies,
  deleteCustomStrategy,
  serializeStrategy,
  CONDITION_TYPES,
} from '../../services/backtest/strategyCompiler'
import { prepareCodeStrategy } from '../../services/backtest/codeStrategyRunner'
import { POSITION_SIZING_CONFIG } from '../../services/backtest/positionSizing'

/**
 * Visual Strategy Builder Component
 * Allows users to create custom trading strategies with visual builder or code editor
 */
export default function StrategyBuilder({ onStrategySelect, onClose }) {
  // Mode: 'visual' or 'code'
  const [mode, setMode] = useState('visual')

  // Visual builder state
  const [strategy, setStrategy] = useState(createEmptyStrategy())
  const [savedStrategies, setSavedStrategies] = useState([])
  const [validation, setValidation] = useState({ valid: true, errors: [] })
  const [saveStatus, setSaveStatus] = useState(null)

  // Code editor state
  const [codeStrategy, setCodeStrategy] = useState(STRATEGY_TEMPLATES.blank.code)

  // Load saved strategies on mount
  useEffect(() => {
    setSavedStrategies(loadCustomStrategies())
  }, [])

  // Handle Escape key to close modal
  useEffect(() => {
    const handleEscape = e => {
      if (e.key === 'Escape') {
        onClose?.()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  // Validate on strategy change
  useEffect(() => {
    const result = validateStrategyDefinition(strategy)
    setValidation(result)
  }, [strategy])

  const updateStrategy = updates => {
    setStrategy(prev => ({ ...prev, ...updates }))
    setSaveStatus(null)
  }

  const addEntryCondition = () => {
    const newCondition = {
      id: `cond_${Date.now()}`,
      type: CONDITION_TYPES.INDICATOR_VALUE_LT,
      params: { indicator: 'rsi14', value: 30 },
    }
    updateStrategy({
      entryRules: {
        ...strategy.entryRules,
        conditions: [...strategy.entryRules.conditions, newCondition],
      },
    })
  }

  const addExitCondition = () => {
    const newCondition = {
      id: `cond_${Date.now()}`,
      type: CONDITION_TYPES.INDICATOR_VALUE_GT,
      params: { indicator: 'rsi14', value: 70 },
    }
    updateStrategy({
      exitRules: {
        ...strategy.exitRules,
        conditions: [...strategy.exitRules.conditions, newCondition],
      },
    })
  }

  const updateEntryCondition = (index, updatedCondition) => {
    const conditions = [...strategy.entryRules.conditions]
    conditions[index] = updatedCondition
    updateStrategy({
      entryRules: { ...strategy.entryRules, conditions },
    })
  }

  const updateExitCondition = (index, updatedCondition) => {
    const conditions = [...strategy.exitRules.conditions]
    conditions[index] = updatedCondition
    updateStrategy({
      exitRules: { ...strategy.exitRules, conditions },
    })
  }

  const removeEntryCondition = index => {
    const conditions = strategy.entryRules.conditions.filter((_, i) => i !== index)
    updateStrategy({
      entryRules: { ...strategy.entryRules, conditions },
    })
  }

  const removeExitCondition = index => {
    const conditions = strategy.exitRules.conditions.filter((_, i) => i !== index)
    updateStrategy({
      exitRules: { ...strategy.exitRules, conditions },
    })
  }

  const setEntryLogic = logic => {
    updateStrategy({
      entryRules: { ...strategy.entryRules, logic },
    })
  }

  const setExitLogic = logic => {
    updateStrategy({
      exitRules: { ...strategy.exitRules, logic },
    })
  }

  const handleSave = () => {
    if (!validation.valid) return

    try {
      saveCustomStrategy(strategy)
      setSavedStrategies(loadCustomStrategies())
      setSaveStatus({ type: 'success', message: 'Strategy saved!' })
      setTimeout(() => setSaveStatus(null), 3000)
    } catch (error) {
      setSaveStatus({ type: 'error', message: error.message })
    }
  }

  const handleLoad = savedStrategy => {
    setStrategy(savedStrategy)
    setSaveStatus(null)
  }

  const handleDelete = strategyId => {
    if (window.confirm('Are you sure you want to delete this strategy?')) {
      deleteCustomStrategy(strategyId)
      setSavedStrategies(loadCustomStrategies())
      if (strategy.id === strategyId) {
        setStrategy(createEmptyStrategy())
      }
    }
  }

  const handleExport = () => {
    const json = serializeStrategy(strategy)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${strategy.name.replace(/\s+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = event => {
    const file = event.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = e => {
      try {
        const imported = JSON.parse(e.target.result)
        imported.id = `custom_${Date.now()}` // Generate new ID
        const result = validateStrategyDefinition(imported)
        if (result.valid) {
          setStrategy(imported)
          setSaveStatus({ type: 'success', message: 'Strategy imported!' })
        } else {
          setSaveStatus({ type: 'error', message: result.errors[0] })
        }
      } catch {
        setSaveStatus({ type: 'error', message: 'Invalid strategy file' })
      }
    }
    reader.readAsText(file)
    event.target.value = '' // Reset input
  }

  const handleUseStrategy = () => {
    if (!validation.valid) return

    try {
      const compiled = compileStrategy(strategy)
      onStrategySelect?.(compiled)
      onClose?.()
    } catch (error) {
      setSaveStatus({ type: 'error', message: error.message })
    }
  }

  // Code Editor Handlers
  const handleCodeChange = useCallback(code => {
    setCodeStrategy(code)
  }, [])

  const handleCodeValidate = useCallback((_valid, _compiledStrategy, _error) => {
    // Code validation callback - could be used for UI feedback
  }, [])

  const handleCodeSave = useCallback((compiledStrategy, code) => {
    // Save code strategy to localStorage
    const savedCodeStrategies = JSON.parse(
      localStorage.getItem('northstar_code_strategies') || '[]'
    )
    const existingIndex = savedCodeStrategies.findIndex(s => s.name === compiledStrategy.name)

    const strategyToSave = {
      id: compiledStrategy.id || `code_${Date.now()}`,
      name: compiledStrategy.name,
      description: compiledStrategy.description,
      type: 'code',
      code: code,
      savedAt: new Date().toISOString(),
    }

    if (existingIndex >= 0) {
      savedCodeStrategies[existingIndex] = strategyToSave
    } else {
      savedCodeStrategies.push(strategyToSave)
    }

    localStorage.setItem('northstar_code_strategies', JSON.stringify(savedCodeStrategies))
    setSaveStatus({ type: 'success', message: `Code strategy "${compiledStrategy.name}" saved!` })
    setTimeout(() => setSaveStatus(null), 3000)
  }, [])

  const handleCodeRun = useCallback(
    (compiledStrategy, code) => {
      const result = prepareCodeStrategy(code)

      if (!result.success) {
        setSaveStatus({ type: 'error', message: result.error })
        return
      }

      onStrategySelect?.(result.strategy)
      onClose?.()
    },
    [onStrategySelect, onClose]
  )

  return (
    <div className="strategy-builder">
      <div className="strategy-builder-header">
        <h2>Strategy Builder</h2>
        <div className="strategy-builder-actions">
          {/* Close Button */}
          <button
            className="btn btn-ghost btn-sm strategy-builder-close"
            onClick={onClose}
            title="Close Strategy Builder (Esc)"
            aria-label="Close Strategy Builder"
          >
            <X size={18} />
          </button>
          {mode === 'visual' && (
            <>
              <label className="btn btn-ghost btn-sm">
                <Upload size={14} />
                Import
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImport}
                  style={{ display: 'none' }}
                />
              </label>
              <button className="btn btn-ghost btn-sm" onClick={handleExport}>
                <Download size={14} />
                Export
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleSave}
                disabled={!validation.valid}
              >
                <Save size={14} />
                Save
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleUseStrategy}
                disabled={!validation.valid}
              >
                <Play size={14} />
                Use Strategy
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Toggle */}
      <div className="strategy-mode-toggle">
        <button
          className={`mode-btn ${mode === 'visual' ? 'active' : ''}`}
          onClick={() => setMode('visual')}
        >
          <Sliders size={14} />
          Visual Builder
        </button>
        <button
          className={`mode-btn ${mode === 'code' ? 'active' : ''}`}
          onClick={() => setMode('code')}
        >
          <Code size={14} />
          Code Editor
        </button>
      </div>

      {saveStatus && (
        <div className={`strategy-status ${saveStatus.type}`}>
          {saveStatus.type === 'success' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          {saveStatus.message}
        </div>
      )}

      {/* Code Editor Mode */}
      {mode === 'code' && (
        <div className="code-editor-mode">
          <CodeEditor
            initialCode={codeStrategy}
            onCodeChange={handleCodeChange}
            onValidate={handleCodeValidate}
            onSave={handleCodeSave}
            onRun={handleCodeRun}
          />
        </div>
      )}

      {/* Visual Builder Mode */}
      {mode === 'visual' && (
        <div className="strategy-builder-content">
          {/* Saved Strategies Sidebar */}
          <div className="saved-strategies">
            <h4>Saved Strategies</h4>
            {savedStrategies.length === 0 ? (
              <p className="text-muted">No saved strategies</p>
            ) : (
              <ul className="saved-strategies-list">
                {savedStrategies.map(s => (
                  <li key={s.id} className="saved-strategy-item">
                    <button className="saved-strategy-name" onClick={() => handleLoad(s)}>
                      {s.name}
                    </button>
                    <button className="btn-icon" onClick={() => handleDelete(s.id)} title="Delete">
                      <Trash2 size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Strategy Editor */}
          <div className="strategy-editor">
            {/* Strategy Name & Description */}
            <div className="strategy-meta">
              <div className="form-group">
                <label htmlFor="strategy-name">Strategy Name</label>
                <input
                  id="strategy-name"
                  type="text"
                  value={strategy.name}
                  onChange={e => updateStrategy({ name: e.target.value })}
                  placeholder="My Custom Strategy"
                />
              </div>
              <div className="form-group">
                <label htmlFor="strategy-description">Description</label>
                <input
                  id="strategy-description"
                  type="text"
                  value={strategy.description}
                  onChange={e => updateStrategy({ description: e.target.value })}
                  placeholder="Brief description of your strategy"
                />
              </div>
            </div>

            {/* Entry Conditions */}
            <div className="rules-section">
              <div className="rules-header">
                <h3>Entry Conditions</h3>
                <span className="text-muted">When to BUY</span>
              </div>

              <div className="conditions-list">
                {strategy.entryRules.conditions.map((condition, index) => (
                  <React.Fragment key={condition.id || index}>
                    <ConditionBlock
                      condition={condition}
                      onChange={updated => updateEntryCondition(index, updated)}
                      onRemove={() => removeEntryCondition(index)}
                    />
                    {index < strategy.entryRules.conditions.length - 1 && (
                      <LogicConnector logic={strategy.entryRules.logic} onChange={setEntryLogic} />
                    )}
                  </React.Fragment>
                ))}

                <button className="add-condition-btn" onClick={addEntryCondition}>
                  <Plus size={14} />
                  Add Entry Condition
                </button>
              </div>
            </div>

            {/* Exit Conditions */}
            <div className="rules-section">
              <div className="rules-header">
                <h3>Exit Conditions</h3>
                <span className="text-muted">When to SELL</span>
              </div>

              <div className="conditions-list">
                {strategy.exitRules.conditions.map((condition, index) => (
                  <React.Fragment key={condition.id || index}>
                    <ConditionBlock
                      condition={condition}
                      onChange={updated => updateExitCondition(index, updated)}
                      onRemove={() => removeExitCondition(index)}
                    />
                    {index < strategy.exitRules.conditions.length - 1 && (
                      <LogicConnector logic={strategy.exitRules.logic} onChange={setExitLogic} />
                    )}
                  </React.Fragment>
                ))}

                <button className="add-condition-btn" onClick={addExitCondition}>
                  <Plus size={14} />
                  Add Exit Condition
                </button>
              </div>
            </div>

            {/* Position Sizing */}
            <div className="rules-section">
              <div className="rules-header">
                <h3>Position Sizing</h3>
                <span className="text-muted">How much to invest</span>
              </div>

              <div className="position-sizing-config">
                <div className="form-group">
                  <label htmlFor="position-sizing-method">Method</label>
                  <select
                    id="position-sizing-method"
                    value={strategy.positionSizing?.type || 'fixed_percent'}
                    onChange={e =>
                      updateStrategy({
                        positionSizing: {
                          type: e.target.value,
                          params: { percentage: 95 },
                        },
                      })
                    }
                  >
                    {Object.entries(POSITION_SIZING_CONFIG).map(([key, config]) => (
                      <option key={key} value={key}>
                        {config.name}
                      </option>
                    ))}
                  </select>
                </div>

                {strategy.positionSizing?.type === 'fixed_percent' && (
                  <div className="form-group">
                    <label htmlFor="portfolio-percentage">Portfolio %</label>
                    <input
                      id="portfolio-percentage"
                      type="number"
                      min="1"
                      max="100"
                      value={strategy.positionSizing?.params?.percentage || 95}
                      onChange={e =>
                        updateStrategy({
                          positionSizing: {
                            ...strategy.positionSizing,
                            params: {
                              ...strategy.positionSizing.params,
                              percentage: Number(e.target.value),
                            },
                          },
                        })
                      }
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Validation Errors */}
            {!validation.valid && (
              <div className="validation-errors">
                <AlertCircle size={14} />
                <div>
                  <strong>Please fix the following:</strong>
                  <ul>
                    {validation.errors.map((error, i) => (
                      <li key={i}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
