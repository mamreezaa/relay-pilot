import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const TITLE_MSG = 'Keep it under 200 characters.'
const LENGTH_MSG = 'Group name must be 1-50 characters'
const TAKEN_MSG = 'A group with this name already exists'
const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

const GROCERIES = { id: 'g1', name: 'Groceries' }
const WORK = { id: 'g2', name: 'Work' }

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

async function seed(page: Page, tasks: object[], groups: object[] = []) {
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

function editField(page: Page) {
  return page.getByRole('textbox', { name: 'Task title' })
}

function nameField(page: Page) {
  return page.getByRole('textbox', { name: 'Group name' })
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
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

function search(page: Page) {
  return page.getByRole('searchbox', { name: 'Search tasks' })
}

function task(id: string, title: string, extra: Record<string, unknown> = {}) {
  return { id, title, done: false, createdAt: 1, completedAt: null, ...extra }
}

function selectedText(field: Locator) {
  return field.evaluate((el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!))
}

async function expectErrorUnder(page: Page, field: Locator, message: string) {
  const alert = page.getByRole('alert')
  await expect(alert).toHaveText(message)
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription(message)
  await alert.scrollIntoViewIfNeeded()
  const fieldBox = (await field.boundingBox())!
  const alertBox = (await alert.boundingBox())!
  expect(alertBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height)
}

test('AC109: every task and group heading has exactly one pencil', async ({ page }, testInfo) => {
  await seed(
    page,
    [
      task('t1', 'Call mom'),
      task('t2', 'Buy milk', { groupId: 'g1' }),
      task('t3', 'Eggs', { groupId: 'g1', done: true, completedAt: 2 }),
    ],
    [GROCERIES],
  )
  const pencils = page.getByRole('button', { name: /^(Edit|Rename)\b/ })
  const names = ['Edit Call mom', 'Rename Groceries', 'Edit Buy milk', 'Edit Eggs']
  await expect(pencils).toHaveCount(names.length)
  for (const [i, name] of names.entries()) {
    await expect(pencils.nth(i)).toHaveAccessibleName(name)
  }
  await expect(headings(page)).toHaveCount(1)
  expect(await headings(page).textContent()).toBe('Groceries')
  await expect(headings(page)).toHaveAccessibleName('Groceries')
  await expect(headings(page).getByRole('button')).toHaveCount(0)
  await button(page, 'Edit Eggs').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC109')
})

test('AC110: the pencil opens a focused field with the text selected', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  await button(page, 'Edit Buy milk').click()
  await expect(editField(page)).toHaveValue('Buy milk')
  await expect(editField(page)).toBeFocused()
  expect(await selectedText(editField(page))).toBe('Buy milk')
  await expect(button(page, 'Save')).toBeVisible()
  await expect(button(page, 'Cancel')).toBeVisible()
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC110')
  await page.keyboard.type('Oat milk')
  await expect(editField(page)).toHaveValue('Oat milk')

  await button(page, 'Rename Groceries').click()
  await expect(nameField(page)).toHaveValue('Groceries')
  await expect(nameField(page)).toBeFocused()
  expect(await selectedText(nameField(page))).toBe('Groceries')
  await expect(button(page, 'Save')).toBeVisible()
  await expect(button(page, 'Cancel')).toBeVisible()
})

test('AC111: Save and Enter save the trimmed text and close the field', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('  Oat milk  ')
  await expect(editField(page)).toHaveValue('  Oat milk  ')
  await button(page, 'Save').click()
  await expect(editField(page)).toHaveCount(0)
  expect(await titles(page).allTextContents()).toEqual(['Oat milk'])

  await button(page, 'Edit Oat milk').click()
  await page.keyboard.type('Soy milk')
  await page.keyboard.press('Enter')
  await expect(editField(page)).toHaveCount(0)
  expect(await titles(page).allTextContents()).toEqual(['Soy milk'])
  await titles(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC111')
})

test('AC112: Cancel and Esc bring back the old text', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')])
  const before = await stored(page, TASKS_KEY)
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await expect(editField(page)).toHaveValue('Oat milk')
  await button(page, 'Cancel').click()
  await expect(editField(page)).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Buy milk'])

  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await expect(editField(page)).toHaveValue('Oat milk')
  await page.keyboard.press('Escape')
  await expect(editField(page)).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Buy milk'])
  expect(await stored(page, TASKS_KEY)).toBe(before)
  await titles(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC112')
})

test('AC113: starting another edit drops the first one', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')], [WORK])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await expect(editField(page)).toHaveValue('Oat milk')
  await button(page, 'Rename Work').click()
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(editField(page)).toHaveCount(0)
  await expect(nameField(page)).toHaveCount(1)
  await expect(nameField(page)).toHaveValue('Work')
  await nameField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC113')

  await page.keyboard.type('Office')
  await expect(nameField(page)).toHaveValue('Office')
  await button(page, 'Edit Buy milk').click()
  await expect(headings(page)).toHaveText(['Work'])
  await expect(nameField(page)).toHaveCount(0)
  await expect(editField(page)).toHaveCount(1)
  await expect(editField(page)).toHaveValue('Buy milk')
})

