import { useState, useEffect, useCallback, useRef } from 'react'
import DOMPurify from 'dompurify'
import {
  Plus,
  Play,
  Download,
  Upload,
  Trash2,
  ChevronUp,
  ChevronDown,
  Code,
  FileText,
  Terminal,
  Loader2,
  Check,
  X,
  BarChart3,
  Table,
  Sparkles,
  BookOpen,
  Clock,
  FileCode2,
} from 'lucide-react'

// Pyodide singleton management
let pyodideInstance = null
let pyodideLoading = false
let pyodideLoadPromise = null

/**
 * Load Pyodide with required packages
 */
async function loadPyodideInstance() {
  if (pyodideInstance) return pyodideInstance

  if (pyodideLoading && pyodideLoadPromise) {
    return pyodideLoadPromise
  }

  pyodideLoading = true

  pyodideLoadPromise = (async () => {
    // Load Pyodide from CDN
    if (!window.loadPyodide) {
      const script = document.createElement('script')
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/pyodide.js'
      document.head.appendChild(script)
      await new Promise((resolve, reject) => {
        script.onload = resolve
        script.onerror = reject
      })
    }

    // Initialize Pyodide
    pyodideInstance = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/',
    })

    // Pre-load common packages for data analysis
    await pyodideInstance.loadPackage(['numpy', 'pandas', 'micropip'])

    // Set up matplotlib alternative for plotting
    await pyodideInstance.runPythonAsync(`
import micropip
await micropip.install('plotly')
import json
import numpy as np
import pandas as pd

# Helper to convert matplotlib-style plots to JSON for rendering
def _to_plotly_json(fig):
    return fig.to_json()

# Create a simple charting helper
class Chart:
    @staticmethod
    def line(x, y, title="", xlabel="", ylabel=""):
        import plotly.graph_objects as go
        fig = go.Figure(data=go.Scatter(x=list(x), y=list(y), mode='lines'))
        fig.update_layout(title=title, xaxis_title=xlabel, yaxis_title=ylabel,
                         template='plotly_dark')
        return {'type': 'chart', 'data': json.loads(fig.to_json())}

    @staticmethod
    def bar(x, y, title="", xlabel="", ylabel=""):
        import plotly.graph_objects as go
        fig = go.Figure(data=go.Bar(x=list(x), y=list(y)))
        fig.update_layout(title=title, xaxis_title=xlabel, yaxis_title=ylabel,
                         template='plotly_dark')
        return {'type': 'chart', 'data': json.loads(fig.to_json())}

    @staticmethod
    def scatter(x, y, title="", xlabel="", ylabel=""):
        import plotly.graph_objects as go
        fig = go.Figure(data=go.Scatter(x=list(x), y=list(y), mode='markers'))
        fig.update_layout(title=title, xaxis_title=xlabel, yaxis_title=ylabel,
                         template='plotly_dark')
        return {'type': 'chart', 'data': json.loads(fig.to_json())}

# DataFrame display helper
def display_df(df, max_rows=20):
    if len(df) > max_rows:
        df = df.head(max_rows)
    return {
        'type': 'table',
        'columns': list(df.columns),
        'data': df.values.tolist(),
        'truncated': len(df) > max_rows
    }
    `)

    pyodideLoading = false
    return pyodideInstance
  })()

  return pyodideLoadPromise
}

/**
 * Generate unique ID
 */
