import { expect, test } from '@playwright/test'

test('AC3: the dev server serves the to-do app', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'To-do' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'New task' })).toBeVisible()
})
