import { expect, test, type Page } from '@playwright/test'

const EMPTY = 'Nothing to do. Add your first task.'
const NO_MATCH = 'No tasks match your search.'
const EMPTY_GROUP = 'No tasks in this group.'
const LENGTH_MSG = 'Group name must be 1-50 characters'
const TAKEN_MSG = 'A group with this name already exists'
const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

function taskField(page: Page) {
  return page.getByRole('textbox', { name: 'New task' })
}

function groupField(page: Page) {
  return page.getByRole('textbox', { name: 'New group' })
}

function createButton(page: Page) {
  return page.getByRole('button', { name: 'Create group' })
}

function picker(page: Page) {
  return page.getByRole('combobox', { name: 'Group' })
}

function search(page: Page) {
  return page.getByRole('searchbox', { name: 'Search tasks' })
}

function headings(page: Page) {
  return page.getByRole('heading', { level: 2 })
}

function titles(page: Page) {
  return page.locator('.task-title')
}

function checkbox(page: Page, name: string) {
  return page.getByRole('checkbox', { name, exact: true })
}

function options(page: Page) {
  return picker(page).locator('option')
}

async function createGroup(page: Page, name: string) {
  await groupField(page).fill(name)
  await createButton(page).click()
  await expect(headings(page).filter({ hasText: name }).first()).toBeVisible()
}

async function addTask(page: Page, text: string, group?: string) {
  if (group !== undefined) await picker(page).selectOption({ label: group })
  await taskField(page).fill(text)
  await taskField(page).press('Enter')
  await expect(titles(page).filter({ hasText: text }).first()).toBeVisible()
}

function groupSection(page: Page, name: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) })
}

async function setStorage(page: Page, entries: Record<string, string>) {
  await page.evaluate((e) => {
    for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v)
  }, entries)
  await page.reload()
}

function stored(page: Page, key: string) {
  return page.evaluate((k) => localStorage.getItem(k), key)
}

function task(id: string, title: string, extra: Record<string, unknown> = {}) {
  return { id, title, done: false, createdAt: 1, completedAt: null, ...extra }
}

async function noSideways(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

test('AC62: creating Work adds it below Groceries and clears the field', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await groupField(page).fill('  Work  ')
  await createButton(page).click()
  await expect(headings(page)).toHaveText(['Groceries', 'Work'])
  await expect(groupField(page)).toHaveValue('')
})

test('AC63: 50 thumbs-up create a group and 51 do not', async ({ page }) => {
  await groupField(page).fill('👍'.repeat(50))
  await createButton(page).click()
  await expect(headings(page)).toHaveText(['👍'.repeat(50)])
  await groupField(page).fill('👍'.repeat(51))
  await createButton(page).click()
  await expect(page.getByText(LENGTH_MSG)).toBeVisible()
  await expect(headings(page)).toHaveCount(1)
})

test('AC64: empty and whitespace-only names do nothing', async ({ page }) => {
  await createButton(page).click()
  await groupField(page).fill('   ')
  await createButton(page).click()
  await expect(headings(page)).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText(LENGTH_MSG)).toHaveCount(0)
  await expect(page.getByText(TAKEN_MSG)).toHaveCount(0)
  expect(await stored(page, GROUPS_KEY)).toBeNull()
})

test('AC65: a 51-letter name shows the message under the field and deleting one letter hides it', async ({
  page,
}) => {
  const long = 'a'.repeat(51)
  await groupField(page).fill(long)
  await createButton(page).click()
  const message = page.getByText(LENGTH_MSG)
  await expect(message).toBeVisible()
  await expect(groupField(page)).toHaveValue(long)
  const field = await groupField(page).boundingBox()
  const msg = await message.boundingBox()
  expect(msg!.y).toBeGreaterThanOrEqual(field!.y + field!.height)
  await groupField(page).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Backspace')
  await expect(message).toHaveCount(0)
  await expect(groupField(page)).toHaveValue('a'.repeat(50))
})

