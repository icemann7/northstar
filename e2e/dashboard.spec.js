/**
 * Dashboard E2E Tests
 *
 * Tests for the dashboard page in the Northstar platform.
 */

import { test, expect } from '@playwright/test'

test.describe('Dashboard Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard')
  })

  test('should display dashboard layout', async ({ page }) => {
    // Dashboard has a specific layout container
    await expect(page.locator('.dashboard')).toBeVisible()
  })

  test('should display quick stats section', async ({ page }) => {
    // Look for quick stats section
    const quickStats = page.locator('.quick-stats, .dashboard-col-12').first()
    await expect(quickStats).toBeVisible()
  })

  test('should display watchlist cards', async ({ page }) => {
    // Look for watchlist cards with titles
    const stockWatchlist = page.locator('text=Stock Watchlist')
    const cryptoWatchlist = page.locator('text=Crypto Watchlist')

    await expect(stockWatchlist).toBeVisible()
    await expect(cryptoWatchlist).toBeVisible()
  })

  test('should display news section', async ({ page }) => {
    // Look for news card
    const newsSection = page.locator('.dashboard-col-4')
    await expect(newsSection).toBeVisible()
  })
})
