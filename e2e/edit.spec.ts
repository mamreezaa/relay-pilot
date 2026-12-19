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

async function expectEditFitsWidth(page: Page, field: Locator) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  for (const control of [field, button(page, 'Save'), button(page, 'Cancel')]) {
    await control.scrollIntoViewIfNeeded()
    await expect(control).toBeInViewport({ ratio: 1 })
  }
}

// Pastes at the field's own selection, as a person would.
async function paste(field: Locator, text: string) {
  await field.evaluate((el, t) => {
    const dt = new DataTransfer()
    dt.setData('text/plain', t)
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
    // Firefox ignores clipboardData in the ClipboardEvent init dict, so always define it on the instance.
    Object.defineProperty(ev, 'clipboardData', { value: dt })
    el.dispatchEvent(ev)
  }, text)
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

test('AC110: holding Enter on the pencil opens the edit and keeps it open', async ({ page }) => {
  await seed(page, [task('t1', 'Buy milk')])
  await button(page, 'Edit Buy milk').focus()
  // Checked after every press: a toggle per repeat would end in the right state on every other one.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.down('Enter')
    await expect(editField(page)).toBeFocused()
  }
  await page.keyboard.up('Enter')
  await expect(editField(page)).toHaveValue('Buy milk')
  await expect(editField(page)).toBeFocused()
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

test('AC111: holding Enter saves once and does not reopen the edit', async ({ page }) => {
  await seed(page, [task('t1', 'Buy milk')])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  // Checked after every press: a toggle per repeat would end in the right state on every other one.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.down('Enter')
    await expect(button(page, 'Edit Oat milk')).toBeFocused()
  }
  await page.keyboard.up('Enter')
  await expect(editField(page)).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Oat milk'])
  await expect(button(page, 'Edit Oat milk')).toBeFocused()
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

  // The page's left padding holds nothing. This click takes the focus out of the field.
  await expect(editField(page)).toBeFocused()
  await page.mouse.click(2, 300)
  await expect(editField(page)).not.toBeFocused()
  await expect(editField(page)).toHaveValue('Oat milk')

  const newTask = page.getByRole('textbox', { name: 'New task' })
  await newTask.fill('Call dad')
  await newTask.press('Enter')
  await expect(titles(page).filter({ hasText: 'Call dad' })).toBeVisible()
  await expect(editField(page)).toHaveValue('Oat milk')

  await page.getByRole('textbox', { name: 'New group' }).fill('Home')
  await button(page, 'Create group').click()
  await expect(headings(page)).toHaveText(['Groceries', 'Work', 'Home'])
  await expect(editField(page)).toHaveValue('Oat milk')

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
  const before = await stored(page, GROUPS_KEY)
  await button(page, 'Rename Work').click()
  await page.keyboard.press('Backspace')
  await expect(nameField(page)).toHaveValue('')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.keyboard.type('   ')
  await expect(nameField(page)).toHaveValue('   ')
  await expect(button(page, 'Save')).toBeDisabled()
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toHaveValue('   ')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await stored(page, GROUPS_KEY)).toBe(before)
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
  const saved = JSON.parse((await stored(page, TASKS_KEY))!) as { title: string }[]
  expect(saved.map((t) => t.title)).toEqual([emoji])
})