test('AC66: a duplicate is rejected and Café is allowed next to Cafe', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await groupField(page).fill(' groceries ')
  await createButton(page).click()
  await expect(page.getByText(TAKEN_MSG)).toBeVisible()
  await expect(groupField(page)).toHaveValue(' groceries ')
  await expect(headings(page)).toHaveCount(1)
  await groupField(page).fill('Cafe')
  await createButton(page).click()
  await expect(headings(page)).toHaveText(['Groceries', 'Cafe'])
  await groupField(page).fill('Café')
  await createButton(page).click()
  await expect(headings(page)).toHaveText(['Groceries', 'Cafe', 'Café'])
})

test('AC68: picker options, start value, and No group again after a reload', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await createGroup(page, 'Work')
  await expect(options(page)).toHaveText(['No group', 'Groceries', 'Work'])
  await expect(picker(page).locator('option:checked')).toHaveText('No group')
  await picker(page).selectOption({ label: 'Work' })
  await expect(picker(page).locator('option:checked')).toHaveText('Work')
  await page.reload()
  await expect(options(page)).toHaveText(['No group', 'Groceries', 'Work'])
  await expect(picker(page).locator('option:checked')).toHaveText('No group')
})

test('AC69: tasks go into the picked group and the picker keeps its choice', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await addTask(page, 'Buy milk', 'Groceries')
  await expect(groupSection(page, 'Groceries').locator('.task-title')).toHaveText(['Buy milk'])
  await expect(picker(page).locator('option:checked')).toHaveText('Groceries')
  await addTask(page, 'Buy eggs')
  await expect(groupSection(page, 'Groceries').locator('.task-title')).toHaveText([
    'Buy eggs',
    'Buy milk',
  ])
  await expect(picker(page).locator('option:checked')).toHaveText('Groceries')
})

test('AC70: ungrouped tasks come first, then groups oldest first', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await addTask(page, 'Buy milk', 'Groceries')
  await createGroup(page, 'Work')
  await addTask(page, 'Call mom', 'No group')
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('main h2, main .task-title')].map((e) => e.textContent),
  )
  expect(order).toEqual(['Call mom', 'Groceries', 'Buy milk', 'Work'])
  await expect(headings(page)).toHaveText(['Groceries', 'Work'])
  await expect(page.getByRole('list', { name: 'Tasks' }).locator('.task-title')).toHaveText(['Call mom'])
})

test('AC71: a task whose group is gone shows above the groups', async ({ page }) => {
  await setStorage(page, {
    [GROUPS_KEY]: JSON.stringify([{ id: '1', name: 'Work' }]),
    [TASKS_KEY]: JSON.stringify([task('t1', 'Buy milk', { groupId: 'gone' })]),
  })
  await expect(headings(page)).toHaveText(['Work'])
  await expect(page.getByRole('list', { name: 'Tasks' }).locator('.task-title')).toHaveText(['Buy milk'])
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('main h2, main .task-title')].map((e) => e.textContent),
  )
  expect(order).toEqual(['Buy milk', 'Work'])
})

test('AC72: order, tick, untick and delete inside a group', async ({ page }) => {
  await createGroup(page, 'Groceries')
  const inGroup = groupSection(page, 'Groceries').locator('.task-title')
  await addTask(page, 'Buy milk', 'Groceries')
  await addTask(page, 'Buy bread')
  await addTask(page, 'Buy eggs')
  await expect(inGroup).toHaveText(['Buy eggs', 'Buy bread', 'Buy milk'])
  await checkbox(page, 'Buy eggs').click()
  await expect(inGroup).toHaveText(['Buy bread', 'Buy milk', 'Buy eggs'])
  await expect(inGroup.last()).toHaveCSS('text-decoration-line', 'line-through')
  await checkbox(page, 'Buy eggs').click()
  await expect(inGroup).toHaveText(['Buy eggs', 'Buy bread', 'Buy milk'])
  await page.getByRole('button', { name: 'Delete Buy bread' }).click()
  await expect(inGroup).toHaveText(['Buy eggs', 'Buy milk'])
  await expect(headings(page)).toHaveText(['Groceries'])
})

test('AC74: the empty-group text hides and comes back', async ({ page }) => {
  await createGroup(page, 'Work')
  await expect(groupSection(page, 'Work').getByText(EMPTY_GROUP)).toBeVisible()
  await addTask(page, 'Email boss', 'Work')
  await expect(page.getByText(EMPTY_GROUP)).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete Email boss' }).click()
  await expect(groupSection(page, 'Work').getByText(EMPTY_GROUP)).toBeVisible()
})