function generateId() {
  return `cell_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Default notebook structure
 */
const DEFAULT_NOTEBOOK = {
  id: generateId(),
  name: 'Untitled Notebook',
  cells: [
    {
      id: generateId(),
      type: 'markdown',
      content:
        '# Research Notebook\n\nWelcome to NORTHSTAR Research! This Jupyter-style notebook lets you run Python code for data analysis and visualization.\n\n**Available packages:** numpy, pandas, plotly\n\n**Built-in helpers:**\n- `Chart.line(x, y)` - Line chart\n- `Chart.bar(x, y)` - Bar chart  \n- `Chart.scatter(x, y)` - Scatter plot\n- `display_df(df)` - Display DataFrame as table',
      output: null,
    },
    {
      id: generateId(),
      type: 'code',
      content: `# Example: Generate sample stock data
import numpy as np
import pandas as pd

# Generate synthetic price data
np.random.seed(42)
dates = pd.date_range('2024-01-01', periods=100, freq='D')
prices = 100 * np.cumprod(1 + np.random.randn(100) * 0.02)

# Create DataFrame
df = pd.DataFrame({
    'date': dates,
    'price': prices,
    'returns': np.concatenate([[0], np.diff(prices) / prices[:-1]])
})

# Display the data
display_df(df.tail(10))`,
      output: null,
    },
    {
      id: generateId(),
      type: 'code',
      content: `# Visualize the price data
Chart.line(
    x=df['date'].astype(str).tolist(),
    y=df['price'].tolist(),
    title='Sample Stock Price',
    xlabel='Date',
    ylabel='Price ($)'
)`,
      output: null,
    },
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

/**
 * Markdown renderer (simple implementation)
 * Uses DOMPurify to sanitize output and prevent XSS attacks
 */
function renderMarkdown(content) {
  // Basic markdown rendering
  let html = content
    // Headers
    .replace(/^### (.*$)/gm, '<h3>$1</h3>')
    .replace(/^## (.*$)/gm, '<h2>$1</h2>')
    .replace(/^# (.*$)/gm, '<h1>$1</h1>')
    // Bold
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // Code blocks
    .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
    // Inline code
    .replace(/`(.*?)`/g, '<code>$1</code>')
    // Lists
    .replace(/^- (.*$)/gm, '<li>$1</li>')
    // Paragraphs
    .replace(/\n\n/g, '</p><p>')

  // Wrap in paragraph tags
  html = '<p>' + html + '</p>'

  // Wrap list items in ul
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')

  // Sanitize HTML to prevent XSS attacks
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'p', 'strong', 'em', 'pre', 'code', 'ul', 'li'],
    ALLOWED_ATTR: [],
  })
}

/**
 * NotebookCell Component
 */
function NotebookCell({
  cell,
  index,
  isActive,
  isRunning,
  onSelect,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
  onRun,
  canMoveUp,
  canMoveDown,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const textareaRef = useRef(null)

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      // Auto-resize
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [isEditing])

  const handleDoubleClick = () => {
    setIsEditing(true)
  }

  const handleBlur = () => {
    setIsEditing(false)
  }

  const handleKeyDown = e => {
    // Shift+Enter to run cell
    if (e.shiftKey && e.key === 'Enter') {
      e.preventDefault()
      onRun()
    }
    // Escape to exit editing
    if (e.key === 'Escape') {
      setIsEditing(false)
    }
  }

  const handleContentChange = e => {
    onUpdate({ ...cell, content: e.target.value })
    // Auto-resize
    e.target.style.height = 'auto'
    e.target.style.height = e.target.scrollHeight + 'px'
  }

  const renderOutput = () => {
    if (!cell.output) return null

    const { output } = cell

    if (output.error) {
      return (
        <div className="cell-output error">
          <Terminal size={14} />
          <pre>{output.error}</pre>
        </div>
      )
    }

    if (output.type === 'table') {
      return (
        <div className="cell-output table">
          <Table size={14} />
          <div className="output-table-wrapper">
            <table className="output-table">
              <thead>
                <tr>
                  <th>#</th>
                  {output.columns.map((col, i) => (
                    <th key={i}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {output.data.map((row, i) => (
                  <tr key={i}>
                    <td className="row-index">{i}</td>
                    {row.map((val, j) => (
                      <td key={j}>{typeof val === 'number' ? val.toFixed(4) : String(val)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {output.truncated && <div className="table-truncated">Showing first 20 rows...</div>}
          </div>
        </div>
      )
    }

    if (output.type === 'chart') {
      return (
        <div className="cell-output chart">
          <BarChart3 size={14} />
          <PlotlyChart data={output.data} />
        </div>
      )
    }

    // Plain text output
    return (
      <div className="cell-output text">
        <Terminal size={14} />
        <pre>{output.text || JSON.stringify(output, null, 2)}</pre>
      </div>
    )
  }

  return (
    <div
      className={`notebook-cell ${cell.type} ${isActive ? 'active' : ''} ${isRunning ? 'running' : ''}`}
      onClick={() => onSelect(cell.id)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(cell.id)
        }
      }}
      role="button"
      tabIndex={0}
    >
      {/* Cell toolbar */}
      <div className="cell-toolbar">
        <div className="cell-type-indicator">
          {cell.type === 'code' ? (
            <>
              <Code size={14} />
              <span>Python</span>
            </>
          ) : (
            <>
              <FileText size={14} />
              <span>Markdown</span>
            </>
          )}
          <span className="cell-index">[{index + 1}]</span>
        </div>

        <div className="cell-actions">
          {cell.type === 'code' && (
            <button
              className="cell-action-btn run"
              onClick={e => {
                e.stopPropagation()
                onRun()
              }}
              disabled={isRunning}
              title="Run cell (Shift+Enter)"
            >
              {isRunning ? <Loader2 size={14} className="spinning" /> : <Play size={14} />}
            </button>
          )}
          <button
            className="cell-action-btn"
            onClick={e => {
              e.stopPropagation()
              onMoveUp()
            }}
            disabled={!canMoveUp}
            title="Move up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            className="cell-action-btn"
            onClick={e => {
              e.stopPropagation()
              onMoveDown()
            }}
            disabled={!canMoveDown}
            title="Move down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            className="cell-action-btn delete"
            onClick={e => {
              e.stopPropagation()
              onDelete()
            }}
            title="Delete cell"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Cell content */}
      <div
        className="cell-content"
        onDoubleClick={handleDoubleClick}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            handleDoubleClick()
          }
        }}
        role="textbox"
        tabIndex={0}
      >
        {isEditing || (isActive && cell.type === 'code') ? (
          <textarea
            ref={textareaRef}
            className="cell-editor"
            value={cell.content}
            onChange={handleContentChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            placeholder={cell.type === 'code' ? '# Enter Python code...' : 'Enter markdown...'}
          />
        ) : cell.type === 'markdown' ? (
          <div
            className="cell-markdown"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(cell.content) }}
          />
        ) : (
          <pre className="cell-code-display">{cell.content}</pre>
        )}
      </div>

      {/* Cell output */}
      {cell.output && renderOutput()}
    </div>
  )
}

/**
 * Simple Plotly chart renderer
 */
function PlotlyChart({ data }) {
  const containerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || !data) return

    // Load Plotly if not available
    const loadPlotly = async () => {
      if (!window.Plotly) {
        const script = document.createElement('script')
        script.src = 'https://cdn.plot.ly/plotly-2.27.0.min.js'
        document.head.appendChild(script)
        await new Promise(resolve => {
          script.onload = resolve
        })
      }

      // Render chart
      window.Plotly.newPlot(
        containerRef.current,
        data.data,
        {
          ...data.layout,
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'rgba(13, 17, 23, 0.5)',
          font: { color: '#c9d1d9' },
          margin: { t: 40, r: 20, b: 40, l: 50 },
        },
        { responsive: true }
      )
    }

    loadPlotly()
  }, [data])

  return <div ref={containerRef} className="plotly-chart" />
}

/**
 * Notebook templates
 */
const NOTEBOOK_TEMPLATES = [
  {
    id: 'blank',
    name: 'Blank Notebook',
    icon: FileCode2,
    cells: [
      { type: 'markdown', content: '# New Notebook\n\nStart your research here.' },
      {
        type: 'code',
        content: '# Write your Python code here\nimport numpy as np\nimport pandas as pd',
      },
    ],
  },
  {
    id: 'stock-analysis',
    name: 'Stock Analysis',
    icon: BarChart3,
    cells: [
      {
        type: 'markdown',
        content: '# Stock Analysis Notebook\n\nAnalyze stock price data and calculate returns.',
      },
      {
        type: 'code',
        content: `import numpy as np
import pandas as pd

# Simulated stock data (replace with real data)
np.random.seed(42)
dates = pd.date_range('2024-01-01', periods=252, freq='B')
prices = 100 * np.cumprod(1 + np.random.randn(252) * 0.015)

df = pd.DataFrame({
    'date': dates,
    'close': prices
})

# Calculate returns
df['returns'] = df['close'].pct_change()
df['cum_returns'] = (1 + df['returns']).cumprod() - 1

display_df(df.tail(10))`,
      },
      {
        type: 'code',
        content: `# Plot price chart
Chart.line(
    x=df['date'].astype(str).tolist(),
    y=df['close'].tolist(),
    title='Stock Price',
    xlabel='Date',
    ylabel='Price ($)'
)`,
      },
      {
        type: 'code',
        content: `# Calculate statistics
stats = {
    'Total Return': f"{df['cum_returns'].iloc[-1]:.2%}",
    'Volatility (Annual)': f"{df['returns'].std() * np.sqrt(252):.2%}",
    'Sharpe Ratio': f"{(df['returns'].mean() / df['returns'].std()) * np.sqrt(252):.2f}",
    'Max Drawdown': f"{(df['close'] / df['close'].cummax() - 1).min():.2%}"
}

for k, v in stats.items():
    print(f"{k}: {v}")`,
      },
    ],
  },
  {
    id: 'portfolio-analysis',
    name: 'Portfolio Analysis',
    icon: Sparkles,
    cells: [
      {
        type: 'markdown',
        content: '# Portfolio Analysis\n\nAnalyze portfolio returns and risk metrics.',
      },
      {
        type: 'code',
        content: `import numpy as np
import pandas as pd

# Simulated multi-asset portfolio
np.random.seed(42)
n_days = 252
assets = ['SPY', 'QQQ', 'IWM', 'GLD', 'TLT']
weights = np.array([0.4, 0.2, 0.15, 0.15, 0.1])

# Generate correlated returns
cov_matrix = np.array([
    [1.0, 0.8, 0.7, 0.1, -0.3],
    [0.8, 1.0, 0.6, 0.05, -0.35],
    [0.7, 0.6, 1.0, 0.15, -0.25],
    [0.1, 0.05, 0.15, 1.0, 0.2],
    [-0.3, -0.35, -0.25, 0.2, 1.0]
]) * 0.0002

returns = np.random.multivariate_normal(
    np.array([0.0004, 0.0005, 0.0003, 0.0002, 0.0001]),
    cov_matrix,
    n_days
)

df = pd.DataFrame(returns, columns=assets)
df['portfolio'] = df.values @ weights

display_df(df.describe())`,
      },
      {
        type: 'code',
        content: `# Portfolio cumulative returns
cum_returns = (1 + df['portfolio']).cumprod()

Chart.line(
    x=list(range(len(cum_returns))),
    y=cum_returns.tolist(),
    title='Portfolio Cumulative Returns',
    xlabel='Days',
    ylabel='Growth of $1'
)`,
      },
    ],
  },
]

/**
 * Research Page Component
 */
export default function Research() {
  const [notebook, setNotebook] = useState(null)
  const [notebooks, setNotebooks] = useState([])
  const [activeCell, setActiveCell] = useState(null)
  const [runningCells, setRunningCells] = useState(new Set())
  const [pyodideStatus, setPyodideStatus] = useState('idle') // idle, loading, ready, error
  const [showTemplates, setShowTemplates] = useState(false)
  const [showSidebar] = useState(true)

  // Load saved notebooks on mount
  useEffect(() => {
    const saved = localStorage.getItem('northstar_notebooks')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setNotebooks(parsed)
        if (parsed.length > 0) {
          setNotebook(parsed[0])
        } else {
          setNotebook({ ...DEFAULT_NOTEBOOK, id: generateId() })
        }
      } catch {
        // Failed to load notebooks - using default
        setNotebook({ ...DEFAULT_NOTEBOOK, id: generateId() })
      }
    } else {
      setNotebook({ ...DEFAULT_NOTEBOOK, id: generateId() })
    }
  }, [])

  // Initialize Pyodide
  useEffect(() => {
    const initPyodide = async () => {
      setPyodideStatus('loading')
      try {
        await loadPyodideInstance()
        setPyodideStatus('ready')
      } catch {
        // Failed to load Pyodide
        setPyodideStatus('error')
      }
    }

    initPyodide()
  }, [])

  // Save notebooks
  const saveNotebooks = useCallback(
    updatedNotebook => {
      const updated = notebooks.map(nb => (nb.id === updatedNotebook.id ? updatedNotebook : nb))

      if (!notebooks.find(nb => nb.id === updatedNotebook.id)) {
        updated.push(updatedNotebook)
      }

      setNotebooks(updated)
      localStorage.setItem('northstar_notebooks', JSON.stringify(updated))
    },
    [notebooks]
  )

  // Update cell
  const updateCell = useCallback(
    (cellId, updates) => {
      if (!notebook) return

      const updatedCells = notebook.cells.map(cell =>
        cell.id === cellId ? { ...cell, ...updates } : cell
      )

      const updatedNotebook = {
        ...notebook,
        cells: updatedCells,
        updatedAt: new Date().toISOString(),
      }

      setNotebook(updatedNotebook)
      saveNotebooks(updatedNotebook)
    },
    [notebook, saveNotebooks]
  )

  // Run cell
  const runCell = useCallback(
    async cellId => {
      if (pyodideStatus !== 'ready') return

      const cell = notebook?.cells.find(c => c.id === cellId)
      if (!cell || cell.type !== 'code') return

      setRunningCells(prev => new Set([...prev, cellId]))

      try {
        const pyodide = await loadPyodideInstance()

        // Capture stdout
        let stdout = ''
        pyodide.setStdout({
          batched: text => {
            stdout += text
          },
        })

        // Run the code
        const result = await pyodide.runPythonAsync(cell.content)

        // Process result
        let output
        if (result !== undefined) {
          // Check if result is a special object (chart, table)
          const resultProxy = result.toJs
            ? result.toJs({ dict_converter: Object.fromEntries })
            : result

          if (resultProxy && typeof resultProxy === 'object' && resultProxy.type) {
            output = resultProxy
          } else if (stdout) {
            output = { type: 'text', text: stdout }
          } else {
            output = { type: 'text', text: String(result) }
          }
        } else if (stdout) {
          output = { type: 'text', text: stdout }
        } else {
          output = { type: 'text', text: '' }
        }

        updateCell(cellId, { output })
      } catch (err) {
        updateCell(cellId, { output: { error: err.message } })
      } finally {
        setRunningCells(prev => {
          const next = new Set(prev)
          next.delete(cellId)
          return next
        })
      }
    },
    [notebook, pyodideStatus, updateCell]
  )

  // Run all cells
  const runAllCells = useCallback(async () => {
    if (!notebook) return

    for (const cell of notebook.cells) {
      if (cell.type === 'code') {
        await runCell(cell.id)
      }
    }
  }, [notebook, runCell])

  // Add cell
  const addCell = useCallback(
    (type, afterCellId = null) => {
      if (!notebook) return

      const newCell = {
        id: generateId(),
        type,
        content: type === 'code' ? '' : '',
        output: null,
      }

      let updatedCells
      if (afterCellId) {
        const index = notebook.cells.findIndex(c => c.id === afterCellId)
        updatedCells = [
          ...notebook.cells.slice(0, index + 1),
          newCell,
          ...notebook.cells.slice(index + 1),
        ]
      } else {
        updatedCells = [...notebook.cells, newCell]
      }

      const updatedNotebook = {
        ...notebook,
        cells: updatedCells,
        updatedAt: new Date().toISOString(),
      }

      setNotebook(updatedNotebook)
      saveNotebooks(updatedNotebook)
      setActiveCell(newCell.id)
    },
    [notebook, saveNotebooks]
  )

  // Delete cell
  const deleteCell = useCallback(
    cellId => {
      if (!notebook || notebook.cells.length <= 1) return

      const updatedCells = notebook.cells.filter(c => c.id !== cellId)
      const updatedNotebook = {
        ...notebook,
        cells: updatedCells,
        updatedAt: new Date().toISOString(),
      }

      setNotebook(updatedNotebook)
      saveNotebooks(updatedNotebook)

      if (activeCell === cellId) {
        setActiveCell(updatedCells[0]?.id || null)
      }
    },
    [notebook, activeCell, saveNotebooks]
  )

  // Move cell
  const moveCell = useCallback(
    (cellId, direction) => {
      if (!notebook) return

      const index = notebook.cells.findIndex(c => c.id === cellId)
      const newIndex = direction === 'up' ? index - 1 : index + 1

      if (newIndex < 0 || newIndex >= notebook.cells.length) return

      const updatedCells = [...notebook.cells]
      const [cell] = updatedCells.splice(index, 1)
      updatedCells.splice(newIndex, 0, cell)

      const updatedNotebook = {
        ...notebook,
        cells: updatedCells,
        updatedAt: new Date().toISOString(),
      }

      setNotebook(updatedNotebook)
      saveNotebooks(updatedNotebook)
    },
    [notebook, saveNotebooks]
  )

  // Create new notebook
  const createNotebook = useCallback(
    (template = null) => {
      const newNotebook = {
        id: generateId(),
        name: template
          ? `${template.name} - ${new Date().toLocaleDateString()}`
          : 'Untitled Notebook',
        cells: template
          ? template.cells.map(c => ({
              ...c,
              id: generateId(),
              output: null,
            }))
          : [
              { id: generateId(), type: 'markdown', content: '# New Notebook', output: null },
              { id: generateId(), type: 'code', content: '', output: null },
            ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      setNotebook(newNotebook)
      setNotebooks(prev => [...prev, newNotebook])
      localStorage.setItem('northstar_notebooks', JSON.stringify([...notebooks, newNotebook]))
      setShowTemplates(false)
    },
    [notebooks]
  )

  // Delete notebook
  const deleteNotebook = useCallback(
    notebookId => {
      const updated = notebooks.filter(nb => nb.id !== notebookId)
      setNotebooks(updated)
      localStorage.setItem('northstar_notebooks', JSON.stringify(updated))

      if (notebook?.id === notebookId) {
        if (updated.length > 0) {
          setNotebook(updated[0])
        } else {
          createNotebook()
        }
      }
    },
    [notebook, notebooks, createNotebook]
  )

  // Export notebook
  const exportNotebook = useCallback(() => {
    if (!notebook) return

    const blob = new Blob([JSON.stringify(notebook, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${notebook.name.replace(/\s+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [notebook])

  // Import notebook
  const importNotebook = useCallback(
    event => {
      const file = event.target.files?.[0]
      if (!file) return

      const reader = new FileReader()
      reader.onload = e => {
        try {
          const imported = JSON.parse(e.target.result)
          imported.id = generateId()
          imported.updatedAt = new Date().toISOString()

          setNotebook(imported)
          setNotebooks(prev => [...prev, imported])
          localStorage.setItem('northstar_notebooks', JSON.stringify([...notebooks, imported]))
        } catch {
          // Failed to import notebook - silently ignore
        }
      }
      reader.readAsText(file)
    },
    [notebooks]
  )

  // Rename notebook
  const renameNotebook = useCallback(
    newName => {
      if (!notebook) return

      const updatedNotebook = {
        ...notebook,
        name: newName,
        updatedAt: new Date().toISOString(),
      }

      setNotebook(updatedNotebook)
      saveNotebooks(updatedNotebook)
    },
    [notebook, saveNotebooks]
  )

  if (!notebook) {
    return (
      <div className="page-container research-page">
        <div className="page-loading">
          <Loader2 size={32} className="spinning" />
          <span>Loading notebooks...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container research-page">
      <h1 className="visually-hidden">Research Notebook</h1>

      {/* Header */}
      <div className="page-header">
        <div className="page-title-row">
          <BookOpen size={24} aria-hidden="true" />
          <input
            type="text"
            className="notebook-name-input"
            value={notebook.name}
            onChange={e => renameNotebook(e.target.value)}
            placeholder="Notebook name"
          />
        </div>

        <div className="page-actions">
          {/* Pyodide Status */}
          <div className={`pyodide-status ${pyodideStatus}`}>
            {pyodideStatus === 'loading' && (
              <>
                <Loader2 size={14} className="spinning" />
                <span>Loading Python...</span>
              </>
            )}
            {pyodideStatus === 'ready' && (
              <>
                <Check size={14} />
                <span>Python Ready</span>
              </>
            )}
            {pyodideStatus === 'error' && (
              <>
                <X size={14} />
                <span>Python Error</span>
              </>
            )}
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => setShowTemplates(true)}
            title="New from template"
          >
            <Sparkles size={16} />
            <span>Templates</span>
          </button>

          <button
            className="btn btn-secondary"
            onClick={runAllCells}
            disabled={pyodideStatus !== 'ready'}
            title="Run all cells"
          >
            <Play size={16} />
            <span>Run All</span>
          </button>

          <button className="btn btn-secondary" onClick={exportNotebook} title="Export notebook">
            <Download size={16} />
            <span>Export</span>
          </button>

          <label className="btn btn-secondary" title="Import notebook">
            <Upload size={16} />
            <span>Import</span>
            <input
              type="file"
              accept=".json"
              onChange={importNotebook}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      {/* Main content */}
      <div className="research-content">
        {/* Sidebar */}
        <aside className={`research-sidebar ${showSidebar ? '' : 'collapsed'}`}>
          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Notebooks</span>
              <button className="btn-icon" onClick={() => createNotebook()} title="New notebook">
                <Plus size={14} />
              </button>
            </div>

            <div className="notebook-list">
              {notebooks.map(nb => (
                <div
                  key={nb.id}
                  className={`notebook-item ${nb.id === notebook.id ? 'active' : ''}`}
                  onClick={() => setNotebook(nb)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setNotebook(nb)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <FileCode2 size={14} />
                  <span className="notebook-item-name">{nb.name}</span>
                  <button
                    className="notebook-item-delete"
                    onClick={e => {
                      e.stopPropagation()
                      deleteNotebook(nb.id)
                    }}
                    title="Delete notebook"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <Clock size={14} />
              <span>Last saved</span>
            </div>
            <div className="sidebar-info">{new Date(notebook.updatedAt).toLocaleString()}</div>
          </div>
        </aside>

        {/* Notebook cells */}
        <div className="notebook-container">
          <div className="notebook-cells">
            {notebook.cells.map((cell, index) => (
              <NotebookCell
                key={cell.id}
                cell={cell}
                index={index}
                isActive={activeCell === cell.id}
                isRunning={runningCells.has(cell.id)}
                onSelect={setActiveCell}
                onUpdate={updated => updateCell(cell.id, updated)}
                onDelete={() => deleteCell(cell.id)}
                onMoveUp={() => moveCell(cell.id, 'up')}
                onMoveDown={() => moveCell(cell.id, 'down')}
                onRun={() => runCell(cell.id)}
                canMoveUp={index > 0}
                canMoveDown={index < notebook.cells.length - 1}
              />
            ))}
          </div>

          {/* Add cell buttons */}
          <div className="add-cell-buttons">
            <button
              className="btn btn-secondary"
              onClick={() => addCell('code', notebook.cells[notebook.cells.length - 1]?.id)}
            >
              <Code size={14} />
              <span>Add Code Cell</span>
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => addCell('markdown', notebook.cells[notebook.cells.length - 1]?.id)}
            >
              <FileText size={14} />
              <span>Add Markdown Cell</span>
            </button>
          </div>
        </div>
      </div>

      {/* Templates Modal */}
      {showTemplates && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          className="modal-backdrop"
          onClick={() => setShowTemplates(false)}
          onKeyDown={e => e.key === 'Escape' && setShowTemplates(false)}
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
        >
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
          <div
            className="modal-container templates-modal"
            onClick={e => e.stopPropagation()}
            role="document"
            aria-labelledby="templates-modal-title"
          >
            <div className="modal-header">
              <h2 id="templates-modal-title">
                <Sparkles size={20} />
                Notebook Templates
              </h2>
              <button className="modal-close" onClick={() => setShowTemplates(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="templates-grid">
                {NOTEBOOK_TEMPLATES.map(template => {
                  const Icon = template.icon
                  return (
                    <button
                      key={template.id}
                      className="template-card"
                      onClick={() => createNotebook(template)}
                    >
                      <div className="template-icon">
                        <Icon size={24} />
                      </div>
                      <span className="template-name">{template.name}</span>
                      <span className="template-cells">{template.cells.length} cells</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
