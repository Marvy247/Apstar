import { expect, test } from '@playwright/test'

// Eight smoke tests for the fixture mode (AP-048). No wallet or chain is needed.

test('landing explains the product and routes to the desk', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Apstar/)
  await page.getByRole('link', { name: /desk|open/i }).first().click()
  await expect(page).toHaveURL(/\/desk/)
})

test('desk shows the offer book and filters', async ({ page }) => {
  await page.goto('/desk')
  await expect(page.getByRole('heading', { name: /offer book/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /7 days|all/i }).first()).toBeVisible()
})

test('open-repo dialog previews collateral', async ({ page }) => {
  await page.goto('/desk')
  await page.getByRole('button', { name: /^open repo$/i }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByText(/Collateral required/i)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('blotter lists positions and next actions', async ({ page }) => {
  await page.goto('/blotter')
  await expect(page.getByRole('heading', { name: /blotter|positions/i }).first()).toBeVisible()
  await expect(page.getByText(/TBILL\/TUSDC|TBILL \/ TUSDC/i).first()).toBeVisible()
})

test('trade detail shows metrics, chart and actions', async ({ page }) => {
  await page.goto('/trades/1')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/Position health/i)).toBeVisible()
})

test('issuer console shows flags and NAV controls', async ({ page }) => {
  await page.goto('/issuer')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/Auth required|flags/i).first()).toBeVisible()
})

test('transparency shows NAV history and sources', async ({ page }) => {
  await page.goto('/transparency')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/NAV|source/i).first()).toBeVisible()
})

test('verify page shows evidence checks and commands', async ({ page }) => {
  await page.goto('/verify')
  await expect(page.getByRole('heading', { name: /^verify$/i })).toBeVisible()
  await expect(page.getByText(/evidence checks passed/i)).toBeVisible()
  await expect(page.getByText(/pnpm verify/)).toBeVisible()
})
