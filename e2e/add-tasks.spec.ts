import { expect, test, type Page } from '@playwright/test'

async function addTask(page: Page, title: string) {
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill(title)
  await input.press('Enter')
}

function items(page: Page) {
  return page.getByRole('list', { name: 'Tasks' }).locator('.task-title')
}

async function expectNoHorizontalScroll(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    )
    .toBe(true)
}

test('AC1: loads as one page with the input and the empty state visible, and no horizontal scroll', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('textbox', { name: 'New task' })).toBeVisible()
  await expect(
    page.getByText('Nothing to do. Add your first task.', { exact: true }),
  ).toBeVisible()
  await expectNoHorizontalScroll(page)

  await addTask(page, 'Buy milk')
  await expect(items(page)).toHaveText(['Buy milk'])
  await expect(items(page).first()).toBeVisible()
  await expectNoHorizontalScroll(page)
})

test('AC1: a long unbroken title does not cause horizontal scrolling', async ({
  page,
}) => {
  await page.goto('/')
  const title = 'a'.repeat(200)
  await addTask(page, title)
  await expect(items(page)).toHaveText([title])
  await expectNoHorizontalScroll(page)
})

test('AC4: Add Buy milk — Enter adds an open task at the top', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Call mom')
  await expect(items(page)).toHaveText(['Call mom'])
  await addTask(page, 'Buy milk')
  await expect(items(page)).toHaveText(['Buy milk', 'Call mom'])
})

test('AC12: input is cleared and keeps focus after adding', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Buy milk')
  await expect(items(page)).toHaveText(['Buy milk'])
  const input = page.getByRole('textbox', { name: 'New task' })
  await expect(input).toHaveValue('')
  await expect(input).toBeFocused()

  await page.keyboard.type('Eggs')
  await page.keyboard.press('Enter')
  await expect(items(page)).toHaveText(['Eggs', 'Buy milk'])
})

test('AC13: the same title can be added twice', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Buy milk')
  await expect(items(page)).toHaveText(['Buy milk'])
  await addTask(page, 'Buy milk')
  await expect(items(page)).toHaveText(['Buy milk', 'Buy milk'])
})

test('AC14: A, B, C show as C, B, A', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'A')
  await expect(items(page)).toHaveText(['A'])
  await addTask(page, 'B')
  await expect(items(page)).toHaveText(['B', 'A'])
  await addTask(page, 'C')
  await expect(items(page)).toHaveText(['C', 'B', 'A'])
})
