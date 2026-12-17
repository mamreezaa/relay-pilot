import { expect, test, type Page } from '@playwright/test'

const EMPTY = 'Nothing to do. Add your first task.'
const NO_MATCH = 'No tasks match your search.'
const KEY = 'todo-list.v1'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

function titles(page: Page) {
  return page.getByRole('list', { name: 'Tasks' }).locator('.task-title')
}

function title(page: Page, text: string) {
  return titles(page).filter({ hasText: text })
}

function checkbox(page: Page, name: string) {
  return page.getByRole('checkbox', { name, exact: true })
}

function search(page: Page) {
  return page.getByRole('searchbox', { name: 'Search tasks' })
}

function addInput(page: Page) {
  return page.getByRole('textbox', { name: 'New task' })
}

async function addTask(page: Page, text: string) {
  const input = addInput(page)
  await input.fill(text)
  await input.press('Enter')
  await expect(title(page, text).first()).toBeVisible()
}

async function seed(page: Page) {
  await addTask(page, 'Buy milk')
  await addTask(page, 'Call mom')
}

function storedTitles(page: Page) {
  return page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key) ?? '[]') as { title: string }[]).map(
        (t) => t.title,
      ),
    KEY,
  )
}

test('AC42: milk shows only Buy milk', async ({ page }) => {
  await seed(page)
  await search(page).fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC42: MILK shows only Buy milk', async ({ page }) => {
  await seed(page)
  await search(page).fill('MILK')
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC45: done Buy milk matches milk and stays struck through', async ({ page }) => {
  await seed(page)
  await checkbox(page, 'Buy milk').click()
  await expect(checkbox(page, 'Buy milk')).toBeChecked()
  await search(page).fill('milk')
  await expect(page.locator('li.task')).toHaveCount(1)
  await expect(page.locator('li.task.done')).toHaveCount(1)
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(titles(page)).toHaveCSS('text-decoration-line', 'line-through')
})

test('AC48: xyz shows No tasks match your search. and no list', async ({ page }) => {
  await seed(page)
  await search(page).fill('xyz')
  await expect(page.getByText(NO_MATCH, { exact: true })).toBeVisible()
  await expect(page.locator('ul[aria-label="Tasks"]')).toHaveCount(0)
})

test('AC49: clearing the search shows Buy milk and Call mom again', async ({ page }) => {
  await seed(page)
  await search(page).fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await search(page).fill('')
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk'])
})

test('AC39: search field attributes and position', async ({ page }) => {
  await seed(page)
  const field = page.locator('input[type=search]')
  await expect(field).toHaveCount(1)
  await expect(field).toHaveAttribute('placeholder', 'Search tasks')
  await expect(field).toHaveAttribute('aria-label', 'Search tasks')
  await expect(page.locator('form input[type=search]')).toHaveCount(0)
  const ordered = await page.evaluate(() => {
    const add = document.querySelector('input[aria-label="New task"]')!
    const s = document.querySelector('input[type=search]')!
    const ul = document.querySelector('ul[aria-label="Tasks"]')!
    const follows = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    return follows(add, s) && follows(s, ul)
  })
  expect(ordered).toBe(true)
})

test('AC40: Enter in search adds nothing and focus returns to the add input after Add', async ({
  page,
}) => {
  await seed(page)
  await search(page).fill('milk')
  await search(page).press('Enter')
  expect(await storedTitles(page)).toHaveLength(2)
  await expect(titles(page)).toHaveText(['Buy milk'])

  // Put text in the add input, then move focus to the search field, so the
  // add input is not focused when the form is submitted.
  await addInput(page).fill('Call dad')
  await search(page).focus()
  await expect(search(page)).toBeFocused()
  await page
    .locator('form')
    .filter({ has: addInput(page) })
    .evaluate((f: HTMLFormElement) => f.requestSubmit())
  await expect.poll(() => storedTitles(page)).toHaveLength(3)
  await expect(addInput(page)).toBeFocused()
  await expect(addInput(page)).toHaveValue('')
})

test('AC43: spaces around the query are trimmed, inner spaces are kept', async ({
  page,
}) => {
  await seed(page)
  await search(page).fill('  milk  ')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await search(page).fill('y m')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await search(page).fill('buy  milk')
  await expect(page.getByText(NO_MATCH, { exact: true })).toBeVisible()
})

