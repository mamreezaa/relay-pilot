import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const TITLE_MSG = 'Keep it under 200 characters.'
const LENGTH_MSG = 'Group name must be 1-50 characters'
const TAKEN_MSG = 'A group with this name already exists'
const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

const GROCERIES = { id: 'g1', name: 'Groceries' }
const HOME = { id: 'g2', name: 'Home' }
const WIDE = { id: 'g3', name: 'W'.repeat(50) }

const PAGE = rgb('#F6F6F3')
const TEXT = rgb('#1A1A1A')
const MUTED = rgb('#6B6B66')
const CARD = rgb('#FFFFFF')
const CARD_BORDER = rgb('#E6E6E1')
const LINE = rgb('#ECECE7')
const CONTROL_BORDER = rgb('#D4D4CD')
const PLACEHOLDER = rgb('#76766F')
const ACCENT = rgb('#2F5BEA')
const ICON = rgb('#5F5F66')
const ERROR = rgb('#B3261E')
const DIALOG_TEXT = rgb('#55554F')
const DIM = 'rgba(26, 26, 26, 0.45)'

function rgb(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

async function seed(page: Page, tasks: object[], groups: object[] = []) {
  await page.goto('/')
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

function task(id: string, title: string, extra: Record<string, unknown> = {}) {
  return { id, title, done: false, createdAt: 1, completedAt: null, ...extra }
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

function taskField(page: Page) {
  return page.getByRole('textbox', { name: 'New task' })
}

function groupField(page: Page) {
  return page.getByRole('textbox', { name: 'New group' })
}

function picker(page: Page) {
  return page.getByRole('combobox', { name: 'Group' })
}

function search(page: Page) {
  return page.getByRole('searchbox', { name: 'Search tasks' })
}

function editField(page: Page) {
  return page.getByRole('textbox', { name: 'Task title' })
}

function nameField(page: Page) {
  return page.getByRole('textbox', { name: 'Group name' })
}

function row(page: Page, text: string) {
  return page.getByRole('listitem').filter({ hasText: text })
}

function dialog(page: Page) {
  return page.getByRole('alertdialog')
}

function title(page: Page) {
  return page.getByRole('heading', { level: 1, name: 'To-do' })
}

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  expect(found).not.toBeNull()
  return found!
}

// Sizes and positions may differ from the design by 1px.
function near(actual: number, expected: number, what: string) {
  expect(Math.abs(actual - expected), `${what}: ${actual}, expected ${expected}`).toBeLessThanOrEqual(1)
}

function middle(part: { y: number; height: number }) {
  return part.y + part.height / 2
}

function gap(above: { y: number; height: number }, below: { y: number }) {
  return below.y - (above.y + above.height)
}

function right(part: { x: number; width: number }) {
  return part.x + part.width
}

async function expectNoSidewaysScroll(page: Page, state: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, `sideways scroll ${state}`).toBeLessThanOrEqual(0)
}

async function expectEditControls(page: Page, field: Locator) {
  await expect(field).toHaveCSS('background-color', CARD)
  await expect(field).toHaveCSS('border', `2px solid ${ACCENT}`)
  await expect(field).toHaveCSS('padding', '0px 10px')
  await expect(field).toHaveCSS('font-size', '16px')
  const save = button(page, 'Save')
  await expect(save).toHaveCSS('background-color', ACCENT)
  await expect(save).toHaveCSS('color', CARD)
  await expect(save).toHaveCSS('border-width', '0px')
  await expect(save).toHaveCSS('opacity', '1')
  const cancel = button(page, 'Cancel')
  await expect(cancel).toHaveCSS('background-color', CARD)
  await expect(cancel).toHaveCSS('color', TEXT)
  await expect(cancel).toHaveCSS('border', `1px solid ${CONTROL_BORDER}`)
  for (const control of [save, cancel]) {
    await expect(control).toHaveCSS('padding', '0px 14px')
    await expect(control).toHaveCSS('font-size', '15px')
    await expect(control).toHaveCSS('font-weight', '600')
    await expect(control).toHaveCSS('cursor', 'pointer')
  }
  for (const control of [field, save, cancel]) {
    near((await box(control)).height, 44, 'height of an edit control')
    await expect(control).toHaveCSS('border-radius', '10px')
  }
}

// Field, Save and Cancel on one line, 8px apart, between the two edges.
async function expectOneLine(page: Page, field: Locator, left: number, end: number) {
  const fieldBox = await box(field)
  const saveBox = await box(button(page, 'Save'))
  const cancelBox = await box(button(page, 'Cancel'))
  near(fieldBox.x, left, 'left edge of the field')
  near(saveBox.x - right(fieldBox), 8, 'field to Save')
  near(cancelBox.x - right(saveBox), 8, 'Save to Cancel')
  near(right(cancelBox), end, 'right edge of Cancel')
  near(middle(saveBox), middle(fieldBox), 'vertical centre of Save')
  near(middle(cancelBox), middle(fieldBox), 'vertical centre of Cancel')
}

// The field fills the width between the two edges; the message, if any, and then the buttons follow.
async function expectStacked(
  page: Page,
  field: Locator,
  left: number,
  end: number,
  message?: string,
) {
  const fieldBox = await box(field)
  near(fieldBox.x, left, 'left edge of the field')
  near(right(fieldBox), end, 'right edge of the field')
  let above = fieldBox
  if (message !== undefined) {
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText(message)
    const alertBox = await box(alert)
    near(gap(fieldBox, alertBox), 8, 'field to message')
    above = alertBox
  }
  const saveBox = await box(button(page, 'Save'))
  const cancelBox = await box(button(page, 'Cancel'))
  near(gap(above, saveBox), 8, 'Save to the part above it')
  near(saveBox.x, left, 'left edge of Save')
  near(cancelBox.y, saveBox.y, 'top of Cancel')
  near(cancelBox.x - right(saveBox), 8, 'Save to Cancel')
  for (const part of [fieldBox, saveBox, cancelBox]) near(part.height, 44, 'height of an edit control')
}

async function expectRedError(page: Page, field: Locator, message: string) {
  await expect(field).toHaveCSS('border', `2px solid ${ERROR}`)
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription(message)
  const alert = page.getByRole('alert')
  await expect(alert).toHaveText(message)
  await expect(alert).toHaveCSS('color', ERROR)
  await expect(alert).toHaveCSS('font-size', '14px')
  await expect(alert).toHaveCSS('line-height', '20px')
  const fieldBox = await box(field)
  const alertBox = await box(alert)
  near(gap(fieldBox, alertBox), 8, 'field to message')
  near(alertBox.x, fieldBox.x, 'left edge of the message')
}

test('AC147: page, title and add card match the design', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(page, [task('t1', 'Call mom'), task('t2', 'Buy milk', { groupId: 'g1' })], [GROCERIES])

  await expect(page.locator('body')).toHaveCSS('background-color', PAGE)
  await expect(title(page)).toHaveCSS('font-size', '32px')
  await expect(title(page)).toHaveCSS('line-height', '40px')
  await expect(title(page)).toHaveCSS('font-weight', '700')
  await expect(title(page)).toHaveCSS('color', TEXT)

  const card = page.locator('.add-card')
  await expect(card).toHaveCSS('background-color', CARD)
  await expect(card).toHaveCSS('border', `1px solid ${CARD_BORDER}`)
  await expect(card).toHaveCSS('border-radius', '16px')
  await expect(card).toHaveCSS('padding', '20px')

  const titleBox = await box(title(page))
  const cardBox = await box(card)
  const searchBox = await box(search(page))
  const listBox = await box(page.getByRole('list', { name: 'Tasks' }))
  for (const part of [titleBox, cardBox, searchBox, listBox]) {
    near(part.width, 720, 'content width')
    near(part.x, (1280 - 720) / 2, 'content left edge')
  }
  const progressBox = await box(page.locator('.progress'))
  near(gap(titleBox, progressBox), 24, 'title to progress line')
  near(gap(progressBox, cardBox), 24, 'progress line to card')
  near(gap(cardBox, searchBox), 24, 'card to search field')
  near(gap(searchBox, listBox), 24, 'search field to list')

  // The line is the top border of the second row's form.
  const secondRow = page.locator('form').filter({ has: groupField(page) })
  await expect(secondRow).toHaveCSS('border-top', `1px solid ${LINE}`)
  const lineBox = await box(secondRow)
  near(gap(await box(taskField(page)), lineBox), 12, 'first row to line')
  near((await box(groupField(page))).y - lineBox.y, 13, 'line to second row')
  await proof(page, testInfo, 'AC147')
})