test('AC75: the empty state shows only with no tasks and no groups', async ({ page }) => {
  await expect(page.getByText(EMPTY)).toBeVisible()
  await search(page).fill('milk')
  await expect(page.getByText(EMPTY)).toBeVisible()
  await search(page).fill('')
  await createGroup(page, 'Work')
  await expect(page.getByText(EMPTY)).toHaveCount(0)
  await expect(groupSection(page, 'Work').getByText(EMPTY_GROUP)).toBeVisible()
})

async function seedSearch(page: Page) {
  await createGroup(page, 'Groceries')
  await createGroup(page, 'Work')
  await addTask(page, 'Buy milk', 'Groceries')
  await addTask(page, 'Email boss', 'Work')
}

test('AC76: milk shows only Groceries with Buy milk', async ({ page }) => {
  await seedSearch(page)
  await search(page).fill('milk')
  await expect(headings(page)).toHaveText(['Groceries'])
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC77: xyz shows only the no-match text', async ({ page }) => {
  await seedSearch(page)
  await search(page).fill('xyz')
  await expect(page.getByText(NO_MATCH)).toBeVisible()
  await expect(headings(page)).toHaveCount(0)
  await expect(titles(page)).toHaveCount(0)
  await page.reload()
  await page.evaluate((k) => localStorage.setItem(k, '[]'), TASKS_KEY)
  await page.evaluate(
    (k) => localStorage.setItem(k, JSON.stringify([{ id: 'w', name: 'Work' }])),
    GROUPS_KEY,
  )
  await page.reload()
  await search(page).fill('milk')
  await expect(page.getByText(NO_MATCH)).toBeVisible()
  await expect(headings(page)).toHaveCount(0)
})

test('AC78: group names are not searched and three spaces show everything', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await createGroup(page, 'Work')
  await addTask(page, 'Buy milk', 'Groceries')
  await search(page).fill('groceries')
  await expect(page.getByText(NO_MATCH)).toBeVisible()
  await expect(headings(page)).toHaveCount(0)
  await search(page).fill('   ')
  await expect(headings(page)).toHaveText(['Groceries', 'Work'])
  await expect(groupSection(page, 'Work').getByText(EMPTY_GROUP)).toBeVisible()
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC79: adding and creating during a search keep the query', async ({ page }) => {
  await seedSearch(page)
  await search(page).fill('milk')
  await picker(page).selectOption({ label: 'Groceries' })
  await taskField(page).fill('Call dad')
  await taskField(page).press('Enter')
  await groupField(page).fill('Home')
  await createButton(page).click()
  await expect(search(page)).toHaveValue('milk')
  await expect(headings(page)).toHaveText(['Groceries'])
  await expect(titles(page)).toHaveText(['Buy milk'])
  await search(page).fill('')
  await expect(headings(page)).toHaveText(['Groceries', 'Work', 'Home'])
  await expect(titles(page)).toHaveText(['Call dad', 'Buy milk', 'Email boss'])
})

test('AC91: groups, tasks and done states survive a reload', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await createGroup(page, 'Work')
  await addTask(page, 'Buy milk', 'Groceries')
  await checkbox(page, 'Buy milk').click()
  await addTask(page, 'Call mom', 'No group')
  const snapshot = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main h2, main .task-title')].map((e) => e.textContent),
    )
  const before = await snapshot()
  expect(before).toEqual(['Call mom', 'Groceries', 'Buy milk', 'Work'])
  await page.reload()
  expect(await snapshot()).toEqual(before)
  await expect(checkbox(page, 'Buy milk')).toBeChecked()
  await expect(checkbox(page, 'Call mom')).not.toBeChecked()
  await expect(groupSection(page, 'Work').getByText(EMPTY_GROUP)).toBeVisible()
})

test('AC92: an old list opens ungrouped and nothing is written', async ({ page }) => {
  const old = JSON.stringify([task('t1', 'Buy milk')])
  await setStorage(page, { [TASKS_KEY]: old })
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(headings(page)).toHaveCount(0)
  expect(await stored(page, TASKS_KEY)).toBe(old)
  expect(await stored(page, GROUPS_KEY)).toBeNull()
  await createGroup(page, 'Work')
  expect(await stored(page, GROUPS_KEY)).not.toBeNull()
})