test('AC116: a 200-character title and an error do not scroll the page sideways in edit mode', async ({
  page,
}) => {
  const title = 'W'.repeat(200)
  await seed(page, [task('t1', title, { groupId: 'g1' })], [GROCERIES])
  await button(page, `Edit ${title}`).click()
  await editField(page).fill(`${title}W`)
  await page.keyboard.press('Enter')
  await expectErrorUnder(page, editField(page), TITLE_MSG)
  await expectEditFitsWidth(page, editField(page))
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

test('AC118: a 50 x W group name and an error do not scroll the page sideways in edit mode', async ({
  page,
}) => {
  const name = 'W'.repeat(50)
  await seed(page, [], [{ id: 'g1', name }, WORK])
  await button(page, `Rename ${name}`).click()
  await nameField(page).fill(`${name}W`)
  await page.keyboard.press('Enter')
  await expectErrorUnder(page, nameField(page), LENGTH_MSG)
  await expectEditFitsWidth(page, nameField(page))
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

test('AC122: a task keeps its place, group and done state', async ({ page }, testInfo) => {
  await seed(
    page,
    [
      task('t1', 'Buy milk', { groupId: 'g1', createdAt: 1 }),
      task('t2', 'Eggs', { groupId: 'g1', createdAt: 2, done: true, completedAt: 3 }),
      task('t3', 'Buy bread', { groupId: 'g1', createdAt: 4 }),
    ],
    [GROCERIES],
  )
  const inGroceries = page.getByRole('list', { name: 'Groceries' }).locator('.task-title')
  await expect(inGroceries).toHaveText(['Buy bread', 'Buy milk', 'Eggs'])

  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await page.keyboard.press('Enter')
  await button(page, 'Edit Eggs').click()
  await page.keyboard.type('Brown eggs')
  await page.keyboard.press('Enter')

  await expect(inGroceries).toHaveText(['Buy bread', 'Oat milk', 'Brown eggs'])
  await expect(titles(page)).toHaveCount(3)
  await expect(page.getByRole('checkbox', { name: 'Brown eggs' })).toBeChecked()
  await expect(inGroceries.last()).toHaveCSS('text-decoration-line', 'line-through')
  await expect(page.getByRole('checkbox', { name: 'Oat milk' })).not.toBeChecked()
  await expect(inGroceries.nth(1)).toHaveCSS('text-decoration-line', 'none')
  await inGroceries.last().scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC122')
})

test('AC123: a renamed group changes its heading and the picker, and keeps its place and tasks', async ({
  page,
}, testInfo) => {
  await seed(
    page,
    [task('t1', 'Buy milk', { groupId: 'g1' }), task('t2', 'Email boss', { groupId: 'g2' })],
    [GROCERIES, WORK],
  )
  const picker = page.getByRole('combobox', { name: 'Group' })
  await picker.selectOption('Groceries')
  await button(page, 'Rename Groceries').click()
  await page.keyboard.type('Food')
  await page.keyboard.press('Enter')

  await expect(headings(page)).toHaveText(['Food', 'Work'])
  await expect(picker.locator('option')).toHaveText(['No group', 'Food', 'Work'])
  await expect(picker.locator('option:checked')).toHaveText('Food')
  const inFood = page.getByRole('list', { name: 'Food' }).locator('.task-title')
  await expect(inFood).toHaveText(['Buy milk'])

  await page.getByRole('textbox', { name: 'New task' }).fill('Rice')
  await page.keyboard.press('Enter')
  await expect(inFood).toHaveText(['Rice', 'Buy milk'])
  await expect(page.getByRole('list', { name: 'Work' }).locator('.task-title')).toHaveText(['Email boss'])
  await inFood.first().scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC123')
})

test('AC124: search uses the new title at once', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk'), task('t2', 'Call mom')])
  await search(page).fill('milk')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Buy rice')
  await page.keyboard.press('Enter')
  await expect(page.getByText('No tasks match your search.', { exact: true })).toBeVisible()
  await expect(titles(page)).toHaveCount(0)

  await search(page).fill('rice')
  await expect(titles(page)).toHaveText(['Buy rice'])
  await titles(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC124')
})

test('AC134: edits survive a reload, and only the text changed in storage', async ({ page }, testInfo) => {
  await seed(
    page,
    [
      task('t1', 'Buy milk', { groupId: 'g1' }),
      task('t2', 'Eggs', { groupId: 'g1', createdAt: 2, done: true, completedAt: 3 }),
      task('t3', 'Call mom', { createdAt: 4 }),
    ],
    [GROCERIES, WORK],
  )
  const tasksBefore = JSON.parse((await stored(page, TASKS_KEY))!) as { id: string }[]
  const groupsBefore = JSON.parse((await stored(page, GROUPS_KEY))!) as { id: string }[]

  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await page.keyboard.press('Enter')
  await button(page, 'Rename Groceries').click()
  await page.keyboard.type('Food')
  await page.keyboard.press('Enter')
  await expect(headings(page)).toHaveText(['Food', 'Work'])
  await page.reload()

  await expect(titles(page)).toHaveText(['Call mom', 'Oat milk', 'Eggs'])
  await expect(headings(page)).toHaveText(['Food', 'Work'])
  expect(JSON.parse((await stored(page, TASKS_KEY))!)).toEqual(
    tasksBefore.map((t) => (t.id === 't1' ? { ...t, title: 'Oat milk' } : t)),
  )
  expect(JSON.parse((await stored(page, GROUPS_KEY))!)).toEqual(
    groupsBefore.map((g) => (g.id === 'g1' ? { ...g, name: 'Food' } : g)),
  )
  await titles(page).last().scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC134')
})

test('AC135: an older list opens as it is, and an unchanged save writes nothing', async ({
  page,
}, testInfo) => {
  // The app writes JSON without spaces, so any write would change this string.
  const raw = '[ { "id": "t1", "title": "Buy milk", "done": false, "createdAt": 1, "completedAt": null } ]'
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [TASKS_KEY, raw])
  await page.reload()
  await expect(titles(page)).toHaveText(['Buy milk'])

  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type(' Buy milk ')
  await expect(editField(page)).toHaveValue(' Buy milk ')
  await button(page, 'Save').click()
  await expect(editField(page)).toHaveCount(0)
  expect(await titles(page).allTextContents()).toEqual(['Buy milk'])
  expect(await stored(page, TASKS_KEY)).toBe(raw)
  expect(await stored(page, GROUPS_KEY)).toBeNull()
  await titles(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC135')
})

test('AC136: pasted line breaks become spaces', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  await button(page, 'Edit Buy milk').click()
  expect(await selectedText(editField(page))).toBe('Buy milk')
  await paste(editField(page), 'Oat\nmilk')
  await expect(editField(page)).toHaveValue('Oat milk')
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC136')
  await page.keyboard.press('Enter')
  await expect(editField(page)).toHaveCount(0)
  await expect(titles(page)).toHaveText(['Oat milk'])

  await button(page, 'Rename Groceries').click()
  expect(await selectedText(nameField(page))).toBe('Groceries')
  await paste(nameField(page), 'Food\r\nshop')
  await expect(nameField(page)).toHaveValue('Food shop')
  await page.keyboard.press('Enter')
  await expect(nameField(page)).toHaveCount(0)
  await expect(headings(page)).toHaveText(['Food shop'])
})

test('AC137: Delete is hidden only on the task being edited', async ({ page }, testInfo) => {
  await seed(
    page,
    [task('t1', 'Buy milk', { groupId: 'g1' }), task('t2', 'Buy bread', { groupId: 'g1', createdAt: 2 })],
    [GROCERIES],
  )
  const deletes = page.getByRole('button', { name: /^Delete\b/ })
  await button(page, 'Edit Buy milk').click()
  await expect(editField(page)).toBeVisible()
  await expect(deletes).toHaveCount(2)
  await expect(deletes.nth(0)).toHaveAccessibleName('Delete Groceries')
  await expect(deletes.nth(1)).toHaveAccessibleName('Delete Buy bread')
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC137')

  await button(page, 'Rename Groceries').click()
  await expect(nameField(page)).toBeVisible()
  await expect(deletes).toHaveCount(2)
  await expect(deletes.nth(0)).toHaveAccessibleName('Delete Buy bread')
  await expect(deletes.nth(1)).toHaveAccessibleName('Delete Buy milk')
})

test("AC138: focus returns to the item's pencil after Enter and Esc", async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Edit Oat milk')).toBeFocused()
  await button(page, 'Edit Oat milk').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC138')

  await button(page, 'Rename Groceries').click()
  await expect(nameField(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Rename Groceries')).toBeFocused()
})

test("AC138: focus returns to the item's pencil after clicking Save and Cancel", async ({ page }) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await button(page, 'Save').click()
  await expect(button(page, 'Edit Oat milk')).toBeFocused()

  await button(page, 'Rename Groceries').click()
  await button(page, 'Cancel').click()
  await expect(button(page, 'Rename Groceries')).toBeFocused()
})

test('AC139: ticking a task that is being edited moves it and keeps the edit open', async ({
  page,
}, testInfo) => {
  await seed(page, [task('t1', 'Buy bread'), task('t2', 'Buy milk', { createdAt: 2 })])
  await expect(titles(page)).toHaveText(['Buy milk', 'Buy bread'])
  const rows = page.locator('li.task')
  await button(page, 'Edit Buy milk').click()
  await page.keyboard.type('Oat milk')
  await expect(rows.first().getByRole('textbox')).toHaveValue('Oat milk')

  await page.getByRole('checkbox', { name: 'Buy milk' }).click()
  await expect(rows.first().locator('.task-title')).toHaveText('Buy bread')
  await expect(rows.last().getByRole('checkbox')).toBeChecked()
  await expect(rows.last().getByRole('textbox', { name: 'Task title' })).toHaveValue('Oat milk')
  await editField(page).scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC139')

  await button(page, 'Save').click()
  await expect(titles(page)).toHaveText(['Buy bread', 'Oat milk'])
  await expect(page.getByRole('checkbox', { name: 'Oat milk' })).toBeChecked()
  await expect(titles(page).last()).toHaveCSS('text-decoration-line', 'line-through')
})

test('AC166: no out-of-scope control exists', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  const buttons = page.getByRole('button')
  const names = ['Create group', 'Rename Groceries', 'Delete Groceries', 'Edit Buy milk', 'Delete Buy milk']
  await expect(buttons).toHaveCount(names.length)
  for (const [i, name] of names.entries()) {
    await expect(buttons.nth(i)).toHaveAccessibleName(name)
  }
  await buttons.last().scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC166')
})
