import { expect, test, type Page, type TestInfo } from '@playwright/test'

const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

const GROCERIES = { id: 'g1', name: 'Groceries' }
const HOME = { id: 'g2', name: 'Home' }
const TASKS = [
  task('t1', 'Buy milk', { groupId: 'g1', createdAt: 3 }),
  task('t2', 'Buy bread', { groupId: 'g1', createdAt: 2 }),
  task('t3', 'Eggs', { groupId: 'g1', done: true, completedAt: 4 }),
  task('t4', 'Call mom'),
]

// Native dialogs only: the app's own question is in the page.
let dialogs: string[]

test.beforeEach(async ({ page }) => {
  dialogs = []
  page.on('dialog', (d) => {
    dialogs.push(d.type())
    void d.accept()
  })
  await page.goto('/')
})

function task(id: string, title: string, extra: Record<string, unknown> = {}) {
  return { id, title, done: false, createdAt: 1, completedAt: null, ...extra }
}

async function seed(page: Page, tasks: object[] = TASKS, groups: object[] = [GROCERIES, HOME]) {
  await page.evaluate(
    (entries) => {
      for (const [key, value] of entries) localStorage.setItem(key, value)
    },
    [
      [TASKS_KEY, JSON.stringify(tasks)],
      [GROUPS_KEY, JSON.stringify(groups)],
    ],
  )
  await page.reload()
}