test('AC148: fields and Create group match the design', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk')])
  const fields = [taskField(page), groupField(page), search(page)]
  for (const control of [...fields, picker(page)]) {
    near((await box(control)).height, 44, 'control height')
    await expect(control).toHaveCSS('font-size', '16px')
    await expect(control).toHaveCSS('color', TEXT)
    await expect(control).toHaveCSS('background-color', CARD)
    await expect(control).toHaveCSS('border', `1px solid ${CONTROL_BORDER}`)
    await expect(control).toHaveCSS('border-radius', '10px')
  }
  for (const field of fields) {
    const placeholder = await field.evaluate((el) => {
      const { color, opacity } = getComputedStyle(el, '::placeholder')
      return { color, opacity }
    })
    expect(placeholder).toEqual({ color: PLACEHOLDER, opacity: '1' })
  }

  const create = button(page, 'Create group')
  await expect(create).toHaveCSS('background-color', CARD)
  await expect(create).toHaveCSS('border', `1px solid ${ACCENT}`)
  await expect(create).toHaveCSS('border-radius', '10px')
  await expect(create).toHaveCSS('color', ACCENT)
  await expect(create).toHaveCSS('font-size', '15px')
  await expect(create).toHaveCSS('font-weight', '600')

  const sideWidth = page.viewportSize()!.width <= 600 ? 128 : 160
  for (const [field, side] of [
    [taskField(page), picker(page)],
    [groupField(page), create],
  ]) {
    const fieldBox = await box(field)
    const sideBox = await box(side)
    near(sideBox.width, sideWidth, 'width of the control beside the field')
    near(sideBox.height, 44, 'height of the control beside the field')
    near(sideBox.y, fieldBox.y, 'top of the control beside the field')
    near(sideBox.x - (fieldBox.x + fieldBox.width), 8, 'gap in the row')
  }

  const icon = page.locator('.search svg')
  await expect(icon).toHaveAttribute('aria-hidden', 'true')
  await expect(icon).toHaveCSS('stroke', MUTED)
  const iconBox = await box(icon)
  const searchBox = await box(search(page))
  near(iconBox.x - searchBox.x, 14, 'left edge of the icon')
  near(iconBox.y + iconBox.height / 2, searchBox.y + searchBox.height / 2, 'centre of the icon')
  const textStart = await search(page).evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
  expect(iconBox.x + iconBox.width).toBeLessThan(searchBox.x + textStart)
  await proof(page, testInfo, 'AC148')
  await page.mouse.click(iconBox.x + iconBox.width / 2, iconBox.y + iconBox.height / 2)
  await expect(search(page)).toBeFocused()
})