test('AC93: unreadable group data keeps Buy milk', async ({ page }) => {
  await setStorage(page, {
    [GROUPS_KEY]: 'not json{',
    [TASKS_KEY]: JSON.stringify([task('t1', 'Buy milk', { groupId: 'g1' })]),
  })
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(headings(page)).toHaveCount(0)
  await setStorage(page, {
    [GROUPS_KEY]: JSON.stringify([]),
    [TASKS_KEY]: JSON.stringify([task('t1', 'Buy milk', { groupId: 42 })]),
  })
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(headings(page)).toHaveCount(0)
})

test('AC101: page order, and Enter acts only on its own field', async ({ page }) => {
  await createGroup(page, 'Work')
  const ordered = await page.evaluate(() => {
    const q = (s: string) => document.querySelector(s)!
    const els = [
      q('input[aria-label="New task"]'),
      q('select[aria-label="Group"]'),
      q('input[aria-label="New group"]'),
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'Create group')!,
      q('input[type="search"]'),
      q('section'),
    ]
    return els.slice(1).map(
      (el, i) => !!(els[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    )
  })
  expect(ordered).toEqual([true, true, true, true, true])

  const task_ = (await taskField(page).boundingBox())!
  const pick = (await picker(page).boundingBox())!
  const group = (await groupField(page).boundingBox())!
  const button = (await createButton(page).boundingBox())!
  const searchBox = (await search(page).boundingBox())!
  const list = (await headings(page).first().boundingBox())!
  expect(Math.abs(task_.y - pick.y)).toBeLessThan(task_.height)
  expect(group.y).toBeGreaterThanOrEqual(task_.y + task_.height)
  expect(Math.abs(group.y - button.y)).toBeLessThan(group.height)
  expect(searchBox.y).toBeGreaterThanOrEqual(group.y + group.height)
  expect(list.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height)

  await groupField(page).fill('Home')
  await groupField(page).press('Enter')
  await expect(headings(page)).toHaveText(['Work', 'Home'])
  await expect(titles(page)).toHaveCount(0)
  await expect(groupField(page)).toHaveValue('')
  await expect(groupField(page)).toBeFocused()

  await taskField(page).fill('Buy milk')
  await taskField(page).press('Enter')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(headings(page)).toHaveText(['Work', 'Home'])
})

test('AC103: a 50 x W group name causes no sideways scroll', async ({ page }) => {
  const name = 'W'.repeat(50)
  await createGroup(page, name)
  await expect(headings(page).first()).toHaveText(name)
  await expect(options(page).filter({ hasText: name })).toHaveCount(1)
  await picker(page).selectOption({ label: name })
  await expect(picker(page).locator('option:checked')).toHaveText(name)
  await noSideways(page)
  await addTask(page, 'Buy milk')
  await expect(groupSection(page, name).locator('.task-title')).toHaveText(['Buy milk'])
  await noSideways(page)
})

test('AC108: no out-of-scope group controls exist', async ({ page }) => {
  await createGroup(page, 'Groceries')
  await addTask(page, 'Buy milk', 'Groceries')
  const section = groupSection(page, 'Groceries')
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Groceries')
  const buttons = page.getByRole('button')
  await expect(section.getByRole('button')).toHaveCount(4)
  await expect(buttons).toHaveCount(5)
  const names = ['Create group', 'Rename Groceries', 'Delete Groceries', 'Edit Buy milk', 'Delete Buy milk']
  for (const [i, name] of names.entries()) {
    await expect(buttons.nth(i)).toHaveAccessibleName(name)
  }
  const del = section.getByRole('button', { name: 'Delete Buy milk' })
  await expect(del).toHaveText('')
  await expect(del.locator('svg')).toHaveCount(1)
  await expect(del.locator('svg')).toBeVisible()
  await expect(section.locator('[draggable="true"], [aria-expanded], details, [contenteditable]')).toHaveCount(0)
  await expect(section).not.toContainText(/\b1\b|\(1\)/)
  await expect(page.getByRole('combobox')).toHaveCount(1)
  await expect(page.getByRole('textbox')).toHaveCount(2)
})