// The one screenshot QA shows for an AC: call it once per AC.
async function proof(page: Page, testInfo: TestInfo, ac: string) {
  const shot = testInfo.outputPath(`qa-${ac}.png`)
  await page.screenshot({ path: shot })
  await testInfo.attach(`qa-${ac}`, { path: shot, contentType: 'image/png' })
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

function trash(page: Page) {
  return page.getByRole('button', { name: /^Delete / })
}

function titles(page: Page) {
  return page.locator('.task-title')
}

function headings(page: Page) {
  return page.getByRole('heading', { level: 2 })
}

function stored(page: Page, key: string) {
  return page.evaluate((k) => localStorage.getItem(k), key)
}

async function addTask(page: Page, title: string, group?: string) {
  if (group !== undefined) await page.getByRole('combobox', { name: 'Group' }).selectOption({ label: group })
  const field = page.getByRole('textbox', { name: 'New task' })
  await field.fill(title)
  await field.press('Enter')
}

async function expectNames(buttons: ReturnType<typeof trash>, names: string[]) {
  await expect(buttons).toHaveCount(names.length)
  for (const [i, name] of names.entries()) {
    await expect(buttons.nth(i)).toHaveAccessibleName(name)
  }
}

async function expectNoQuestion(page: Page) {
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  expect(dialogs).toEqual([])
}

test('AC167: every task and group heading has one trash button, right after its pencil', async ({
  page,
}, testInfo) => {
  await seed(page)
  await expectNames(trash(page), [
    'Delete Call mom',
    'Delete Groceries',
    'Delete Buy milk',
    'Delete Buy bread',
    'Delete Eggs',
    'Delete Home',
  ])
  await expectNames(page.getByRole('button'), [
    'Create group',
    'Edit Call mom',
    'Delete Call mom',
    'Rename Groceries',
    'Delete Groceries',
    'Edit Buy milk',
    'Delete Buy milk',
    'Edit Buy bread',
    'Delete Buy bread',
    'Edit Eggs',
    'Delete Eggs',
    'Rename Home',
    'Delete Home',
  ])
  for (const [pencil, name] of [
    ['Edit', 'Call mom'],
    ['Rename', 'Groceries'],
    ['Edit', 'Buy milk'],
    ['Edit', 'Buy bread'],
    ['Edit', 'Eggs'],
    ['Rename', 'Home'],
  ]) {
    const left = (await button(page, `${pencil} ${name}`).boundingBox())!
    const right = (await button(page, `Delete ${name}`).boundingBox())!
    expect(Math.abs(right.x - (left.x + left.width)), `pencil to trash of ${name}`).toBeLessThanOrEqual(1)
    expect(Math.abs(right.y - left.y), `top of the trash of ${name}`).toBeLessThanOrEqual(1)
  }
  await button(page, 'Delete Home').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC167')
})

test('AC168: one click deletes an open and a done task with no question', async ({ page }, testInfo) => {
  await seed(page)
  const groceries = page.getByRole('list', { name: 'Groceries' }).locator('.task-title')
  await button(page, 'Delete Buy milk').click()
  await expect(groceries).toHaveText(['Buy bread', 'Eggs'])
  await expectNoQuestion(page)
  await button(page, 'Delete Eggs').click()
  await expect(groceries).toHaveText(['Buy bread'])
  await expectNoQuestion(page)
  await button(page, 'Delete Buy bread').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC168')
})

test('AC169: an empty group is deleted with no question', async ({ page }, testInfo) => {
  await seed(page)
  await button(page, 'Delete Home').click()
  await expect(headings(page)).toHaveText(['Groceries'])
  await expectNoQuestion(page)
  await expect(page.getByRole('list', { name: 'Groceries' }).locator('.task-title')).toHaveText([
    'Buy milk',
    'Buy bread',
    'Eggs',
  ])
  expect(await stored(page, GROUPS_KEY)).toBe(JSON.stringify([GROCERIES]))
  await button(page, 'Delete Eggs').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC169')
})

test('AC175: the item being edited has no pencil and no trash button', async ({ page }, testInfo) => {
  await seed(page)
  await button(page, 'Edit Buy milk').click()
  await expect(page.getByRole('textbox', { name: 'Task title' })).toBeVisible()
  await expect(button(page, 'Edit Buy milk')).toHaveCount(0)
  await expectNames(trash(page), [
    'Delete Call mom',
    'Delete Groceries',
    'Delete Buy bread',
    'Delete Eggs',
    'Delete Home',
  ])
  await button(page, 'Delete Buy bread').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC175')
  await button(page, 'Cancel').click()
  await expect(button(page, 'Delete Buy milk')).toBeVisible()

  await button(page, 'Rename Groceries').click()
  await expect(page.getByRole('textbox', { name: 'Group name' })).toBeVisible()
  await expect(button(page, 'Rename Groceries')).toHaveCount(0)
  await expectNames(trash(page), [
    'Delete Call mom',
    'Delete Buy milk',
    'Delete Buy bread',
    'Delete Eggs',
    'Delete Home',
  ])
  await button(page, 'Cancel').click()
  await expect(button(page, 'Delete Groceries')).toBeVisible()
})

test('AC212: no out-of-scope control exists', async ({ page }, testInfo) => {
  await seed(page, [], [GROCERIES])
  await addTask(page, 'Buy milk', 'Groceries')
  const buttons = page.getByRole('button')
  await expectNames(buttons, [
    'Create group',
    'Rename Groceries',
    'Delete Groceries',
    'Edit Buy milk',
    'Delete Buy milk',
  ])
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('To-do')
  await expect(page.locator('img')).toHaveCount(0)
  const logos = await title.evaluate(
    (h1) =>
      [...document.querySelectorAll('svg')].filter(
        (svg) => h1.contains(svg) || h1.compareDocumentPosition(svg) & Node.DOCUMENT_POSITION_PRECEDING,
      ).length,
  )
  expect(logos, 'svgs in or before the title').toBe(0)

  await button(page, 'Delete Buy milk').click()
  await expect(titles(page)).toHaveCount(0)
  await expectNames(buttons, ['Create group', 'Rename Groceries', 'Delete Groceries'])
  await expect(page.getByText(/undo|restore/i)).toHaveCount(0)
  await expect(title).toBeInViewport()
  await expect(button(page, 'Delete Groceries')).toBeInViewport()
  await proof(page, testInfo, 'AC212')
})