test('AC148: a picked 50 x W group name does not change the size of the picker or the task field', async ({
  page,
}) => {
  const name = 'W'.repeat(50)
  await seed(page, [])
  // A native picker grows with its longest option, so measure before the group exists.
  const before = [await box(taskField(page)), await box(picker(page))]
  await groupField(page).fill(name)
  await button(page, 'Create group').click()
  await picker(page).selectOption({ label: name })
  await expect(picker(page).locator('option:checked')).toHaveText(name)
  expect([await box(taskField(page)), await box(picker(page))]).toEqual(before)
})

test('AC149: a task list is one card of rows', async ({ page }, testInfo) => {
  const names = ['Buy bread', 'Buy milk', 'Eggs']
  await seed(
    page,
    [
      task('t1', 'Buy bread', { groupId: 'g1', createdAt: 2 }),
      task('t2', 'Buy milk', { groupId: 'g1' }),
      task('t3', 'Eggs', { groupId: 'g1', done: true, completedAt: 2 }),
    ],
    [GROCERIES],
  )
  const list = page.getByRole('list', { name: 'Groceries' })
  await expect(list.locator('.task-title')).toHaveText(names)
  await expect(list).toHaveCSS('background-color', CARD)
  await expect(list).toHaveCSS('border', `1px solid ${CARD_BORDER}`)
  await expect(list).toHaveCSS('border-radius', '16px')
  const card = await box(list)

  for (const [i, name] of names.entries()) {
    const item = row(page, name)
    const itemBox = await box(item)
    near(itemBox.height, 64, `height of ${name}`)
    near(itemBox.y, card.y + 1 + i * 64, `top of ${name}`)
    near(itemBox.width, card.width - 2, `width of ${name}`)
    if (i === 0) await expect(item).toHaveCSS('border-top-width', '0px')
    else await expect(item).toHaveCSS('border-top', `1px solid ${LINE}`)

    const checkbox = item.getByRole('checkbox')
    await expect(checkbox).toHaveCSS('accent-color', ACCENT)
    const checkboxBox = await box(checkbox)
    near(checkboxBox.width, 20, 'checkbox width')
    near(checkboxBox.height, 20, 'checkbox height')
    near(checkboxBox.x - itemBox.x, 16, 'left edge of the checkbox')

    const text = item.locator('.task-title')
    await expect(text).toHaveCSS('font-size', '16px')
    await expect(text).toHaveCSS('line-height', '24px')
    const done = name === 'Eggs'
    await expect(text).toHaveCSS('color', done ? MUTED : TEXT)
    await expect(text).toHaveCSS('text-decoration-line', done ? 'line-through' : 'none')
    const textBox = await box(text)
    near(textBox.x - (checkboxBox.x + checkboxBox.width), 12, 'checkbox to title')

    const last = await box(button(page, `Delete ${name}`))
    near(itemBox.x + itemBox.width - (last.x + last.width), 8, 'right edge of Delete')
    for (const part of [checkboxBox, textBox, last]) {
      near(middle(part), middle(itemBox), `vertical centre in ${name}`)
    }
  }
  await proof(page, testInfo, 'AC149')
})

