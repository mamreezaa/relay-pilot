import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const TITLE_MSG = 'Keep it under 200 characters.'
const LENGTH_MSG = 'Group name must be 1-50 characters'
const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

const GROCERIES = { id: 'g1', name: 'Groceries' }
const HOME = { id: 'g2', name: 'Home' }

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

function row(page: Page, text: string) {
  return page.getByRole('listitem').filter({ hasText: text })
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
  near(gap(titleBox, cardBox), 24, 'title to card')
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
    [del, MUTED],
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
