import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    // Use jsdom for DOM testing
    environment: 'jsdom',

    // Global test setup
    setupFiles: ['./src/test/setup.js'],

    // Include test files
    include: ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'],

    // Exclude node_modules and dist
    exclude: ['node_modules', 'dist'],

    // Enable globals (describe, it, expect, etc.)
    globals: true,

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: './coverage',
      exclude: [
        'node_modules/',
        'src/test/',
        '**/*.d.ts',
        '**/*.config.{js,ts}',
        '**/index.{js,jsx,ts,tsx}',
        'src/main.jsx',
      ],
      // Coverage thresholds - raised per Phase 1 of audit plan
      thresholds: {
        // Global thresholds (raised from 50% to 60%)
        statements: 60,
        branches: 55,
        functions: 60,
        lines: 60,
      },
      // Per-file thresholds for critical financial code
      // These files handle money/transactions and require higher coverage
      perFile: {
        'src/services/paperTrading/**/*.js': {
          statements: 85,
          branches: 80,
          functions: 85,
          lines: 85,
        },
        'src/services/brokers/**/*.js': {
          statements: 85,
          branches: 80,
          functions: 85,
          lines: 85,
        },
        'src/services/alerts/**/*.js': {
          statements: 80,
          branches: 75,
          functions: 80,
          lines: 80,
        },
      }
    },

    // Timeout for async tests
    testTimeout: 10000,

    // Mock browser APIs
    mockReset: true,
    restoreMocks: true,
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
})