test('AC149: a 200-character title at 375px keeps the checkbox and the icon buttons at full size inside the card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 })
  const unbroken = 'W'.repeat(200)
  const worded = 'Buy milk '.repeat(23).slice(0, 200)
  await seed(page, [task('t1', unbroken), task('t2', worded)])
  const card = await box(page.getByRole('list', { name: 'Tasks' }))
  expect(card.x + card.width).toBeLessThanOrEqual(375)

  for (const name of [unbroken, worded]) {
    const item = row(page, name)
    const itemBox = await box(item)
    expect(itemBox.height, 'the title wraps').toBeGreaterThan(100)
    const parts = [
      { part: item.getByRole('checkbox'), size: 20 },
      { part: button(page, `Edit ${name}`), size: 44 },
      { part: button(page, `Delete ${name}`), size: 44 },
    ]
    for (const { part, size } of parts) {
      const partBox = await box(part)
      near(partBox.width, size, 'width')
      near(partBox.height, size, 'height')
      near(middle(partBox), middle(itemBox), 'vertical centre')
      expect(partBox.x).toBeGreaterThanOrEqual(card.x)
      expect(partBox.x + partBox.width).toBeLessThanOrEqual(card.x + card.width)
    }
  }
})

test('AC150: pencil and Delete are 44px icon buttons, and headings and empty groups match the design', async ({
  page,
}, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES, HOME])
  const item = row(page, 'Buy milk')
  await expect(item).toHaveText('Buy milk')
  await expect(item.getByRole('button')).toHaveCount(2)
  const pencil = item.getByRole('button').nth(0)
  const del = item.getByRole('button').nth(1)
  await expect(pencil).toHaveAccessibleName('Edit Buy milk')
  await expect(del).toHaveAccessibleName('Delete Buy milk')
  const rename = button(page, 'Rename Groceries')

  for (const [control, colour] of [
    [pencil, ICON],
    [del, ICON],
    [rename, ICON],
  ] as const) {
    const controlBox = await box(control)
    near(controlBox.width, 44, 'icon button width')
    near(controlBox.height, 44, 'icon button height')
    await expect(control).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(control).toHaveCSS('border-top-width', '0px')
    await expect(control).toHaveCSS('border-radius', '8px')
    await expect(control).toHaveCSS('cursor', 'pointer')
    const icon = control.locator('svg')
    await expect(icon).toBeVisible()
    await expect(icon).toHaveAttribute('aria-hidden', 'true')
    await expect(icon).toHaveCSS('stroke', colour)
    const iconBox = await box(icon)
    near(iconBox.width, 18, 'icon width')
    near(iconBox.height, 18, 'icon height')
    near(iconBox.x + iconBox.width / 2, controlBox.x + controlBox.width / 2, 'icon centre')
    near(middle(iconBox), middle(controlBox), 'vertical icon centre')
  }
  const pencilBox = await box(pencil)
  const titleBox = await box(item.locator('.task-title'))
  near((await box(del)).x - (pencilBox.x + pencilBox.width), 0, 'pencil to Delete')
  near(pencilBox.x - (titleBox.x + titleBox.width), 0, 'title to pencil')

  const heading = page.getByRole('heading', { level: 2, name: 'Groceries' })
  await expect(heading).toHaveCSS('font-size', '15px')
  await expect(heading).toHaveCSS('line-height', '22px')
  await expect(heading).toHaveCSS('font-weight', '600')
  // The text itself, not the heading's box, which could be wider than the name.
  const name = await heading.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const { left, right } = range.getBoundingClientRect()
    return { left, right }
  })
  const list = await box(page.getByRole('list', { name: 'Groceries' }))
  const renameBox = await box(rename)
  near(name.left - list.x, 4, 'left edge of the name')
  near(renameBox.x - name.right, 4, 'name to pencil')
  near(middle(await box(heading)), middle(renameBox), 'vertical centre of the name')

  const empty = page.getByText('No tasks in this group.', { exact: true })
  await expect(empty).toHaveCSS('font-size', '15px')
  await expect(empty).toHaveCSS('color', MUTED)
  await expect(empty).toHaveCSS('background-color', CARD)
  await expect(empty).toHaveCSS('border', `1px dashed ${CONTROL_BORDER}`)
  await expect(empty).toHaveCSS('border-radius', '16px')
  await expect(empty).toHaveCSS('padding', '16px')

  const first = await box(page.locator('section').nth(0))
  const second = await box(page.locator('section').nth(1))
  near(gap(await box(search(page)), first), 24, 'search field to first group')
  near(gap(first, second), 24, 'group to group')
  near(list.y - first.y, 44, 'height of the heading row')
  near(first.y + first.height, list.y + list.height, 'end of the list and of its group')
  near((await box(empty)).y - second.y, 44, 'height of the empty group heading row')
  await proof(page, testInfo, 'AC150')
})

