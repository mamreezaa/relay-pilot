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
  if (group !== undefined) await picker(page).selectOption({ label: group })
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

function dialog(page: Page) {
  return page.getByRole('alertdialog')
}

function dialogButton(page: Page, name: 'Cancel' | 'Delete group') {
  return dialog(page).getByRole('button', { name, exact: true })
}

async function ask(page: Page, group: string) {
  await button(page, `Delete ${group}`).click()
  await expect(dialog(page)).toBeVisible()
}

function picker(page: Page) {
  return page.getByRole('combobox', { name: 'Group' })
}

async function expectPicker(page: Page, picked: string, offered: string[]) {
  await expect(picker(page).locator('option')).toHaveText(offered)
  await expect(picker(page).locator('option:checked')).toHaveText(picked)
}

async function expectNothingDeleted(page: Page) {
  await expect(headings(page)).toHaveText(['Groceries', 'Home'])
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk', 'Buy bread', 'Eggs'])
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

test('AC170: a group with tasks is deleted only after the question is confirmed', async ({ page }, testInfo) => {
  await seed(page)
  await ask(page, 'Groceries')
  await expect(dialog(page).getByRole('heading')).toHaveText('Delete "Groceries"?')
  await expect(dialog(page).locator('p')).toHaveText("Its 3 tasks will be deleted too. This can't be undone.")
  await expectNames(dialog(page).getByRole('button'), ['Cancel', 'Delete group'])
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk', 'Buy bread', 'Eggs'])
  for (const title of await titles(page).all()) await expect(title).toBeVisible()
  await proof(page, testInfo, 'AC170')

  await dialogButton(page, 'Delete group').click()
  await expectNoQuestion(page)
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveText(['Call mom'])
})

test('AC170: the second click of a double-click does not confirm the question', async ({ page }) => {
  await seed(page)
  await ask(page, 'Groceries')
  const box = (await dialogButton(page, 'Delete group').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await expect(dialog(page)).toBeVisible()
  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk', 'Buy bread', 'Eggs'])

  await dialogButton(page, 'Delete group').click()
  await expectNoQuestion(page)
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveText(['Call mom'])
})

test('AC171: with one task the text is in the singular', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Email boss', { groupId: 'g1' })], [{ id: 'g1', name: 'Work' }])
  await ask(page, 'Work')
  await expect(dialog(page).getByRole('heading')).toHaveText('Delete "Work"?')
  await expect(dialog(page).locator('p')).toHaveText("Its 1 task will be deleted too. This can't be undone.")
  await proof(page, testInfo, 'AC171')
})

test('AC171: done tasks count too', async ({ page }) => {
  await seed(
    page,
    [task('t1', 'Email boss', { groupId: 'g1', done: true, completedAt: 2 })],
    [{ id: 'g1', name: 'Work' }],
  )
  await ask(page, 'Work')
  await expect(dialog(page).locator('p')).toHaveText("Its 1 task will be deleted too. This can't be undone.")
})

test('AC172: during a search the number includes the hidden tasks', async ({ page }, testInfo) => {
  await seed(page)
  const search = page.getByRole('searchbox', { name: 'Search tasks' })
  await search.fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await ask(page, 'Groceries')
  await expect(dialog(page).locator('p')).toHaveText("Its 3 tasks will be deleted too. This can't be undone.")
  await proof(page, testInfo, 'AC172')

  await dialogButton(page, 'Delete group').click()
  await search.fill('')
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveText(['Call mom'])
})

test('AC173: Cancel changes nothing', async ({ page }, testInfo) => {
  await seed(page)
  const before = [await stored(page, TASKS_KEY), await stored(page, GROUPS_KEY)]
  await ask(page, 'Groceries')
  await dialogButton(page, 'Cancel').click()
  await expectNoQuestion(page)
  await expectNothingDeleted(page)
  await expect(page.getByRole('list', { name: 'Groceries' }).locator('.task-title')).toHaveText([
    'Buy milk',
    'Buy bread',
    'Eggs',
  ])
  expect([await stored(page, TASKS_KEY), await stored(page, GROUPS_KEY)]).toEqual(before)
  await button(page, 'Delete Eggs').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC173')
})

test('AC190: the dialog opens with the focus on Cancel and keeps it inside', async ({ page }, testInfo) => {
  await seed(page)
  // Opened by keyboard, so that the focus ring on Cancel shows in the picture.
  await button(page, 'Delete Groceries').focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toBeVisible()
  await expect(dialogButton(page, 'Cancel')).toBeFocused()
  await proof(page, testInfo, 'AC190')
  for (const [key, name] of [
    ['Tab', 'Delete group'],
    ['Tab', 'Cancel'],
    ['Shift+Tab', 'Delete group'],
    ['Shift+Tab', 'Cancel'],
  ] as const) {
    await page.keyboard.press(key)
    await expect(dialogButton(page, name)).toBeFocused()
  }
  for (let i = 1; i <= 6; i++) {
    await page.keyboard.press('Tab')
    const inside = await dialog(page).evaluate((el) => el.contains(document.activeElement))
    expect(inside, `focus inside the dialog after ${i} more Tabs`).toBe(true)
  }
})

test('AC191: Cancel and Esc close the dialog and return the focus, and a click behind does nothing', async ({
  page,
}, testInfo) => {
  await seed(page)
  await ask(page, 'Groceries')
  await page.keyboard.press('Escape')
  await expectNoQuestion(page)
  await expectNothingDeleted(page)
  await expect(button(page, 'Delete Groceries')).toBeFocused()

  await ask(page, 'Groceries')
  await dialogButton(page, 'Cancel').click()
  await expectNoQuestion(page)
  await expectNothingDeleted(page)
  await expect(button(page, 'Delete Groceries')).toBeFocused()

  await ask(page, 'Groceries')
  await page.mouse.click(2, 2)
  await expect(dialog(page)).toBeVisible()
  await expect(dialogButton(page, 'Cancel')).toBeFocused()
  await proof(page, testInfo, 'AC191')
})

test('AC191: a press on the page behind or on the text keeps the keys working', async ({ page }) => {
  await seed(page)
  const pressBehind = () => page.mouse.click(2, 2)
  const pressText = () => dialog(page).locator('p').click()
  for (const press of [pressBehind, pressText]) {
    await ask(page, 'Groceries')
    await press()
    await expect(dialogButton(page, 'Cancel')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(dialogButton(page, 'Delete group')).toBeFocused()
    await press()
    await expect(dialogButton(page, 'Delete group')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(dialogButton(page, 'Cancel')).toBeFocused()
    await press()
    await page.keyboard.press('Escape')
    await expectNoQuestion(page)
    await expectNothingDeleted(page)
  }
})

test('AC192: a held Enter does not answer the question', async ({ page }, testInfo) => {
  await seed(page)
  await button(page, 'Delete Groceries').focus()
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.down('Enter')
    await expect(dialog(page)).toBeVisible()
    await expect(dialogButton(page, 'Cancel')).toBeFocused()
  }
  await proof(page, testInfo, 'AC192')
  await page.keyboard.up('Enter')
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expectNoQuestion(page)
  await expectNothingDeleted(page)
  await expect(button(page, 'Delete Groceries')).toBeFocused()
})

test('AC192: holding Enter on Cancel does not open the question again', async ({ page }) => {
  await seed(page)
  await ask(page, 'Groceries')
  await expect(dialogButton(page, 'Cancel')).toBeFocused()
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.down('Enter')
    await expect(button(page, 'Delete Groceries')).toBeFocused()
    await expectNoQuestion(page)
  }
  await page.keyboard.up('Enter')
  await expectNoQuestion(page)
  await expectNothingDeleted(page)
})

test('AC193: the dialog is announced with its title and text', async ({ page }, testInfo) => {
  await seed(page)
  await ask(page, 'Groceries')
  await expect(dialog(page)).toHaveCount(1)
  await expect(dialog(page)).toHaveAccessibleName('Delete "Groceries"?')
  await expect(dialog(page)).toHaveAccessibleDescription("Its 3 tasks will be deleted too. This can't be undone.")
  await expect(dialog(page)).toHaveAttribute('aria-modal', 'true')
  await proof(page, testInfo, 'AC193')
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

test('AC174: a deleted group leaves the picker and a deleted picked group resets it', async ({ page }, testInfo) => {
  await seed(page)
  await picker(page).selectOption({ label: 'Groceries' })
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expectPicker(page, 'No group', ['No group', 'Home'])
  await addTask(page, 'Rice')
  await expect(page.getByRole('list', { name: 'Tasks' }).locator('.task-title')).toHaveText(['Rice', 'Call mom'])
  await expectPicker(page, 'No group', ['No group', 'Home'])
  await expect(titles(page).first()).toBeInViewport()
  await expect(picker(page)).toBeInViewport()
  await proof(page, testInfo, 'AC174')
  // A task that still names the deleted group also shows in no group, so look at what is saved.
  const rice = JSON.parse((await stored(page, TASKS_KEY))!).find((t: { title: string }) => t.title === 'Rice')
  expect(rice).not.toHaveProperty('groupId')

  await seed(page)
  await picker(page).selectOption({ label: 'Home' })
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expectPicker(page, 'Home', ['No group', 'Home'])
})

test('AC176: deleting something else leaves the edit open', async ({ page }, testInfo) => {
  await seed(page)
  const field = page.getByRole('textbox', { name: 'Task title' })
  await button(page, 'Edit Buy milk').click()
  await field.fill('Oat milk')
  await button(page, 'Delete Call mom').click()
  await expect(titles(page)).toHaveText(['Buy bread', 'Eggs'])
  await expect(field).toHaveValue('Oat milk')
  await button(page, 'Delete Home').click()
  await expect(headings(page)).toHaveText(['Groceries'])
  await expect(field).toHaveValue('Oat milk')

  await ask(page, 'Groceries')
  await dialogButton(page, 'Cancel').click()
  await expectNoQuestion(page)
  await expect(field).toHaveValue('Oat milk')
  await field.scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC176')
})

test('AC176: a rename stays open when another group is deleted with its tasks', async ({ page }) => {
  await seed(page)
  const field = page.getByRole('textbox', { name: 'Group name' })
  await button(page, 'Rename Home').click()
  await field.fill('House')
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expectNoQuestion(page)
  await expect(button(page, 'Delete Groceries')).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Call mom'])
  await expect(field).toHaveValue('House')
})

test('AC176: an edit of a task outside the deleted group stays open', async ({ page }) => {
  await seed(page)
  const field = page.getByRole('textbox', { name: 'Task title' })
  await button(page, 'Edit Call mom').click()
  await field.fill('Call dad')
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expectNoQuestion(page)
  await expect(headings(page)).toHaveText(['Home'])
  await expect(field).toHaveValue('Call dad')
})

test('AC177: deleting the group of the task being edited ends the edit', async ({ page }, testInfo) => {
  await seed(page)
  const field = page.getByRole('textbox', { name: 'Task title' })
  await button(page, 'Edit Buy milk').click()
  await field.fill('Oat milk')
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expectNoQuestion(page)
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveText(['Call mom'])
  await expect(field).toHaveCount(0)
  await expect(page.getByText(/Oat milk|Buy milk/)).toHaveCount(0)
  await expect(page.locator('[id^="pencil-"]')).toHaveCount(2)
  await expect(page.locator('[id^="pencil-"]:focus')).toHaveCount(0)
  await button(page, 'Delete Home').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC177')

  await button(page, 'Edit Call mom').click()
  await expect(field).toHaveValue('Call mom')
})

test('AC178: a group stays when its last task is deleted', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Email boss', { groupId: 'g1' })], [{ id: 'g1', name: 'Work' }])
  await button(page, 'Delete Email boss').click()
  await expectNoQuestion(page)
  await expect(titles(page)).toHaveCount(0)
  await expect(headings(page)).toHaveText(['Work'])
  const work = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Work' }) })
  await expect(work.getByText('No tasks in this group.', { exact: true })).toBeVisible()
  await proof(page, testInfo, 'AC178')
})

test('AC179: the empty state shows when nothing is left', async ({ page }, testInfo) => {
  const emptyState = page.getByText('Nothing to do. Add your first task.', { exact: true })
  await seed(page, [], [HOME])
  await expect(emptyState).toHaveCount(0)
  await button(page, 'Delete Home').click()
  await expect(emptyState).toBeVisible()
  await expect(headings(page)).toHaveCount(0)
  await proof(page, testInfo, 'AC179')

  await seed(page, [task('t4', 'Call mom')], [])
  await expect(emptyState).toHaveCount(0)
  await button(page, 'Delete Call mom').click()
  await expect(emptyState).toBeVisible()
  await expect(titles(page)).toHaveCount(0)
})

test('AC180: during a search the no-match text shows when no remaining task matches', async ({ page }, testInfo) => {
  const search = page.getByRole('searchbox', { name: 'Search tasks' })
  const noMatch = page.getByText('No tasks match your search.', { exact: true })
  await seed(page)
  await search.fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await button(page, 'Delete Buy milk').click()
  await expect(noMatch).toBeVisible()
  await expect(titles(page)).toHaveCount(0)
  await proof(page, testInfo, 'AC180')

  await seed(page)
  await search.fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expect(noMatch).toBeVisible()
  await expect(titles(page)).toHaveCount(0)
  await search.fill('')
  await expect(noMatch).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Call mom'])
  await expect(headings(page)).toHaveText(['Home'])
})

test('AC181: the name of a deleted group is free again', async ({ page }, testInfo) => {
  await seed(page)
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expect(headings(page)).toHaveText(['Home'])
  const field = page.getByRole('textbox', { name: 'New group' })
  await field.fill('groceries')
  await field.press('Enter')
  await expect(headings(page)).toHaveText(['Home', 'groceries'])
  await expect(page.getByRole('alert')).toHaveCount(0)
  const last = page.locator('section').last()
  await expect(last.getByRole('heading')).toHaveText('groceries')
  await expect(last.getByText('No tasks in this group.', { exact: true })).toBeVisible()
  await last.scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC181')
})

test('AC189: deletes are still there after a reload and the saved format is the same', async ({ page }, testInfo) => {
  await seed(page)
  await ask(page, 'Groceries')
  await dialogButton(page, 'Delete group').click()
  await expect(headings(page)).toHaveText(['Home'])
  await page.reload()
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveText(['Call mom'])
  expect(await stored(page, TASKS_KEY)).toBe(JSON.stringify([task('t4', 'Call mom')]))
  expect(await stored(page, GROUPS_KEY)).toBe(JSON.stringify([HOME]))
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys.sort()).toEqual([GROUPS_KEY, TASKS_KEY].sort())
  await button(page, 'Delete Home').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC189')

  await button(page, 'Delete Call mom').click()
  await expect(titles(page)).toHaveCount(0)
  await page.reload()
  await expect(headings(page)).toHaveText(['Home'])
  await expect(titles(page)).toHaveCount(0)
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
  await expect(page.locator('img')).toHaveCount(1)
  await expect(title.locator('img')).toHaveCount(1)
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
