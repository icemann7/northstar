/**
 * useNews Hook
 * React hook for fetching and managing news data
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchNews, refreshNews, getActiveNewsProviders, fetchSymbolNews } from '../services/news'

/**
 * Hook for fetching news with automatic refresh
 *
 * @param {Object} options - Hook options
 * @param {string} options.category - News category filter
 * @param {number} options.limit - Max articles to fetch
 * @param {number} options.refreshInterval - Auto-refresh interval in ms (0 to disable)
 * @returns {Object} { news, isLoading, error, refresh, providers, hasProviders }
 */
export function useNews(options = {}) {
  const {
    category = 'all',
    limit = 30,
    refreshInterval = 5 * 60 * 1000, // 5 minutes default
  } = options

  const [news, setNews] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [providers, setProviders] = useState([])

  const mountedRef = useRef(true)
  const intervalRef = useRef(null)

  // Reset mountedRef on mount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // Fetch news data
  const loadNews = useCallback(
    async (forceRefresh = false) => {
      try {
        setIsLoading(true)
        setError(null)

        // Debug: console.log('[useNews] Loading news...', { category, limit, forceRefresh })

        const data = forceRefresh
          ? await refreshNews({ category, limit })
          : await fetchNews({ category, limit })

        // Debug: console.log('[useNews] Received data:', { count: data?.length, isArray: Array.isArray(data), sample: data?.[0] })

        if (mountedRef.current) {
          setNews(data || [])
          setProviders(getActiveNewsProviders())
        }
      } catch (err) {
        if (mountedRef.current) {
          setError(err.message)
          console.error('[useNews] Error:', err)
        }
      } finally {
        if (mountedRef.current) {
          // Debug: console.log('[useNews] Setting isLoading to false')
          setIsLoading(false)
        }
      }
    },
    [category, limit]
  )

  // Manual refresh function
  const refresh = useCallback(() => {
    return loadNews(true)
  }, [loadNews])

  // Initial load and category changes
  useEffect(() => {
    loadNews()
  }, [loadNews])

  // Auto-refresh interval
  useEffect(() => {
    if (refreshInterval > 0) {
      intervalRef.current = setInterval(() => {
        loadNews(true)
      }, refreshInterval)

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
        }
      }
    }
  }, [refreshInterval, loadNews])

  return {
    news,
    isLoading,
    error,
    refresh,
    providers,
    hasProviders: providers.length > 0,
  }
}

/**
 * Hook for fetching symbol-specific news
 *
 * @param {string} symbol - Stock or crypto symbol
 * @param {Object} options - Hook options
 * @returns {Object} { news, isLoading, error, refresh }
 */
export function useSymbolNews(symbol, options = {}) {
  const { limit = 10 } = options

  const [news, setNews] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const mountedRef = useRef(true)

  const loadNews = useCallback(async () => {
    if (!symbol) {
      setNews([])
      setIsLoading(false)
      return
    }

    try {
      setIsLoading(true)
      setError(null)

      const data = await fetchSymbolNews(symbol, { limit })

      if (mountedRef.current) {
        setNews(data)
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err.message)
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false)
      }
    }
  }, [symbol, limit])

  useEffect(() => {
    loadNews()
  }, [loadNews])

  useEffect(() => {
    return () => {
      mountedRef.current = false
    }
  }, [])

  return {
    news,
    isLoading,
    error,
    refresh: loadNews,
  }
}

export default useNews