test('AC202: the trash button matches the design', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES])
  for (const [pencilName, trashName] of [
    ['Edit Buy milk', 'Delete Buy milk'],
    ['Rename Groceries', 'Delete Groceries'],
  ]) {
    const trash = button(page, trashName)
    const trashBox = await box(trash)
    near(trashBox.width, 44, `width of ${trashName}`)
    near(trashBox.height, 44, `height of ${trashName}`)
    const icon = trash.locator('svg')
    const iconBox = await box(icon)
    near(iconBox.width, 18, 'icon width')
    near(iconBox.height, 18, 'icon height')
    near(iconBox.x + iconBox.width / 2, trashBox.x + trashBox.width / 2, 'icon centre')
    near(middle(iconBox), middle(trashBox), 'vertical icon centre')
    await expect(icon).toHaveCSS('stroke', ICON)
    await expect(icon).toHaveAttribute('stroke-width', '2')
    await expect(icon.locator('path')).toHaveCount(1)
    await expect(icon.locator('path')).toHaveAttribute(
      'd',
      'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
    )
    near(trashBox.x - right(await box(button(page, pencilName))), 0, `${pencilName} to its trash button`)
  }

  // The text itself, not the heading's box, which could be wider than the name.
  const nameRight = await page.getByRole('heading', { level: 2, name: 'Groceries' }).evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getBoundingClientRect().right
  })
  near((await box(button(page, 'Rename Groceries'))).x - nameRight, 4, 'name to pencil')
  await expect(page.locator('path[d="M6 6l12 12M18 6L6 18"]')).toHaveCount(0)
  await button(page, 'Delete Buy milk').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC202')
})

// Colours, sizes and the places inside the card, which are the same in every window.
async function expectDialogLook(page: Page) {
  const layer = page.locator('.dialog-layer')
  await expect(layer).toHaveCSS('background-color', DIM)
  const layerBox = await box(layer)
  const { width, height } = page.viewportSize()!
  near(layerBox.x, 0, 'left edge of the layer')
  near(layerBox.y, 0, 'top of the layer')
  near(layerBox.width, width, 'width of the layer')
  near(layerBox.height, height, 'height of the layer')

  const card = dialog(page)
  await expect(card).toHaveCSS('background-color', CARD)
  await expect(card).toHaveCSS('border-radius', '16px')
  await expect(card).toHaveCSS('padding', '24px')
  const heading = card.getByRole('heading')
  await expect(heading).toHaveCSS('font-size', '18px')
  await expect(heading).toHaveCSS('line-height', '26px')
  await expect(heading).toHaveCSS('font-weight', '600')
  await expect(heading).toHaveCSS('color', TEXT)
  const text = card.locator('p')
  await expect(text).toHaveCSS('font-size', '15px')
  await expect(text).toHaveCSS('line-height', '22px')
  await expect(text).toHaveCSS('color', DIALOG_TEXT)

  const cancel = button(page, 'Cancel')
  await expect(cancel).toHaveCSS('background-color', CARD)
  await expect(cancel).toHaveCSS('border', `1px solid ${CONTROL_BORDER}`)
  await expect(cancel).toHaveCSS('color', TEXT)
  const del = button(page, 'Delete group')
  await expect(del).toHaveCSS('background-color', ERROR)
  await expect(del).toHaveCSS('border-width', '0px')
  await expect(del).toHaveCSS('color', CARD)
  for (const control of [cancel, del]) {
    near((await box(control)).height, 44, 'height of a dialog button')
    await expect(control).toHaveCSS('border-radius', '10px')
    await expect(control).toHaveCSS('padding', '0px 16px')
    await expect(control).toHaveCSS('font-size', '15px')
    await expect(control).toHaveCSS('font-weight', '600')
    await expect(control).toHaveCSS('cursor', 'pointer')
  }

  const cardBox = await box(card)
  const headingBox = await box(heading)
  const textBox = await box(text)
  const cancelBox = await box(cancel)
  const delBox = await box(del)
  near(headingBox.x - cardBox.x, 24, 'left edge of the title')
  near(headingBox.y - cardBox.y, 24, 'top of the title')
  near(gap(headingBox, textBox), 8, 'title to text')
  near(gap(textBox, delBox), 20, 'text to buttons')
  near(cancelBox.y, delBox.y, 'top of Cancel')
  near(delBox.x - right(cancelBox), 8, 'Cancel to Delete group')
  near(right(cardBox) - right(delBox), 24, 'Delete group to the right edge')
  near(cardBox.y + cardBox.height - (delBox.y + delBox.height), 24, 'Delete group to the bottom edge')
}

