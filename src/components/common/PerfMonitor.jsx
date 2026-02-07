import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * PerfMonitor - Development-only performance overlay
 * Shows FPS, memory usage, and render timing
 * Only renders in development mode (tree-shaken in production)
 */
export default function PerfMonitor() {
  // Only render in development
  if (import.meta.env.PROD) return null

  return <PerfMonitorInner />
}

function PerfMonitorInner() {
  const [visible, setVisible] = useState(false)
  const [stats, setStats] = useState({ fps: 0, memory: 0, renders: 0 })
  const frameCountRef = useRef(0)
  const lastTimeRef = useRef(performance.now())
  const rafRef = useRef(null)

  const measure = useCallback(() => {
    frameCountRef.current++
    const now = performance.now()
    const delta = now - lastTimeRef.current

    if (delta >= 1000) {
      const fps = Math.round((frameCountRef.current * 1000) / delta)
      const memory = performance.memory
        ? Math.round(performance.memory.usedJSHeapSize / 1048576)
        : null

      setStats(prev => ({ ...prev, fps, memory }))
      frameCountRef.current = 0
      lastTimeRef.current = now
    }

    rafRef.current = requestAnimationFrame(measure)
  }, [])

  useEffect(() => {
    if (!visible) return
    rafRef.current = requestAnimationFrame(measure)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [visible, measure])

  // Toggle with Ctrl+Shift+P
  useEffect(() => {
    const handler = e => {
      if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        e.preventDefault()
        setVisible(v => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  if (!visible) return null

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 8,
        right: 8,
        background: 'rgba(0, 0, 0, 0.85)',
        color: '#e6edf3',
        padding: '8px 12px',
        borderRadius: 6,
        fontSize: 11,
        fontFamily: 'monospace',
        zIndex: 99999,
        lineHeight: 1.6,
        border: '1px solid rgba(255,255,255,0.1)',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
      aria-hidden="true"
    >
      <div style={{ color: stats.fps >= 55 ? '#3fb950' : stats.fps >= 30 ? '#d29922' : '#f85149' }}>
        FPS: {stats.fps}
      </div>
      {stats.memory !== null && (
        <div style={{ color: stats.memory > 200 ? '#f85149' : '#8b949e' }}>
          MEM: {stats.memory} MB
        </div>
      )}
      <div style={{ color: '#6e7681', fontSize: 9 }}>Ctrl+Shift+P to toggle</div>
    </div>
  )
}
