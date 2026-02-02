import { useState, useCallback, useRef, useEffect, lazy, Suspense } from 'react'
import { validateStrategyCode } from '../../services/backtest/codeStrategyRunner'
import {
  validatePythonCode,
  PYTHON_TEMPLATES,
  initializePyodide,
  isPythonReady,
  getPythonStatus
} from '../../services/backtest/pythonRunner'
import {
  Play,
  Save,
  Upload,
  Download,
  AlertTriangle,
  CheckCircle,
  Info,
  Code,
  BookOpen,
  Copy,
  RotateCcw,
  Maximize2,
  Minimize2,
  Loader2,
  FileCode,
  FileCode2
} from 'lucide-react'

// Lazy load Monaco Editor - only loads when CodeEditor component renders
const Editor = lazy(() => import('@monaco-editor/react'))

// Monaco Editor loading skeleton
function EditorSkeleton({ height }) {
  return (
    <div
      className="editor-skeleton"
      style={{
        height: height || '400px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#1e1e1e',
        borderRadius: 'var(--radius-md)',
        color: 'var(--text-secondary)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Loader2 className="spin" size={20} />
        <span>Loading code editor...</span>
      </div>
    </div>
  )
}

// Strategy API type definitions for IntelliSense
const STRATEGY_TYPE_DEFS = `
interface Bar {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface Indicators {
  sma20: number;
  sma50: number;
  sma200: number;
  ema12: number;
  ema26: number;
  rsi14: number;
  macd: number;
  macdSignal: number;
  macdHistogram: number;
  bollingerUpper: number;
  bollingerMiddle: number;
  bollingerLower: number;
  atr14: number;
  adx14: number;
  obv: number;
  vwap: number;
  stochK: number;
  stochD: number;
  cci: number;
  williamsR: number;
}

interface Position {
  symbol: string;
  shares: number;
  avgCost: number;
  currentPrice: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
}

interface Context {
  state: Record<string, any>;
  cash: number;
  equity: number;
  initialCapital: number;
  positions: Map<string, Position>;
}

interface TradeSignal {
  action: 'buy' | 'sell' | 'short' | 'cover' | 'hold';
  size?: string | number;  // '10%', '50%', 'all', or specific quantity
  type?: 'market' | 'limit' | 'stop' | 'stop_limit';
  limitPrice?: number;
  stopPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  trailingStop?: number;
}

interface Strategy {
  name: string;
  description?: string;
  onInit?: (context: Context) => void;
  onBar: (bar: Bar, indicators: Indicators, position: Position | null, context: Context) => TradeSignal | null;
  onEnd?: (context: Context, results: any) => void;
}
`

// Strategy templates
export const STRATEGY_TEMPLATES = {
  blank: {
    name: 'Blank Strategy',
    description: 'Start from scratch',
    code: `// Custom Trading Strategy
// Available: bar (OHLCV), indicators, position, context

const strategy = {
  name: 'My Custom Strategy',
  description: 'Describe your strategy here',

  // Called once at backtest start (optional)
  onInit(context) {
    // Initialize custom state
    context.state.tradeCount = 0
  },

  // Called for each bar - return a signal or null
  onBar(bar, indicators, position, context) {
    const { close, high, low, open, volume, date } = bar
    const { sma20, sma50, rsi14, macd, atr14 } = indicators

    // Your strategy logic here
    // Return { action: 'buy', size: '10%' } to buy
    // Return { action: 'sell', size: 'all' } to sell
    // Return null or { action: 'hold' } to do nothing

    return null
  },

  // Called at backtest end (optional)
  onEnd(context, results) {
    console.log('Strategy completed:', results.totalReturn)
  }
}

// Export the strategy
strategy
`
  },
  rsiMomentum: {
    name: 'RSI Momentum',
    description: 'Buy oversold, sell overbought',
    code: `// RSI Momentum Strategy
// Buy when RSI drops below 30 (oversold)
// Sell when RSI rises above 70 (overbought)

const strategy = {
  name: 'RSI Momentum',
  description: 'Buy oversold conditions, sell overbought conditions',

  onInit(context) {
    context.state.lastRSI = null
  },

  onBar(bar, indicators, position, context) {
    const { rsi14 } = indicators
    const lastRSI = context.state.lastRSI
    context.state.lastRSI = rsi14

    // Skip if we don't have previous RSI
    if (lastRSI === null) return null

    // Buy signal: RSI crosses below 30
    if (!position && rsi14 < 30 && lastRSI >= 30) {
      return {
        action: 'buy',
        size: '95%',
        stopLoss: bar.close * 0.95,  // 5% stop loss
        takeProfit: bar.close * 1.10  // 10% take profit
      }
    }

    // Sell signal: RSI crosses above 70
    if (position && position.shares > 0 && rsi14 > 70 && lastRSI <= 70) {
      return { action: 'sell', size: 'all' }
    }

    return null
  }
}

strategy
`
  },
  maCrossover: {
    name: 'MA Crossover',
    description: '50/200 day moving average crossover',
    code: `// Moving Average Crossover Strategy
// Buy when fast MA crosses above slow MA (golden cross)
// Sell when fast MA crosses below slow MA (death cross)

const strategy = {
  name: 'MA Crossover',
  description: '50/200 day moving average crossover',

  onInit(context) {
    context.state.prevFast = null
    context.state.prevSlow = null
  },

  onBar(bar, indicators, position, context) {
    const fastMA = indicators.sma50
    const slowMA = indicators.sma200

    const prevFast = context.state.prevFast
    const prevSlow = context.state.prevSlow

    context.state.prevFast = fastMA
    context.state.prevSlow = slowMA

    // Skip until we have previous values
    if (prevFast === null || prevSlow === null) return null

    // Golden Cross: fast crosses above slow
    if (!position && prevFast <= prevSlow && fastMA > slowMA) {
      return {
        action: 'buy',
        size: '95%',
        type: 'market'
      }
    }

    // Death Cross: fast crosses below slow
    if (position && position.shares > 0 && prevFast >= prevSlow && fastMA < slowMA) {
      return { action: 'sell', size: 'all' }
    }

    return null
  }
}

strategy
`
  },
  bollingerBands: {
    name: 'Bollinger Bands',
    description: 'Mean reversion using Bollinger Bands',
    code: `// Bollinger Bands Mean Reversion Strategy
// Buy when price touches lower band (oversold)
// Sell when price touches upper band (overbought)

const strategy = {
  name: 'Bollinger Bands',
  description: 'Mean reversion using Bollinger Bands',

  onBar(bar, indicators, position, context) {
    const { close } = bar
    const { bollingerUpper, bollingerMiddle, bollingerLower } = indicators

    // Buy when price drops to lower band
    if (!position && close <= bollingerLower) {
      return {
        action: 'buy',
        size: '90%',
        stopLoss: bollingerLower * 0.98,  // 2% below lower band
        takeProfit: bollingerMiddle  // Target the middle band
      }
    }

    // Sell when price rises to upper band
    if (position && position.shares > 0 && close >= bollingerUpper) {
      return { action: 'sell', size: 'all' }
    }

    // Also sell if price returns to middle band with profit
    if (position && position.shares > 0 && close >= bollingerMiddle && position.unrealizedPnLPercent > 2) {
      return { action: 'sell', size: 'all' }
    }

    return null
  }
}

strategy
`
  },
  macdDivergence: {
    name: 'MACD Strategy',
    description: 'Trade MACD histogram crossovers',
    code: `// MACD Histogram Strategy
// Buy when histogram turns positive (bullish momentum)
// Sell when histogram turns negative (bearish momentum)

const strategy = {
  name: 'MACD Strategy',
  description: 'Trade MACD histogram crossovers',

  onInit(context) {
    context.state.prevHistogram = null
  },

  onBar(bar, indicators, position, context) {
    const { macdHistogram, macd, macdSignal } = indicators
    const prevHistogram = context.state.prevHistogram
    context.state.prevHistogram = macdHistogram

    if (prevHistogram === null) return null

    // Buy when histogram crosses above zero
    if (!position && prevHistogram <= 0 && macdHistogram > 0) {
      return {
        action: 'buy',
        size: '90%',
        trailingStop: 5  // 5% trailing stop
      }
    }

    // Sell when histogram crosses below zero
    if (position && position.shares > 0 && prevHistogram >= 0 && macdHistogram < 0) {
      return { action: 'sell', size: 'all' }
    }

    return null
  }
}

strategy
`
  },
  trendFollowing: {
    name: 'Trend Following',
    description: 'Follow trends with ATR-based stops',
    code: `// Trend Following Strategy
// Enter in direction of trend, use ATR for position sizing and stops

const strategy = {
  name: 'Trend Following',
  description: 'Follow trends with ATR-based stops',

  onInit(context) {
    context.state.entryPrice = null
    context.state.stopPrice = null
  },

  onBar(bar, indicators, position, context) {
    const { close, high, low } = bar
    const { sma50, sma200, atr14, adx14 } = indicators

    // Only trade when there's a clear trend (ADX > 25)
    const isTrending = adx14 > 25
    const isUptrend = sma50 > sma200
    const isDowntrend = sma50 < sma200

    // Update trailing stop for existing position
    if (position && position.shares > 0 && context.state.stopPrice) {
      const newStop = close - (atr14 * 2)
      if (newStop > context.state.stopPrice) {
        context.state.stopPrice = newStop
      }

      // Check if stop hit
      if (low <= context.state.stopPrice) {
        context.state.entryPrice = null
        context.state.stopPrice = null
        return { action: 'sell', size: 'all' }
      }
    }

    // Entry: Buy in uptrend when trending
    if (!position && isTrending && isUptrend) {
      context.state.entryPrice = close
      context.state.stopPrice = close - (atr14 * 2)
      return {
        action: 'buy',
        size: '90%'
      }
    }

    // Exit on trend reversal
    if (position && position.shares > 0 && isDowntrend) {
      context.state.entryPrice = null
      context.state.stopPrice = null
      return { action: 'sell', size: 'all' }
    }

    return null
  }
}

strategy
`
  }
}

/**
 * Code Editor Component for writing JavaScript or Python trading strategies
 */
export default function CodeEditor({
  initialCode = '',
  initialLanguage = 'javascript',
  onCodeChange,
  onValidate,
  onSave,
  onRun,
  readOnly = false
}) {
  const [language, setLanguage] = useState(initialLanguage)
  const [code, setCode] = useState(initialCode || STRATEGY_TEMPLATES.blank.code)
  const [validationResult, setValidationResult] = useState(null)
  const [showApiDocs, setShowApiDocs] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [pythonStatus, setPythonStatus] = useState({ status: 'unloaded', message: '' })
  const [pythonLoading, setPythonLoading] = useState(false)
  const editorRef = useRef(null)
  const monacoRef = useRef(null)

  // Get templates based on language
  const currentTemplates = language === 'python' ? PYTHON_TEMPLATES : STRATEGY_TEMPLATES

  // Check Python status periodically when Python is selected
  useEffect(() => {
    if (language === 'python') {
      const checkStatus = () => setPythonStatus(getPythonStatus())
      checkStatus()
      const interval = setInterval(checkStatus, 1000)
      return () => clearInterval(interval)
    }
  }, [language])

  // Switch language handler
  const handleLanguageSwitch = useCallback(async (newLang) => {
    if (newLang === language) return

    setLanguage(newLang)
    setValidationResult(null)

    // Load default template for new language
    const templates = newLang === 'python' ? PYTHON_TEMPLATES : STRATEGY_TEMPLATES
    setCode(templates.blank.code)
    onCodeChange?.(templates.blank.code, newLang)

    // Pre-load Python runtime when switching to Python
    if (newLang === 'python' && !isPythonReady()) {
      setPythonLoading(true)
      try {
        await initializePyodide((progress) => {
          setPythonStatus({ status: 'loading', message: `Loading Python... ${progress}%` })
        })
        setPythonStatus({ status: 'ready', message: 'Python ready' })
      } catch (err) {
        setPythonStatus({ status: 'error', message: err.message })
      }
      setPythonLoading(false)
    }
  }, [language, onCodeChange])

  // Handle editor mount
  const handleEditorDidMount = useCallback((editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco

    // Configure JavaScript defaults for IntelliSense
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false
    })

    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ES2020,
      allowNonTsExtensions: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      module: monaco.languages.typescript.ModuleKind.CommonJS,
      noEmit: true,
      esModuleInterop: true
    })

    // Add strategy type definitions for IntelliSense
    monaco.languages.typescript.javascriptDefaults.addExtraLib(
      STRATEGY_TYPE_DEFS,
      'strategy-types.d.ts'
    )

    // Focus editor
    editor.focus()
  }, [])

  // Handle code change
  const handleCodeChange = useCallback((newCode) => {
    setCode(newCode)
    setValidationResult(null) // Clear validation on edit
    onCodeChange?.(newCode, language)
  }, [onCodeChange, language])

  // Validate strategy code using secure Web Worker sandbox
  const validateStrategy = useCallback(async () => {
    try {
      // Use appropriate validator based on language
      const result = language === 'python'
        ? await validatePythonCode(code)
        : await validateStrategyCode(code)

      if (!result.valid) {
        setValidationResult({
          valid: false,
          message: result.error,
          line: result.line
        })

        onValidate?.(false, null, result.error, language)
        return { valid: false, error: result.error }
      }

      setValidationResult({
        valid: true,
        message: `Strategy "${result.name}" is valid`,
        strategy: { name: result.name, description: result.description }
      })

      onValidate?.(true, { name: result.name, description: result.description }, null, language)
      return { valid: true, strategy: { name: result.name } }

    } catch (error) {
      const errorMessage = error.message || 'Unknown error'
      setValidationResult({
        valid: false,
        message: errorMessage,
        line: null
      })

      onValidate?.(false, null, errorMessage)
      return { valid: false, error: errorMessage }
    }
  }, [code, language, onValidate])

  // Extract line number from error if possible
  const extractLineNumber = (error) => {
    const match = error.stack?.match(/<anonymous>:(\d+):/)
    return match ? parseInt(match[1], 10) - 1 : null // Adjust for wrapper
  }

  // Load template
  const loadTemplate = useCallback((templateKey) => {
    const template = currentTemplates[templateKey]
    if (template) {
      setCode(template.code)
      setValidationResult(null)
      setShowTemplates(false)
      onCodeChange?.(template.code, language)
    }
  }, [currentTemplates, language, onCodeChange])

  // Copy code to clipboard
  const copyToClipboard = useCallback(() => {
    navigator.clipboard.writeText(code)
  }, [code])

  // Reset to blank template
  const resetCode = useCallback(() => {
    setCode(currentTemplates.blank.code)
    setValidationResult(null)
    onCodeChange?.(currentTemplates.blank.code, language)
  }, [currentTemplates, language, onCodeChange])

  // Run backtest with current strategy
  const handleRun = useCallback(async () => {
    const result = await validateStrategy()
    if (result.valid && onRun) {
      onRun(result.strategy, code, language)
    }
  }, [validateStrategy, onRun, code, language])

  // Save strategy
  const handleSave = useCallback(async () => {
    const result = await validateStrategy()
    if (result.valid && onSave) {
      onSave(result.strategy, code, language)
    }
  }, [validateStrategy, onSave, code, language])

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl/Cmd + S to save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
      // Ctrl/Cmd + Enter to run
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        handleRun()
      }
      // Escape to exit fullscreen
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleSave, handleRun, isFullscreen])

  const editorHeight = isFullscreen ? 'calc(100vh - 120px)' : '400px'

  return (
    <div className={`code-editor-container ${isFullscreen ? 'fullscreen' : ''}`}>
      {/* Toolbar */}
      <div className="code-editor-toolbar">
        <div className="toolbar-left">
          {/* Language Toggle */}
          <div className="language-toggle">
            <button
              className={`lang-btn ${language === 'javascript' ? 'active' : ''}`}
              onClick={() => handleLanguageSwitch('javascript')}
              title="JavaScript"
            >
              <FileCode size={14} />
              JS
            </button>
            <button
              className={`lang-btn ${language === 'python' ? 'active' : ''}`}
              onClick={() => handleLanguageSwitch('python')}
              title="Python (Pyodide)"
            >
              <FileCode2 size={14} />
              Python
              {pythonLoading && <Loader2 size={10} className="spin" />}
            </button>
          </div>
          <div className="toolbar-divider" />
          <button
            className="toolbar-btn"
            onClick={() => setShowTemplates(!showTemplates)}
            title="Load Template"
          >
            <Code size={14} />
            Templates
          </button>
          <button
            className="toolbar-btn"
            onClick={() => setShowApiDocs(!showApiDocs)}
            title="API Documentation"
          >
            <BookOpen size={14} />
            API Docs
          </button>
        </div>

        <div className="toolbar-center">
          {/* Python status indicator */}
          {language === 'python' && pythonStatus.status !== 'ready' && (
            <div className={`python-status ${pythonStatus.status}`}>
              {pythonStatus.status === 'loading' && <Loader2 size={12} className="spin" />}
              <span>{pythonStatus.message}</span>
            </div>
          )}
          {validationResult && (
            <div className={`validation-badge ${validationResult.valid ? 'valid' : 'invalid'}`}>
              {validationResult.valid ? (
                <CheckCircle size={14} />
              ) : (
                <AlertTriangle size={14} />
              )}
              <span>{validationResult.message}</span>
            </div>
          )}
        </div>

        <div className="toolbar-right">
          <button
            className="toolbar-btn"
            onClick={validateStrategy}
            title="Validate (check syntax)"
          >
            <CheckCircle size={14} />
            Validate
          </button>
          <button
            className="toolbar-btn"
            onClick={copyToClipboard}
            title="Copy to clipboard"
          >
            <Copy size={14} />
          </button>
          <button
            className="toolbar-btn"
            onClick={resetCode}
            title="Reset to blank"
          >
            <RotateCcw size={14} />
          </button>
          <button
            className="toolbar-btn"
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          {onSave && (
            <button
              className="toolbar-btn primary"
              onClick={handleSave}
              title="Save strategy (Ctrl+S)"
            >
              <Save size={14} />
              Save
            </button>
          )}
          {onRun && (
            <button
              className="toolbar-btn success"
              onClick={handleRun}
              title="Run backtest (Ctrl+Enter)"
            >
              <Play size={14} />
              Run
            </button>
          )}
        </div>
      </div>

      {/* Templates Panel */}
      {showTemplates && (
        <div className="templates-panel">
          <h4>{language === 'python' ? 'Python' : 'JavaScript'} Strategy Templates</h4>
          <div className="templates-grid">
            {Object.entries(currentTemplates).map(([key, template]) => (
              <button
                key={key}
                className="template-card"
                onClick={() => loadTemplate(key)}
              >
                <span className="template-name">{template.name}</span>
                <span className="template-desc">{template.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* API Documentation Panel */}
      {showApiDocs && (
        <div className="api-docs-panel">
          <h4>Strategy API Reference</h4>
          <div className="api-docs-content">
            <div className="api-section">
              <h5>Strategy Object</h5>
              <pre>{`const strategy = {
  name: 'My Strategy',      // Required
  description: '...',       // Optional

  onInit(context) { },      // Called once at start
  onBar(bar, indicators, position, context) { }, // Called each bar
  onEnd(context, results) { } // Called at end
}`}</pre>
            </div>

            <div className="api-section">
              <h5>Bar Object</h5>
              <pre>{`{
  date: '2024-01-15',
  open: 150.00,
  high: 152.50,
  low: 149.00,
  close: 151.25,
  volume: 1000000
}`}</pre>
            </div>

            <div className="api-section">
              <h5>Available Indicators</h5>
              <pre>{`indicators.sma20      // 20-day SMA
indicators.sma50      // 50-day SMA
indicators.sma200     // 200-day SMA
indicators.ema12      // 12-day EMA
indicators.ema26      // 26-day EMA
indicators.rsi14      // 14-day RSI
indicators.macd       // MACD line
indicators.macdSignal // MACD signal
indicators.macdHistogram
indicators.bollingerUpper
indicators.bollingerMiddle
indicators.bollingerLower
indicators.atr14      // 14-day ATR
indicators.adx14      // ADX trend strength
indicators.obv        // On Balance Volume
indicators.vwap       // Volume Weighted Avg Price`}</pre>
            </div>

            <div className="api-section">
              <h5>Trade Signal Return</h5>
              <pre>{`return {
  action: 'buy',        // 'buy', 'sell', 'short', 'cover', 'hold'
  size: '10%',          // '10%', '50%', 'all', or number
  type: 'market',       // 'market', 'limit', 'stop'
  limitPrice: 150.00,   // For limit orders
  stopLoss: 145.00,     // Stop loss price
  takeProfit: 165.00,   // Take profit price
  trailingStop: 5       // Trailing stop percentage
}`}</pre>
            </div>

            <div className="api-section">
              <h5>Context Object</h5>
              <pre>{`context.state         // Your custom state object
context.cash          // Available cash
context.equity        // Total portfolio value
context.initialCapital
context.positions     // Map of current positions`}</pre>
            </div>
          </div>
        </div>
      )}

      {/* Monaco Editor with Suspense */}
      <div className="editor-wrapper">
        <Suspense fallback={<EditorSkeleton height={editorHeight} />}>
          <Editor
            height={editorHeight}
            language={language}
            value={code}
            onChange={handleCodeChange}
            onMount={handleEditorDidMount}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              lineNumbers: 'on',
              roundedSelection: false,
              scrollBeyondLastLine: false,
              readOnly: readOnly,
              automaticLayout: true,
              tabSize: language === 'python' ? 4 : 2,
              wordWrap: 'on',
              folding: true,
              bracketPairColorization: { enabled: true },
              suggest: {
                showKeywords: true,
                showSnippets: true
              }
            }}
          />
        </Suspense>
      </div>

      {/* Status Bar */}
      <div className="editor-status-bar">
        <span className="status-hint">
          <Info size={12} />
          Press Ctrl+S to save, Ctrl+Enter to run
        </span>
        <span className={`status-language ${language}`}>
          {language === 'python' ? 'Python (Pyodide)' : 'JavaScript'}
        </span>
      </div>
    </div>
  )
}