test('AC203: at 1280x800 the dialog matches the design', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(
    page,
    [
      task('t1', 'Buy milk', { groupId: 'g1', createdAt: 3 }),
      task('t2', 'Buy bread', { groupId: 'g1', createdAt: 2 }),
      task('t3', 'Eggs', { groupId: 'g1', done: true, completedAt: 4 }),
      task('t4', 'Call mom'),
    ],
    [GROCERIES, HOME],
  )
  await button(page, 'Delete Groceries').click()
  await expectDialogLook(page)
  const card = await box(dialog(page))
  near(card.width, 440, 'width of the dialog')
  near(card.x, (1280 - 440) / 2, 'left edge of the dialog')
  near(card.y, 240, 'top of the dialog')
  await proof(page, testInfo, 'AC203')
})

test('AC204: at 375x667 the dialog keeps its look and fits', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await seed(
    page,
    [task('t1', 'Buy milk', { groupId: 'g1' }), task('t2', 'Buy bread', { groupId: WIDE.id })],
    [GROCERIES, WIDE],
  )
  const layer = page.locator('.dialog-layer')
  const heading = dialog(page).getByRole('heading')
  const expectFits = async (name: string) => {
    await button(page, `Delete ${name}`).click()
    await expectDialogLook(page)
    const card = await box(dialog(page))
    near(card.width, 327, 'width of the dialog')
    near(card.x, 24, 'left edge of the dialog')
    near(card.y, 240, 'top of the dialog')
    await expectNoSidewaysScroll(page, `with the dialog for ${name}`)
    const overflow = await layer.evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow, `sideways scroll of the layer for ${name}`).toBeLessThanOrEqual(0)
  }
  await expectFits(GROCERIES.name)
  near((await box(heading)).height, 26, 'height of a title of one line')
  await button(page, 'Cancel').click()

  await expectFits(WIDE.name)
  expect((await box(heading)).height, 'the title wraps').toBeGreaterThan(2 * 26 - 1)
  // The text itself: it could stick out of the heading's box.
  const text = await heading.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const { left, right } = range.getBoundingClientRect()
    return { left, right }
  })
  const card = await box(dialog(page))
  expect(text.left).toBeGreaterThanOrEqual(card.x + 23)
  expect(text.right).toBeLessThanOrEqual(right(card) - 23)
  await proof(page, testInfo, 'AC204')
})

test('AC205: the dialog stays in place when the page is scrolled, and its buttons can be reached in a low window', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const tasks = Array.from({ length: 40 }, (_, i) =>
    task(`t${i}`, `Task ${i}`, { groupId: i < 39 ? 'g1' : 'g2', createdAt: i }),
  )
  await seed(page, tasks, [GROCERIES, HOME])
  const trash = button(page, 'Delete Home')
  const scrollY = () => page.evaluate(() => window.scrollY)
  await trash.scrollIntoViewIfNeeded()
  expect(await scrollY()).toBeGreaterThan(0)
  await trash.click()
  near((await box(dialog(page))).y, 240, 'top of the dialog')
  await button(page, 'Cancel').click()

  await page.setViewportSize({ width: 375, height: 300 })
  const layer = page.locator('.dialog-layer')
  const buttons = [button(page, 'Cancel'), button(page, 'Delete group')]
  // The wheel, because a script can also scroll what a person cannot.
  const scrollToButtons = async () => {
    await layer.evaluate((el) => {
      el.scrollTop = 0
    })
    for (const control of buttons) await expect(control).not.toBeInViewport()
    const pageBefore = await scrollY()
    await page.mouse.move(187, 150)
    await page.mouse.wheel(0, 1000)
    for (const control of buttons) await expect(control).toBeInViewport({ ratio: 1 })
    expect(await scrollY(), 'the page behind stays in place').toBe(pageBefore)
  }
  await trash.click()
  await scrollToButtons()
  await proof(page, testInfo, 'AC205')
  await button(page, 'Cancel').click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Groceries', 'Home'])

  await trash.click()
  await scrollToButtons()
  await button(page, 'Delete group').click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Groceries'])
})

// Chromium paints its focus outline over the border of a field, which the computed style does not show.
async function expectBorderNotCovered(page: Page, field: Locator) {
  await expect(field).toBeFocused()
  const { x, y, width } = await box(field)
  const clip = { x: Math.round(x + width / 2), y: Math.round(y), width: 10, height: 2 }
  const focused = await page.screenshot({ clip })
  await field.blur()
  const blurred = await page.screenshot({ clip })
  await field.focus()
  expect(focused.equals(blurred), 'the border looks the same with and without focus').toBe(true)
}

