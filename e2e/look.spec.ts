import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const TITLE_MSG = 'Keep it under 200 characters.'
const LENGTH_MSG = 'Group name must be 1-50 characters'
const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'

const GROCERIES = { id: 'g1', name: 'Groceries' }

const PAGE = rgb('#F6F6F3')
const TEXT = rgb('#1A1A1A')
const MUTED = rgb('#6B6B66')
const CARD = rgb('#FFFFFF')
const CARD_BORDER = rgb('#E6E6E1')
const LINE = rgb('#ECECE7')
const CONTROL_BORDER = rgb('#D4D4CD')
const PLACEHOLDER = rgb('#76766F')
const ACCENT = rgb('#2F5BEA')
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
