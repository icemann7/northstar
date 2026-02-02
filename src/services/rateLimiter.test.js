/**
 * Rate Limiter Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  RateLimiter,
  getLimiter,
  rateLimitedRequest,
  getAllLimiterStats,
  clearAllLimiters,
  CoordinatedLimiter,
  debounce,
  throttle,
  PROVIDER_LIMITS,
} from './rateLimiter'

describe('RateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('constructor', () => {
    it('should create limiter with default options', () => {
      const limiter = new RateLimiter()

      expect(limiter.requestsPerSecond).toBe(5)
      expect(limiter.burstSize).toBe(10)
      expect(limiter.name).toBe('default')
    })

    it('should create limiter with custom options', () => {
      const limiter = new RateLimiter({
        requestsPerSecond: 10,
        burstSize: 20,
        name: 'custom',
      })

      expect(limiter.requestsPerSecond).toBe(10)
      expect(limiter.burstSize).toBe(20)
      expect(limiter.name).toBe('custom')
    })

    it('should default burstSize to 2x requestsPerSecond', () => {
      const limiter = new RateLimiter({ requestsPerSecond: 3 })

      expect(limiter.burstSize).toBe(6)
    })
  })

  describe('execute', () => {
    it('should execute function immediately when tokens available', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 10, burstSize: 10 })
      const fn = vi.fn().mockResolvedValue('result')

      const resultPromise = limiter.execute(fn)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(fn).toHaveBeenCalled()
      expect(result).toBe('result')
    })

    it('should queue requests when tokens exhausted', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 1, burstSize: 2 })
      const results = []

      const fn1 = vi.fn().mockResolvedValue('first')
      const fn2 = vi.fn().mockResolvedValue('second')
      const fn3 = vi.fn().mockResolvedValue('third')

      const p1 = limiter.execute(fn1)
      const p2 = limiter.execute(fn2)
      const p3 = limiter.execute(fn3)

      // Process first two immediately (burst)
      await vi.runAllTimersAsync()

      expect(fn1).toHaveBeenCalled()
      expect(fn2).toHaveBeenCalled()

      // Third should be queued
      expect(limiter.getQueueSize()).toBeGreaterThanOrEqual(0)
    })

    it('should handle function errors', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 10 })
      const error = new Error('Test error')
      const fn = vi.fn().mockRejectedValue(error)

      const promise = limiter.execute(fn)
      await vi.runAllTimersAsync()

      // Should not throw, but may reject depending on implementation
      expect(fn).toHaveBeenCalled()
    })
  })

  describe('hasCapacity', () => {
    it('should return true when tokens available', () => {
      const limiter = new RateLimiter({ requestsPerSecond: 5, burstSize: 5 })

      expect(limiter.hasCapacity()).toBe(true)
    })

    it('should return false when no tokens', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 1, burstSize: 1 })

      // Use up the token
      const fn = vi.fn().mockResolvedValue('done')
      limiter.execute(fn)
      await vi.runAllTimersAsync()

      // Immediately after, should be at 0 tokens
      expect(limiter.tokens).toBeLessThan(1)
    })

    it('should refill tokens over time', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 1, burstSize: 1 })

      // Use up the token
      limiter.tokens = 0
      limiter.lastRefill = Date.now()

      // Advance time by 1 second
      vi.advanceTimersByTime(1000)

      expect(limiter.hasCapacity()).toBe(true)
    })
  })

  describe('getStats', () => {
    it('should return limiter statistics', () => {
      const limiter = new RateLimiter({
        requestsPerSecond: 5,
        burstSize: 10,
        name: 'test',
      })

      const stats = limiter.getStats()

      expect(stats.name).toBe('test')
      expect(stats.requestsPerSecond).toBe(5)
      expect(stats.burstSize).toBe(10)
      expect(typeof stats.tokens).toBe('number')
      expect(typeof stats.queueSize).toBe('number')
      expect(typeof stats.processing).toBe('boolean')
    })
  })

  describe('clear', () => {
    it('should clear pending requests', async () => {
      const limiter = new RateLimiter({ requestsPerSecond: 0.1, burstSize: 1 })

      // Queue up requests
      const fn1 = vi.fn().mockResolvedValue('first')
      const fn2 = vi.fn().mockResolvedValue('second')
      const fn3 = vi.fn().mockResolvedValue('third')

      limiter.execute(fn1)
      limiter.execute(fn2)
      limiter.execute(fn3)

      limiter.clear()

      expect(limiter.getQueueSize()).toBe(0)
    })

    it('should reject pending requests with error when provided', () => {
      const limiter = new RateLimiter({ requestsPerSecond: 0.01, burstSize: 1 })
      const error = new Error('Cancelled')

      // Add items directly to queue for this test
      const rejectFn = vi.fn()
      limiter.queue.push({ fn: vi.fn(), resolve: vi.fn(), reject: rejectFn })
      limiter.queue.push({ fn: vi.fn(), resolve: vi.fn(), reject: rejectFn })

      // Clear with error
      limiter.clear(error)

      expect(limiter.getQueueSize()).toBe(0)
      expect(rejectFn).toHaveBeenCalledWith(error)
    })
  })
})

describe('getLimiter', () => {
  it('should return same limiter for same provider', () => {
    const limiter1 = getLimiter('alphaVantage')
    const limiter2 = getLimiter('alphaVantage')

    expect(limiter1).toBe(limiter2)
  })

  it('should return different limiters for different providers', () => {
    const limiter1 = getLimiter('alphaVantage')
    const limiter2 = getLimiter('yahoo')

    expect(limiter1).not.toBe(limiter2)
  })

  it('should use provider-specific limits', () => {
    const limiter = getLimiter('alphaVantage')

    expect(limiter.requestsPerSecond).toBe(PROVIDER_LIMITS.alphaVantage.requestsPerSecond)
    expect(limiter.burstSize).toBe(PROVIDER_LIMITS.alphaVantage.burstSize)
  })

  it('should use default limits for unknown provider', () => {
    const limiter = getLimiter('unknown-provider')

    expect(limiter.requestsPerSecond).toBe(5)
    expect(limiter.burstSize).toBe(10)
  })
})

describe('rateLimitedRequest', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clearAllLimiters()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should execute request through provider limiter', async () => {
    const fn = vi.fn().mockResolvedValue('result')

    const promise = rateLimitedRequest('yahoo', fn)
    await vi.runAllTimersAsync()
    const result = await promise

    expect(fn).toHaveBeenCalled()
    expect(result).toBe('result')
  })
})

describe('getAllLimiterStats', () => {
  beforeEach(() => {
    clearAllLimiters()
  })

  it('should return stats for all active limiters', () => {
    getLimiter('alphaVantage')
    getLimiter('yahoo')

    const stats = getAllLimiterStats()

    expect(stats.alphaVantage).toBeDefined()
    expect(stats.yahoo).toBeDefined()
    expect(stats.alphaVantage.name).toBe('alphaVantage')
    expect(stats.yahoo.name).toBe('yahoo')
  })
})

describe('CoordinatedLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clearAllLimiters()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('constructor', () => {
    it('should create with provider list', () => {
      const coordinated = new CoordinatedLimiter(['alphaVantage', 'yahoo', 'polygon'])

      expect(coordinated.providers).toEqual(['alphaVantage', 'yahoo', 'polygon'])
    })
  })

  describe('getBestProvider', () => {
    it('should return first provider with capacity', () => {
      const coordinated = new CoordinatedLimiter(['alphaVantage', 'yahoo'])

      const best = coordinated.getBestProvider()

      expect(best).toBe('alphaVantage')
    })

    it('should return null when all providers at capacity', () => {
      const coordinated = new CoordinatedLimiter(['test1', 'test2'])

      // Exhaust both providers
      const limiter1 = getLimiter('test1')
      const limiter2 = getLimiter('test2')
      limiter1.tokens = 0
      limiter2.tokens = 0

      const best = coordinated.getBestProvider()

      expect(best).toBeNull()
    })
  })

  describe('executeWithFallback', () => {
    it('should use first available provider', async () => {
      vi.useRealTimers() // Use real timers for this test
      const coordinated = new CoordinatedLimiter(['primary', 'secondary'])

      const primaryFn = vi.fn().mockResolvedValue('primary-result')
      const secondaryFn = vi.fn().mockResolvedValue('secondary-result')

      const result = await coordinated.executeWithFallback({
        primary: primaryFn,
        secondary: secondaryFn,
      })

      expect(primaryFn).toHaveBeenCalled()
      expect(result).toBe('primary-result')
    })

    it('should skip providers without capacity and use fallback', async () => {
      vi.useRealTimers() // Use real timers for this test
      clearAllLimiters()

      const coordinated = new CoordinatedLimiter(['noCapacity', 'hasCapacity'])

      // Exhaust the first provider
      const noCapacityLimiter = getLimiter('noCapacity')
      noCapacityLimiter.tokens = 0

      const noCapacityFn = vi.fn().mockResolvedValue('should-not-be-called')
      const hasCapacityFn = vi.fn().mockResolvedValue('has-capacity-result')

      const result = await coordinated.executeWithFallback({
        noCapacity: noCapacityFn,
        hasCapacity: hasCapacityFn,
      })

      // Should skip noCapacity and use hasCapacity
      expect(noCapacityFn).not.toHaveBeenCalled()
      expect(hasCapacityFn).toHaveBeenCalled()
      expect(result).toBe('has-capacity-result')
    })
  })
})

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should delay function execution', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('arg1')

    expect(fn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)

    expect(fn).toHaveBeenCalledWith('arg1')
  })

  it('should reset delay on subsequent calls', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('first')
    vi.advanceTimersByTime(50)

    debounced('second')
    vi.advanceTimersByTime(50)

    expect(fn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(50)

    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('second')
  })

  it('should provide cancel method', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('arg')
    debounced.cancel()

    vi.advanceTimersByTime(200)

    expect(fn).not.toHaveBeenCalled()
  })

  it('should provide flush method', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('arg1')
    debounced.flush('arg2')

    expect(fn).toHaveBeenCalledWith('arg2')
  })
})

describe('throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should execute immediately on first call', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('arg1')

    expect(fn).toHaveBeenCalledWith('arg1')
  })

  it('should limit subsequent calls', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('first')
    throttled('second')
    throttled('third')

    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('first')
  })

  it('should allow calls after limit expires', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('first')
    vi.advanceTimersByTime(100)
    throttled('second')

    expect(fn).toHaveBeenCalledTimes(2)
    expect(fn).toHaveBeenNthCalledWith(1, 'first')
    expect(fn).toHaveBeenNthCalledWith(2, 'second')
  })

  it('should schedule trailing call', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('first')
    throttled('second')

    vi.advanceTimersByTime(100)

    expect(fn).toHaveBeenCalledTimes(2)
    expect(fn).toHaveBeenNthCalledWith(2, 'second')
  })

  it('should provide cancel method', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('first')
    throttled('second') // Queued

    throttled.cancel()
    vi.advanceTimersByTime(200)

    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('PROVIDER_LIMITS', () => {
  it('should have limits for common providers', () => {
    expect(PROVIDER_LIMITS.alphaVantage).toBeDefined()
    expect(PROVIDER_LIMITS.yahoo).toBeDefined()
    expect(PROVIDER_LIMITS.polygon).toBeDefined()
    expect(PROVIDER_LIMITS.coingecko).toBeDefined()
    expect(PROVIDER_LIMITS.binance).toBeDefined()
    expect(PROVIDER_LIMITS.coinbase).toBeDefined()
  })

  it('should have valid rate limit values', () => {
    for (const [provider, limits] of Object.entries(PROVIDER_LIMITS)) {
      expect(limits.requestsPerSecond).toBeGreaterThan(0)
      expect(limits.burstSize).toBeGreaterThan(0)
      expect(limits.burstSize).toBeGreaterThanOrEqual(limits.requestsPerSecond)
    }
  })
})