test('AC151: at 375px the add controls stay side by side and nothing scrolls sideways', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  const long = 'W'.repeat(200)
  await seed(page, [task('t1', long, { groupId: WIDE.id })], [WIDE, GROCERIES])
  await picker(page).selectOption({ label: WIDE.name })

  for (const [field, side] of [
    [taskField(page), picker(page)],
    [groupField(page), button(page, 'Create group')],
  ]) {
    const fieldBox = await box(field)
    const sideBox = await box(side)
    near(middle(sideBox), middle(fieldBox), 'vertical centre of the control beside the field')
    near(sideBox.x - right(fieldBox), 8, 'gap in the row')
  }
  await expectNoSidewaysScroll(page, 'in view mode')

  await button(page, `Edit ${long}`).click()
  await expect(editField(page)).toHaveValue(long)
  await expectNoSidewaysScroll(page, 'while editing the title')
  await proof(page, testInfo, 'AC151')
  await editField(page).fill('W'.repeat(201))
  await editField(page).press('Enter')
  await expect(page.getByRole('alert')).toHaveText(TITLE_MSG)
  await expectNoSidewaysScroll(page, 'with a title error')
  await button(page, 'Cancel').click()

  await button(page, `Rename ${WIDE.name}`).click()
  await expect(nameField(page)).toHaveValue(WIDE.name)
  await expectNoSidewaysScroll(page, 'while renaming')
  await nameField(page).fill(GROCERIES.name)
  await nameField(page).press('Enter')
  await expect(page.getByRole('alert')).toHaveText(TAKEN_MSG)
  await expectNoSidewaysScroll(page, 'with a rename error')
})

test('AC152: at 1280px edit mode is one line', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(
    page,
    [
      task('t1', 'Buy bread', { groupId: 'g1', createdAt: 2 }),
      task('t2', 'Buy milk', { groupId: 'g1' }),
    ],
    [GROCERIES],
  )
  const list = page.getByRole('list', { name: 'Groceries' })
  await button(page, 'Edit Buy milk').click()
  await expectEditControls(page, editField(page))
  const item = page.getByRole('listitem').filter({ has: editField(page) })
  const itemBox = await box(item)
  near(itemBox.height, 64, 'height of the row')
  const checkboxBox = await box(item.getByRole('checkbox'))
  near(checkboxBox.x - itemBox.x, 16, 'left edge of the checkbox')
  near(middle(checkboxBox), middle(await box(editField(page))), 'vertical centre of the checkbox')
  await expectOneLine(page, editField(page), right(checkboxBox) + 12, right(itemBox) - 8)
  await proof(page, testInfo, 'AC152')
  await button(page, 'Cancel').click()

  await button(page, 'Rename Groceries').click()
  await expectEditControls(page, nameField(page))
  await expect(page.locator('.group-heading').getByRole('checkbox')).toHaveCount(0)
  const listBox = await box(list)
  await expectOneLine(page, nameField(page), listBox.x, right(listBox))
  near(gap(await box(nameField(page)), listBox), 8, 'field to list')
})

test('AC153: at 375px Save and Cancel sit together below the field', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES, HOME])
  await button(page, 'Edit Buy milk').click()
  const item = page.getByRole('listitem').filter({ has: editField(page) })
  const itemBox = await box(item)
  const checkboxBox = await box(item.getByRole('checkbox'))
  const left = right(checkboxBox) + 12
  const end = right(itemBox) - 8
  await expectStacked(page, editField(page), left, end)
  near(middle(checkboxBox), middle(await box(editField(page))), 'vertical centre of the checkbox')

  await editField(page).fill('a'.repeat(201))
  await editField(page).press('Enter')
  await expectStacked(page, editField(page), left, end, TITLE_MSG)
  near(
    middle(await box(item.getByRole('checkbox'))),
    middle(await box(editField(page))),
    'vertical centre of the checkbox with a message',
  )
  await button(page, 'Cancel').scrollIntoViewIfNeeded()
  await proof(page, testInfo, 'AC153')
  await button(page, 'Cancel').click()

  await button(page, 'Rename Groceries').click()
  const list = page.getByRole('list', { name: 'Groceries' })
  const { x, width } = await box(list)
  await expectStacked(page, nameField(page), x, x + width)
  near(gap(await box(button(page, 'Save')), await box(list)), 8, 'buttons to list')
  await nameField(page).fill('Home')
  await nameField(page).press('Enter')
  await expectStacked(page, nameField(page), x, x + width, TAKEN_MSG)
  near(gap(await box(button(page, 'Save')), await box(list)), 8, 'buttons to list with a message')
})

test('AC153: the narrow layout applies at 600px and not at 601px', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 })
  await seed(page, [task('t1', 'Buy milk')])
  await button(page, 'Edit Buy milk').click()
  const item = page.getByRole('listitem').filter({ has: editField(page) })
  const edges = async () => {
    const left = right(await box(item.getByRole('checkbox'))) + 12
    return [left, right(await box(item)) - 8] as const
  }
  await expectStacked(page, editField(page), ...(await edges()))
  await page.setViewportSize({ width: 601, height: 800 })
  await expectOneLine(page, editField(page), ...(await edges()))
})