test('AC46: filtered tasks keep order and tick, untick, delete work', async ({
  page,
}) => {
  await addTask(page, 'Buy milk')
  await addTask(page, 'Buy bread')
  await addTask(page, 'Call mom')
  await search(page).fill('buy')
  await expect(titles(page)).toHaveText(['Buy bread', 'Buy milk'])

  await checkbox(page, 'Buy bread').click()
  await expect(titles(page)).toHaveText(['Buy milk', 'Buy bread'])
  await expect(checkbox(page, 'Buy bread')).toBeChecked()

  await checkbox(page, 'Buy bread').click()
  await expect(titles(page)).toHaveText(['Buy bread', 'Buy milk'])
  await expect(checkbox(page, 'Buy bread')).not.toBeChecked()

  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await expect(titles(page)).toHaveText(['Buy bread'])
  await expect(search(page)).toHaveValue('buy')
})

test('AC50: three spaces show the full list', async ({ page }) => {
  await seed(page)
  await search(page).fill('   ')
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk'])
  await expect(page.getByText(NO_MATCH, { exact: true })).toHaveCount(0)
})

test('AC51: with no tasks, milk shows the empty state', async ({ page }) => {
  await search(page).fill('milk')
  await expect(page.getByText(EMPTY, { exact: true })).toBeVisible()
  await expect(page.getByText(NO_MATCH, { exact: true })).toHaveCount(0)
})

test('AC52: reload clears the query and localStorage holds only the tasks', async ({
  page,
}) => {
  await seed(page)
  await search(page).fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await page.reload()
  await expect(search(page)).toHaveValue('')
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk'])
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys).toEqual([KEY])
  const raw = await page.evaluate((k) => localStorage.getItem(k) ?? '', KEY)
  expect(raw.split('milk')).toHaveLength(2)
})

test('AC54: adding Call dad during a milk search keeps the query and hides it', async ({
  page,
}) => {
  await seed(page)
  await search(page).fill('milk')
  await addInput(page).fill('Call dad')
  await addInput(page).press('Enter')
  await expect.poll(() => storedTitles(page)).toHaveLength(3)
  await expect(search(page)).toHaveValue('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await search(page).fill('')
  await expect(titles(page)).toHaveText(['Call dad', 'Call mom', 'Buy milk'])
})

test('AC55: with no tasks and query milk, adding Call dad shows the no-match text', async ({
  page,
}) => {
  await search(page).fill('milk')
  await addInput(page).fill('Call dad')
  await addInput(page).press('Enter')
  await expect.poll(() => storedTitles(page)).toHaveLength(1)
  await expect(page.getByText(NO_MATCH, { exact: true })).toBeVisible()
  await expect(page.locator('ul[aria-label="Tasks"]')).toHaveCount(0)
  await expect(search(page)).toHaveValue('milk')
})

test('AC55: adding with no matching task shows the no-match text (existing task)', async ({ page }) => {
  await addTask(page, 'Buy milk')
  await search(page).fill('xyz')
  await expect(page.getByText(NO_MATCH, { exact: true })).toBeVisible()
  await addInput(page).fill('Call dad')
  await addInput(page).press('Enter')
  await expect.poll(() => storedTitles(page)).toHaveLength(2)
  await expect(page.getByText(NO_MATCH, { exact: true })).toBeVisible()
  await expect(page.locator('ul[aria-label="Tasks"]')).toHaveCount(0)
})

test('AC59: no highlight, filter, sort or recent-search controls', async ({ page }) => {
  await seed(page)
  await search(page).fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(page.locator('li.task').filter({ hasText: 'Buy milk' }).locator('mark')).toHaveCount(0)
  await expect(page.locator('mark')).toHaveCount(0)
  await expect(page.locator('datalist, [role=listbox]')).toHaveCount(0)
  await expect(page.locator('select')).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: 'Group' })).toHaveCount(1)
  for (const b of await page.getByRole('button').all()) {
    const name = (await b.getAttribute('aria-label')) ?? (await b.innerText())
    expect(
      name.startsWith('Edit ') || name.startsWith('Delete ') || name === 'Create group',
    ).toBe(true)
  }
})
