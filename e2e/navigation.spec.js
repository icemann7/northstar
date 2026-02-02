/**
 * Navigation E2E Tests
 *
 * Tests for main navigation and page routing in the Northstar platform.
 */

import { test, expect } from '@playwright/test'

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should display the sidebar with navigation items', async ({ page }) => {
    // Verify sidebar is visible
    const sidebar = page.locator('.sidebar')
    await expect(sidebar).toBeVisible()

    // Verify logo is displayed
    const logo = page.locator('.sidebar-logo-text')
    await expect(logo).toContainText('.northstar')

    // Verify navigation items exist
    const navItems = page.locator('.nav-item')
    await expect(navItems).toHaveCount(7) // Dashboard, Watchlists, News, Backtest, Paper Trading, Social, Notifications
  })

  test('should navigate to Dashboard', async ({ page }) => {
    await page.click('text=Dashboard')
    await expect(page).toHaveURL(/.*dashboard/)
    // Dashboard doesn't have page-title, verify dashboard container instead
    await expect(page.locator('.dashboard')).toBeVisible()
  })

  test('should navigate to Watchlists', async ({ page }) => {
    await page.click('text=Watchlists')
    await expect(page).toHaveURL(/.*watchlists/)
    await expect(page.locator('.page-title')).toContainText('Watchlists')
  })

  test('should navigate to Backtest', async ({ page }) => {
    await page.click('text=Backtest')
    await expect(page).toHaveURL(/.*backtest/)
    await expect(page.locator('.page-title')).toContainText('Backtest')
  })

  test('should navigate to Paper Trading', async ({ page }) => {
    await page.click('text=Paper Trading')
    await expect(page).toHaveURL(/.*paper-trading/)
    await expect(page.locator('.page-title')).toContainText('Paper Trading')
  })

  test('should navigate to Social Strategies', async ({ page }) => {
    await page.click('text=Social Strategies')
    await expect(page).toHaveURL(/.*social/)
    await expect(page.locator('.page-title')).toContainText('Social')
  })

  test('should highlight active navigation item', async ({ page }) => {
    await page.click('text=Backtest')

    // Verify backtest nav item is active
    const backtestNavItem = page.locator('.nav-item.active')
    await expect(backtestNavItem).toContainText('Backtest')
  })
})