test('AC154: error and disabled states are visible and announced', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(page, [task('t1', 'Buy milk', { groupId: 'g1' })], [GROCERIES, HOME])
  await button(page, 'Rename Groceries').click()
  await nameField(page).fill('Home')
  await nameField(page).press('Enter')
  await expectRedError(page, nameField(page), TAKEN_MSG)
  await expectBorderNotCovered(page, nameField(page))
  const listBox = await box(page.getByRole('list', { name: 'Groceries' }))
  await expectOneLine(page, nameField(page), listBox.x, right(listBox))
  near(gap(await box(page.getByRole('alert')), listBox), 16, 'message to list')
  await proof(page, testInfo, 'AC154')

  const save = button(page, 'Save')
  await nameField(page).fill('')
  await expect(save).toBeDisabled()
  await expect(save).toHaveCSS('opacity', '0.45')
  await expect(save).toHaveCSS('cursor', 'default')
  await expect(save).toHaveCSS('background-color', ACCENT)
  await expect(save).toHaveCSS('color', CARD)
  await expect(nameField(page)).toHaveCSS('border', `2px solid ${ACCENT}`)
  await button(page, 'Cancel').click()

  await button(page, 'Edit Buy milk').click()
  await editField(page).fill('a'.repeat(201))
  await editField(page).press('Enter')
  await expectRedError(page, editField(page), TITLE_MSG)
  const item = page.getByRole('listitem').filter({ has: editField(page) })
  const checkboxBox = await box(item.getByRole('checkbox'))
  near(middle(checkboxBox), middle(await box(editField(page))), 'vertical centre of the checkbox')
  await expectOneLine(page, editField(page), right(checkboxBox) + 12, right(await box(item)) - 8)
})

test('AC161: Inter is loaded from the app itself', async ({ page, baseURL }, testInfo) => {
  const requests: URL[] = []
  page.on('request', (request) => requests.push(new URL(request.url())))
  await seed(page, [task('t1', 'Buy milk')])

  for (const part of [title(page), taskField(page), groupField(page), search(page), picker(page)]) {
    await expect(part).toHaveCSS('font-family', /^"?Inter\b/)
  }
  for (const name of ['Create group', 'Edit Buy milk', 'Delete Buy milk']) {
    await expect(button(page, name)).toHaveCSS('font-family', /^"?Inter\b/)
  }
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts]
          .filter((face) => face.family.replace(/["']/g, '') === 'Inter' && face.status === 'loaded')
          .map((face) => face.weight),
      ),
    )
    .toContain('700')

  const web = requests.filter((url) => /^https?:$/.test(url.protocol))
  expect(web.filter((url) => url.host !== new URL(baseURL!).host)).toEqual([])
  expect(web.filter((url) => url.pathname.endsWith('.woff2')).length).toBeGreaterThan(0)
  await proof(page, testInfo, 'AC161')
})

test('AC162: the empty state and the no-match text keep their text and take the new look', async ({
  page,
}) => {
  await seed(page, [])
  const expectMessage = async (text: string) => {
    const message = page.getByText(text, { exact: true })
    await expect(message).toBeVisible()
    await expect(message).toHaveCSS('font-family', /^"?Inter\b/)
    await expect(message).toHaveCSS('font-size', '15px')
    await expect(message).toHaveCSS('color', MUTED)
    near(gap(await box(search(page)), await box(message)), 24, 'search field to message')
  }
  await expectMessage('Nothing to do. Add your first task.')
  await taskField(page).fill('Buy milk')
  await taskField(page).press('Enter')
  await search(page).fill('zzz')
  await expectMessage('No tasks match your search.')
})

test('AC162: an error under an add field is red and leaves the row in place', async ({
  page,
}, testInfo) => {
  await seed(page, [])
  const expectErrorBelow = async (field: Locator, side: Locator, text: string, message: string) => {
    const before = [await box(field), await box(side)]
    await field.fill(text)
    await field.press('Enter')
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText(message)
    await expect(alert).toHaveCSS('color', ERROR)
    await expect(alert).toHaveCSS('font-size', '14px')
    expect([await box(field), await box(side)]).toEqual(before)
    near(gap(before[0], await box(alert)), 8, 'field to message')
  }
  await expectErrorBelow(taskField(page), picker(page), 'a'.repeat(201), TITLE_MSG)
  await proof(page, testInfo, 'AC162')
  await taskField(page).fill('')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expectErrorBelow(groupField(page), button(page, 'Create group'), 'a'.repeat(51), LENGTH_MSG)
})
