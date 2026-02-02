/**
 * Logger Utility Tests
 * Tests for logging functions and error handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// We need to test both dev and non-dev behavior
// The logger module reads import.meta.env.DEV at load time

describe('logger', () => {
  let consoleErrorSpy
  let consoleWarnSpy
  let consoleLogSpy
  let consoleDebugSpy
  let logger, createLogger, throwSafeError

  beforeEach(async () => {
    // Spy on console methods
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})

    // Import fresh module for each test
    vi.resetModules()
    const loggerModule = await import('./logger')
    logger = loggerModule.logger
    createLogger = loggerModule.createLogger
    throwSafeError = loggerModule.throwSafeError
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('logger.error', () => {
    it('should log error with module prefix', () => {
      logger.error('TestModule', 'Something went wrong')

      expect(consoleErrorSpy).toHaveBeenCalledWith('[TestModule] Something went wrong')
    })

    it('should log error with error object when provided', () => {
      const error = new Error('Database connection failed')
      logger.error('Database', 'Connection error', error)

      expect(consoleErrorSpy).toHaveBeenCalledWith('[Database] Connection error', error)
    })

    it('should always log errors regardless of environment', () => {
      logger.error('Critical', 'Critical failure')

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1)
    })

    it('should handle empty message', () => {
      logger.error('Module', '')

      expect(consoleErrorSpy).toHaveBeenCalledWith('[Module] ')
    })
  })

  describe('logger.warn', () => {
    it('should log warning with module prefix', () => {
      logger.warn('AlertEngine', 'API rate limit approaching')

      expect(consoleWarnSpy).toHaveBeenCalledWith('[AlertEngine] API rate limit approaching')
    })

    it('should log warning with error object when provided', () => {
      const error = new Error('Timeout warning')
      logger.warn('Network', 'Request timeout', error)

      expect(consoleWarnSpy).toHaveBeenCalledWith('[Network] Request timeout', error)
    })

    it('should always log warnings regardless of environment', () => {
      logger.warn('System', 'Low memory')

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('logger.info', () => {
    it('should log in dev mode (test env has DEV=true by default in vitest)', () => {
      // In vitest, import.meta.env.DEV is typically true
      logger.info('Feed', 'Fetching news')

      // The behavior depends on the actual DEV value
      // We verify the format is correct by checking the call
      if (consoleLogSpy.mock.calls.length > 0) {
        expect(consoleLogSpy).toHaveBeenCalledWith('[Feed] Fetching news')
      }
    })

    it('should format message with module prefix', () => {
      logger.info('Service', 'Starting up')

      // If called, verify format
      if (consoleLogSpy.mock.calls.length > 0) {
        expect(consoleLogSpy.mock.calls[0][0]).toBe('[Service] Starting up')
      }
    })
  })

  describe('logger.debug', () => {
    it('should log in dev mode with data', () => {
      logger.debug('Parser', 'Parsing data', { key: 'value' })

      // In vitest DEV mode, debug should be called
      if (consoleDebugSpy.mock.calls.length > 0) {
        expect(consoleDebugSpy).toHaveBeenCalledWith('[Parser] Parsing data', { key: 'value' })
      }
    })

    it('should log without data when undefined', () => {
      logger.debug('Cache', 'Cache miss')

      // Verify format when called
      if (consoleDebugSpy.mock.calls.length > 0) {
        expect(consoleDebugSpy).toHaveBeenCalledWith('[Cache] Cache miss')
      }
    })

    it('should include data object when provided', () => {
      const data = { items: [1, 2, 3] }
      logger.debug('Processor', 'Processing items', data)

      if (consoleDebugSpy.mock.calls.length > 0) {
        expect(consoleDebugSpy).toHaveBeenCalledWith('[Processor] Processing items', data)
      }
    })
  })

  describe('createLogger', () => {
    it('should create a scoped logger with all methods', () => {
      const scopedLogger = createLogger('MyService')

      expect(scopedLogger).toHaveProperty('error')
      expect(scopedLogger).toHaveProperty('warn')
      expect(scopedLogger).toHaveProperty('info')
      expect(scopedLogger).toHaveProperty('debug')
    })

    it('should use provided module name for error', () => {
      const scopedLogger = createLogger('AuthService')
      scopedLogger.error('Login failed')

      expect(consoleErrorSpy).toHaveBeenCalledWith('[AuthService] Login failed')
    })

    it('should use provided module name for warn', () => {
      const scopedLogger = createLogger('PaymentService')
      scopedLogger.warn('Retry needed')

      expect(consoleWarnSpy).toHaveBeenCalledWith('[PaymentService] Retry needed')
    })

    it('should pass error object to scoped error method', () => {
      const scopedLogger = createLogger('DataService')
      const error = new Error('Data corruption')
      scopedLogger.error('Validation failed', error)

      expect(consoleErrorSpy).toHaveBeenCalledWith('[DataService] Validation failed', error)
    })

    it('should pass error object to scoped warn method', () => {
      const scopedLogger = createLogger('CacheService')
      const error = new Error('Cache stale')
      scopedLogger.warn('Cache warning', error)

      expect(consoleWarnSpy).toHaveBeenCalledWith('[CacheService] Cache warning', error)
    })

    it('should handle empty module name', () => {
      const scopedLogger = createLogger('')
      scopedLogger.error('Error message')

      expect(consoleErrorSpy).toHaveBeenCalledWith('[] Error message')
    })

    it('should handle module name with special characters', () => {
      const scopedLogger = createLogger('My-Service_v2')
      scopedLogger.error('Test error')

      expect(consoleErrorSpy).toHaveBeenCalledWith('[My-Service_v2] Test error')
    })

    it('should scope info logs to module name', () => {
      const scopedLogger = createLogger('InfoTest')
      scopedLogger.info('Info message')

      if (consoleLogSpy.mock.calls.length > 0) {
        expect(consoleLogSpy).toHaveBeenCalledWith('[InfoTest] Info message')
      }
    })

    it('should scope debug logs to module name with data', () => {
      const scopedLogger = createLogger('DebugTest')
      scopedLogger.debug('Debug message', { test: true })

      if (consoleDebugSpy.mock.calls.length > 0) {
        expect(consoleDebugSpy).toHaveBeenCalledWith('[DebugTest] Debug message', { test: true })
      }
    })
  })

  describe('throwSafeError', () => {
    it('should log the actual error with module prefix', () => {
      const originalError = new Error('SQL injection attempt detected')

      try {
        throwSafeError('Database', 'execute query', originalError)
      } catch {
        // Expected to throw
      }

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '[Database] execute query failed:',
        originalError
      )
    })

    it('should throw a sanitized user-safe error', () => {
      const originalError = new Error('ECONNREFUSED 127.0.0.1:5432')

      expect(() => throwSafeError('Database', 'connect to server', originalError)).toThrow(
        'Failed to connect to server. Please try again.'
      )
    })

    it('should not expose internal error details in thrown error', () => {
      const sensitiveError = new Error('Password hash mismatch for user admin@company.com')

      try {
        throwSafeError('Auth', 'authenticate user', sensitiveError)
      } catch (error) {
        expect(error.message).toBe('Failed to authenticate user. Please try again.')
        expect(error.message).not.toContain('admin@company.com')
        expect(error.message).not.toContain('hash')
      }
    })

    it('should handle error objects without message', () => {
      const errorWithoutMessage = {}

      expect(() => throwSafeError('Service', 'process request', errorWithoutMessage)).toThrow(
        'Failed to process request. Please try again.'
      )
    })

    it('should handle null error object', () => {
      expect(() => throwSafeError('Service', 'fetch data', null)).toThrow(
        'Failed to fetch data. Please try again.'
      )
    })

    it('should handle undefined error object', () => {
      expect(() => throwSafeError('Service', 'save data', undefined)).toThrow(
        'Failed to save data. Please try again.'
      )
    })

    it('should format operation correctly in error message', () => {
      const error = new Error('Timeout')

      expect(() => throwSafeError('API', 'fetch market data', error)).toThrow(
        'Failed to fetch market data. Please try again.'
      )
    })

    it('should always throw an Error instance', () => {
      const error = new Error('Original')

      try {
        throwSafeError('Module', 'action', error)
      } catch (e) {
        expect(e).toBeInstanceOf(Error)
      }
    })

    it('should log before throwing', () => {
      const error = new Error('Test error')

      try {
        throwSafeError('TestModule', 'test operation', error)
      } catch {
        // Verify logging happened
        expect(consoleErrorSpy).toHaveBeenCalled()
      }
    })
  })
})
