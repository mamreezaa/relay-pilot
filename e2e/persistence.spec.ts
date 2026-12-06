import { expect, test, type Page } from '@playwright/test'

const EMPTY = 'Nothing to do. Add your first task.'
const KEY = 'todo-list.v1'

function titles(page: Page) {
  return page.getByRole('list', { name: 'Tasks' }).locator('.task-title')
}

function title(page: Page, text: string) {
  return titles(page).filter({ hasText: text })
}

function checkbox(page: Page, name: string) {
  return page.getByRole('checkbox', { name, exact: true })
}

async function addTask(page: Page, text: string) {
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill(text)
  await input.press('Enter')
  await expect(title(page, text).first()).toBeVisible()
}

function stored(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), KEY)
}

test('AC19: Reopen — Buy milk is still there and still done', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await addTask(page, 'Buy milk')
  await checkbox(page, 'Buy milk').click()
  await expect(checkbox(page, 'Buy milk')).toBeChecked()
  await page.close()

  const reopened = await context.newPage()
  await reopened.goto('/')
  await expect(titles(reopened)).toHaveText(['Buy milk'])
  await expect(checkbox(reopened, 'Buy milk')).toBeChecked()
  await expect(titles(reopened).first()).toHaveCSS(
    'text-decoration-line',
    'line-through',
  )
})

test('AC19: order and done states survive a reload', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'A')
  await addTask(page, 'B')
  await addTask(page, 'C')
  await checkbox(page, 'A').click()
  await expect(checkbox(page, 'A')).toBeChecked()
  await checkbox(page, 'C').click()
  await expect(titles(page)).toHaveText(['B', 'A', 'C'])

  await page.reload()
  await expect(titles(page)).toHaveText(['B', 'A', 'C'])
  await expect(checkbox(page, 'A')).toBeChecked()
  await expect(checkbox(page, 'C')).toBeChecked()
  await expect(checkbox(page, 'B')).not.toBeChecked()
})

test('AC20: each change is in localStorage straight away', async ({ page }) => {
  await page.goto('/')
  await addTask(page, 'Buy milk')
  await expect.poll(() => stored(page)).toContain('Buy milk')

  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await expect(page.getByText(EMPTY, { exact: true })).toBeVisible()
  await expect
    .poll(async () => (await stored(page)) ?? '')
    .not.toContain('Buy milk')
})

test('AC21: unreadable data shows the empty state and adding still works', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate((key) => localStorage.setItem(key, 'not json{'), KEY)
  await page.reload()
  await expect(page.getByText(EMPTY, { exact: true })).toBeVisible()

  await addTask(page, 'Buy milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC22: tabs are not synced live and the last write wins', async ({
  page,
  context,
}) => {
  const tab1 = page
  const tab2 = await context.newPage()
  await tab1.goto('/')
  await tab2.goto('/')
  await expect(tab1.getByText(EMPTY, { exact: true })).toBeVisible()
  await expect(tab2.getByText(EMPTY, { exact: true })).toBeVisible()

  await addTask(tab1, 'A')
  await addTask(tab2, 'B')
  await expect.poll(() => stored(tab2)).toContain('B')
  await expect(titles(tab1)).toHaveText(['A'])

  await tab1.reload()
  await expect(titles(tab1)).toHaveText(['B'])
  await tab2.reload()
  await expect(titles(tab2)).toHaveText(['B'])
})