test('AC114: an open edit survives adding, creating, clicking elsewhere and searching', async ({
  page,
}, testInfo) => {
  await seed(
    page,
    [task('t1', 'Buy milk', { groupId: 'g1' }), task('t2', 'Email boss', { groupId: 'g2' })],
    [GROCERIES, WORK],
  )
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')

  const newTask = page.getByRole('textbox', { name: 'New task' })
  await newTask.fill('Call dad')
  await newTask.press('Enter')
  await expect(titles(page).filter({ hasText: 'Call dad' })).toBeVisible()
  await expect(editField(page)).toHaveValue('Oat milk')

  await page.getByRole('textbox', { name: 'New group' }).fill('Home')
  await button(page, 'Create group').click()
  await expect(headings(page)).toHaveText(['Groceries', 'Work', 'Home'])
  await expect(editField(page)).toHaveValue('Oat milk')

  // The page's left padding holds nothing.
  await page.mouse.click(2, 300)
  await expect(editField(page)).toHaveValue('Oat milk')

  await search(page).click()
  await page.keyboard.type('boss')
  await expect(titles(page)).toHaveText(['Email boss'])
  await expect(editField(page)).toHaveCount(0)
  for (let i = 0; i < 'boss'.length; i++) await page.keyboard.press('Backspace')
  await expect(search(page)).toHaveValue('')
  await expect(editField(page)).toHaveValue('Oat milk')
  await expect(search(page)).toBeFocused()
  const saved = JSON.parse((await stored(page, TASKS_KEY))!) as { id: string; title: string }[]
  expect(saved.find((t) => t.id === 't1')!.title).toBe('Buy milk')
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC114')
})

test('AC115: empty text cannot be saved', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')])
  const before = await stored(page, TASKS_KEY)
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.press('Backspace')
  await expect(editField(page)).toHaveValue('')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(editField(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.keyboard.type('   ')
  await expect(editField(page)).toHaveValue('   ')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(editField(page)).toHaveValue('   ')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await stored(page, TASKS_KEY)).toBe(before)
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC115')
})

test('AC115: an empty group name cannot be saved', async ({ page }) => {
  await seed(page, [], [WORK])
  await button(page, 'Rename Work').click()
  await page.keyboard.press('Backspace')
  await expect(nameField(page)).toHaveValue('')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.type('   ')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toHaveValue('   ')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('AC116: a title over 200 characters is rejected and 200 emoji are saved', async ({ page }, testInfo) => {
  const long = 'a'.repeat(201)
  await seed(page, [task('t1', 'Buy milk')])
  const before = await stored(page, TASKS_KEY)
  await button(page, 'Edit Buy milk').click()
  await editField(page).fill(long)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await editField(page).press('Enter')
  await expectErrorUnder(page, editField(page), TITLE_MSG)
  await expect(editField(page)).toHaveValue(long)
  expect(await stored(page, TASKS_KEY)).toBe(before)
  await proof(page, testInfo, 'AC116')

  const emoji = '👍'.repeat(200)
  await editField(page).fill(emoji)
  await editField(page).press('Enter')
  await expect(editField(page)).toHaveCount(0)
  await expect(titles(page)).toHaveText([emoji])
})

test('AC118: a group name that is taken or too long is rejected', async ({ page }, testInfo) => {
  await seed(page, [], [GROCERIES, WORK])
  const before = await stored(page, GROUPS_KEY)

  // Each name starts from a fresh edit, so no message is left over from the one before.
  async function rejects(name: string, message: string) {
    await button(page, 'Rename Groceries').click()
    await nameField(page).fill(name)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await nameField(page).press('Enter')
    await expectErrorUnder(page, nameField(page), message)
    await expect(nameField(page)).toHaveValue(name)
  }

  await rejects('Work', TAKEN_MSG)
  await proof(page, testInfo, 'AC118')
  await nameField(page).press('Escape')
  await rejects(' work ', TAKEN_MSG)
  await nameField(page).press('Escape')
  await rejects('a'.repeat(51), LENGTH_MSG)
  await nameField(page).press('Escape')
  await expect(headings(page)).toHaveText(['Groceries', 'Work'])
  expect(await stored(page, GROUPS_KEY)).toBe(before)
})

test('AC119: a group may change only its case, and accents count as different', async ({ page }, testInfo) => {
  await seed(page, [], [{ id: 'g1', name: 'groceries' }, { id: 'g2', name: 'Cafe' }, { id: 'g3', name: 'Work' }])
  await button(page, 'Rename groceries').click()
  await page.keyboard.type('Groceries')
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toHaveCount(0)
  await expect(headings(page)).toHaveText(['Groceries', 'Cafe', 'Work'])

  await button(page, 'Rename Work').click()
  await page.keyboard.type('Café')
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toHaveCount(0)
  await expect(headings(page)).toHaveText(['Groceries', 'Cafe', 'Café'])
  const saved = JSON.parse((await stored(page, GROUPS_KEY))!) as { name: string }[]
  expect(saved.map((g) => g.name)).toEqual(['Groceries', 'Cafe', 'Café'])
  await headings(page).last().scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC119')
})

test('AC120: the message stays until the text is valid', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')])
  await button(page, 'Edit Buy milk').click()
  await editField(page).fill('a'.repeat(202))
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText(TITLE_MSG)
  // Save took the focus, so click back into the text, as a person would.
  await editField(page).click()
  await page.keyboard.press('Backspace')
  await expect(editField(page)).toHaveValue('a'.repeat(201))
  await expect(page.getByRole('alert')).toHaveText(TITLE_MSG)
  await page.keyboard.press('Backspace')
  await expect(editField(page)).toHaveValue('a'.repeat(200))
  await expect(page.getByRole('alert')).toHaveCount(0)
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC120')
})
