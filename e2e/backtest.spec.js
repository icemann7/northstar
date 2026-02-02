/**
 * Backtest E2E Tests
 *
 * Tests for the backtest functionality in the Northstar platform.
 */

import { test, expect } from '@playwright/test'

test.describe('Backtest Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/backtest')
  })

  test('should display backtest page with configuration panel', async ({ page }) => {
    // Verify page title
    await expect(page.locator('.page-title')).toContainText('Backtest')

    // Verify configuration sections exist
    await expect(page.locator('.backtest-config')).toBeVisible()
  })

  test('should have asset class toggle', async ({ page }) => {
    // Check for stocks/crypto toggle
    const stocksButton = page.locator('button:has-text("Stocks")')
    const cryptoButton = page.locator('button:has-text("Crypto")')

    await expect(stocksButton).toBeVisible()
    await expect(cryptoButton).toBeVisible()
  })

  test('should have strategy selector', async ({ page }) => {
    // Look for strategy section
    const strategySection = page.locator('text=Strategy')
    await expect(strategySection.first()).toBeVisible()
  })

  test('should have date range inputs', async ({ page }) => {
    // Look for date inputs
    const startDateInput = page.locator('input[type="date"]').first()
    const endDateInput = page.locator('input[type="date"]').last()

    await expect(startDateInput).toBeVisible()
    await expect(endDateInput).toBeVisible()
  })

  test('should have capital input', async ({ page }) => {
    // Look for capital input
    const capitalInput = page.locator('input[placeholder="10000"]')
    await expect(capitalInput).toBeVisible()
  })

  test('should have Run Backtest button', async ({ page }) => {
    const runButton = page.locator('button:has-text("Run Backtest")')
    await expect(runButton).toBeVisible()
  })

  test('should toggle advanced settings', async ({ page }) => {
    // Find and click advanced settings toggle
    const advancedToggle = page.locator('text=Advanced Settings')

    if (await advancedToggle.isVisible()) {
      await advancedToggle.click()

      // Verify advanced options appear
      const advancedContent = page.locator('.advanced-settings-content')
      await expect(advancedContent).toBeVisible()
    }
  })

  test('should select different strategies', async ({ page }) => {
    // Look for strategy dropdown or buttons
    const strategyButtons = page.locator('.strategy-card')

    if (await strategyButtons.count() > 0) {
      // Click on a different strategy
      await strategyButtons.first().click()

      // Verify selection changed
      await expect(strategyButtons.first()).toHaveClass(/active|selected/)
    }
  })
})

test.describe('Backtest Results', () => {
  // These tests would run a backtest and verify results
  // For now, we just verify the UI structure is ready for results

  test('should show results section placeholder', async ({ page }) => {
    await page.goto('/backtest')

    // Results section should exist (empty or with placeholder)
    const resultsSection = page.locator('.backtest-results, .results-placeholder')

    // Either results section or placeholder should be visible
    await expect(resultsSection.first()).toBeVisible()
  })
})
