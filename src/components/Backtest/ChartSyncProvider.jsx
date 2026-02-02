import { createContext, useContext, useState, useCallback, useMemo } from 'react'

/**
 * Chart Sync Context
 * Provides crosshair synchronization between multiple charts
 */
const ChartSyncContext = createContext(null)

export function useChartSync() {
  const context = useContext(ChartSyncContext)
  if (!context) {
    throw new Error('useChartSync must be used within a ChartSyncProvider')
  }
  return context
}

/**
 * ChartSyncProvider Component
 * Wraps chart components to enable crosshair synchronization
 */
export function ChartSyncProvider({ children }) {
  const [syncedTime, setSyncedTime] = useState(null)
  const [syncedIndex, setSyncedIndex] = useState(null)
  const [activeChart, setActiveChart] = useState(null)

  // Called when any chart's crosshair moves
  const handleCrosshairMove = useCallback((chartId, time, index) => {
    setActiveChart(chartId)
    setSyncedTime(time)
    setSyncedIndex(index)
  }, [])

  // Called when crosshair leaves a chart
  const handleCrosshairLeave = useCallback((chartId) => {
    if (activeChart === chartId) {
      setSyncedTime(null)
      setSyncedIndex(null)
      setActiveChart(null)
    }
  }, [activeChart])

  // Get sync data for a specific chart
  const getSyncData = useCallback((chartId) => {
    // Don't sync to the chart that triggered the move
    if (activeChart === chartId) {
      return { time: null, index: null }
    }
    return { time: syncedTime, index: syncedIndex }
  }, [activeChart, syncedTime, syncedIndex])

  const value = useMemo(() => ({
    syncedTime,
    syncedIndex,
    activeChart,
    handleCrosshairMove,
    handleCrosshairLeave,
    getSyncData
  }), [syncedTime, syncedIndex, activeChart, handleCrosshairMove, handleCrosshairLeave, getSyncData])

  return (
    <ChartSyncContext.Provider value={value}>
      {children}
    </ChartSyncContext.Provider>
  )
}

/**
 * Hook for syncing a chart with the provider
 * Returns handlers and sync state for a specific chart
 */
export function useSyncedChart(chartId) {
  const { handleCrosshairMove, handleCrosshairLeave, getSyncData } = useChartSync()

  const onCrosshairMove = useCallback((time, index) => {
    handleCrosshairMove(chartId, time, index)
  }, [chartId, handleCrosshairMove])

  const onCrosshairLeave = useCallback(() => {
    handleCrosshairLeave(chartId)
  }, [chartId, handleCrosshairLeave])

  const syncData = getSyncData(chartId)

  return {
    onCrosshairMove,
    onCrosshairLeave,
    syncedTime: syncData.time,
    syncedIndex: syncData.index
  }
}

export default ChartSyncProvider
