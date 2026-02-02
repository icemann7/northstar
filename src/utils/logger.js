/**
 * Logger Utility
 * Provides consistent logging with module prefixes across the application
 */

const isDev = import.meta.env.DEV

/**
 * Logger with consistent formatting
 * All methods accept: (module, message, [error])
 */
export const logger = {
  /**
   * Log an error (always shown)
   * @param {string} module - Module name for prefix
   * @param {string} message - Error message
   * @param {Error} [error] - Optional error object
   */
  error: (module, message, error) => {
    if (error) {
      console.error(`[${module}] ${message}`, error)
    } else {
      console.error(`[${module}] ${message}`)
    }
  },

  /**
   * Log a warning (always shown)
   * @param {string} module - Module name for prefix
   * @param {string} message - Warning message
   * @param {Error} [error] - Optional error object
   */
  warn: (module, message, error) => {
    if (error) {
      console.warn(`[${module}] ${message}`, error)
    } else {
      console.warn(`[${module}] ${message}`)
    }
  },

  /**
   * Log info (dev mode only)
   * @param {string} module - Module name for prefix
   * @param {string} message - Info message
   */
  info: (module, message) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.log(`[${module}] ${message}`)
    }
  },

  /**
   * Log debug info (dev mode only)
   * @param {string} module - Module name for prefix
   * @param {string} message - Debug message
   * @param {*} [data] - Optional data to log
   */
  debug: (module, message, data) => {
    if (isDev) {
      if (data !== undefined) {
        // eslint-disable-next-line no-console
        console.debug(`[${module}] ${message}`, data)
      } else {
        // eslint-disable-next-line no-console
        console.debug(`[${module}] ${message}`)
      }
    }
  },
}

/**
 * Creates a scoped logger for a specific module
 * @param {string} module - Module name
 * @returns {Object} Logger scoped to the module
 */
export function createLogger(module) {
  return {
    error: (message, error) => logger.error(module, message, error),
    warn: (message, error) => logger.warn(module, message, error),
    info: message => logger.info(module, message),
    debug: (message, data) => logger.debug(module, message, data),
  }
}

/**
 * Wraps a database error with a generic user-facing message
 * Logs the actual error for debugging but returns a safe message
 * @param {string} module - Module name for logging
 * @param {string} operation - Description of the operation that failed
 * @param {Error} error - The original error
 * @throws {Error} A sanitized error safe for user display
 */
export function throwSafeError(module, operation, error) {
  logger.error(module, `${operation} failed:`, error)
  throw new Error(`Failed to ${operation}. Please try again.`)
}
