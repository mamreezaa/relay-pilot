import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const GROUPS = [
  { id: 'g1', name: 'Groceries' },
  { id: 'g2', name: 'Work' },
  { id: 'g3', name: 'Home' },
]
const FIVE = [
  task('t1', 'Call mom'),
  task('t2', 'Buy milk', { groupId: 'g1' }),
  task('t3', 'Buy bread', { groupId: 'g1' }),
  task('t4', 'Eggs', { groupId: 'g1', done: true, completedAt: 2 }),
  task('t5', 'Email boss', { groupId: 'g2' }),
]

function task(id: string, title: string, extra: Record<string, unknown> = {}) {
  return { id, title, done: false, createdAt: 1, completedAt: null, ...extra }
}

async function seed(page: Page, tasks: object[], groups: object[] = []) {
  await page.goto('/')
  await page.evaluate(
    ([savedTasks, savedGroups]) => {
      localStorage.setItem('todo-list.v1', savedTasks)
      localStorage.setItem('todo-list.groups.v1', savedGroups)
    },
    [JSON.stringify(tasks), JSON.stringify(groups)],
  )
  await page.reload()
}

// The one screenshot QA shows for an AC: call it once per AC.
async function proof(page: Page, testInfo: TestInfo, ac: string) {
  const shot = testInfo.outputPath(`qa-${ac}.png`)
  // A click on a low row scrolls the small screen: bring the line back into the picture.
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: shot })
  await testInfo.attach(`qa-${ac}`, { path: shot, contentType: 'image/png' })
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

// By class, not by role: the texts have no role, and the delete question makes the page inert.
function parts(page: Page) {
  return {
    line: page.locator('.progress'),
    count: page.locator('.progress-texts > :first-child'),
    percent: page.locator('.progress-percent'),
    bar: page.locator('.progress-bar'),
    fill: page.locator('.progress-fill'),
  }
}

async function expectLine(page: Page, count: string, percent: string) {
  const line = parts(page)
  await expect(line.count).toHaveText(count)
  await expect(line.percent).toHaveText(percent)
  await expect(line.bar).toHaveAttribute('aria-valuenow', percent.replace('%', ''))
  await expect(line.bar).toHaveAttribute('aria-valuetext', `${percent}, ${count}`)
}

function tick(page: Page, title: string) {
  return page.getByRole('checkbox', { name: title }).check()
}

async function add(page: Page, title: string) {
  const field = page.getByRole('textbox', { name: 'New task' })
  await field.fill(title)
  await field.press('Enter')
}

// A task or a group. A group with tasks is deleted only after a question.
function remove(page: Page, name: string) {
  return page.getByRole('button', { name: `Delete ${name}`, exact: true }).click()
}

test('AC232: the line is between the title and the New task field', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  const title = await box(page.locator('h1'))
  const line = await box(parts(page).line)
  const field = await box(page.getByRole('textbox', { name: 'New task' }))
  expect(line.y).toBeGreaterThanOrEqual(title.y + title.height)
  expect(line.y + line.height).toBeLessThanOrEqual(field.y)
  await proof(page, testInfo, 'AC232')
})

test('AC233: the line shows the count, the percentage and a bar', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await expectLine(page, '1 of 5 tasks done', '20%')
  const line = await box(parts(page).line)
  const count = await box(parts(page).count)
  const percent = await box(parts(page).percent)
  const bar = await box(parts(page).bar)
  const fill = await box(parts(page).fill)
  near(count.x, line.x, 'left edge of the count')
  near(percent.x + percent.width, line.x + line.width, 'right edge of the percentage')
  near(fill.x, bar.x, 'left edge of the fill')
  near(fill.width, bar.width / 5, 'width of the fill')
  await proof(page, testInfo, 'AC233')
})

test('AC234: with one task the text is in the singular', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Call mom')])
  await expectLine(page, '0 of 1 task done', '0%')
  expect((await box(parts(page).fill)).width).toBe(0)
  await tick(page, 'Call mom')
  await expectLine(page, '1 of 1 task done', '100%')
  near((await box(parts(page).fill)).width, (await box(parts(page).bar)).width, 'width of the fill')
  await proof(page, testInfo, 'AC234')
})

test('AC235: a task whose group is gone counts, and groups do not', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await expectLine(page, '1 of 5 tasks done', '20%')
  await seed(page, [...FIVE, task('t6', 'Rice', { groupId: 'gone' })], GROUPS)
  await expectLine(page, '1 of 6 tasks done', '16%')
  await proof(page, testInfo, 'AC235')
})

test('AC237: the bar is filled to the rounded percentage and is full only at 100%', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(page, [
    task('t1', 'Call mom'),
    task('t2', 'Buy milk', { done: true, completedAt: 2 }),
    task('t3', 'Eggs', { done: true, completedAt: 3 }),
  ])
  const { bar, fill } = parts(page)
  await expectLine(page, '2 of 3 tasks done', '66%')
  near((await box(bar)).width, 720, 'width of the bar')
  near((await box(fill)).width, 475, 'width of the fill at 66%')
  await proof(page, testInfo, 'AC237')

  await tick(page, 'Call mom')
  await expectLine(page, '3 of 3 tasks done', '100%')
  near((await box(fill)).width, 720, 'width of the fill at 100%')

  await add(page, 'Rice')
  await expectLine(page, '3 of 4 tasks done', '75%')
  near((await box(fill)).width, 540, 'width of the fill at 75%')
})

test('AC238: a search does not change the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  const search = page.getByRole('searchbox', { name: 'Search tasks' })
  await search.fill('milk')
  await expect(page.locator('.task-title')).toHaveText(['Buy milk'])
  await expectLine(page, '1 of 5 tasks done', '20%')
  await search.fill('zzz')
  await expect(page.getByText('No tasks match your search.')).toBeVisible()
  await expectLine(page, '1 of 5 tasks done', '20%')
  await proof(page, testInfo, 'AC238')
})

test('AC239: adding a task updates the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await add(page, 'Rice')
  await expectLine(page, '1 of 6 tasks done', '16%')
  await proof(page, testInfo, 'AC239')
})

test('AC240: ticking a task updates the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await tick(page, 'Buy milk')
  await expectLine(page, '2 of 5 tasks done', '40%')
  const { bar, fill } = parts(page)
  near((await box(fill)).width, ((await box(bar)).width * 2) / 5, 'width of the fill')
  await proof(page, testInfo, 'AC240')
})

test('AC241: unticking a task updates the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await tick(page, 'Buy milk')
  await expectLine(page, '2 of 5 tasks done', '40%')
  await page.getByRole('checkbox', { name: 'Buy milk' }).uncheck()
  await expectLine(page, '1 of 5 tasks done', '20%')
  await proof(page, testInfo, 'AC241')
})

test('AC242: deleting an open or a done task updates the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await remove(page, 'Call mom')
  await expectLine(page, '1 of 4 tasks done', '25%')
  await remove(page, 'Eggs')
  await expectLine(page, '0 of 3 tasks done', '0%')
  await proof(page, testInfo, 'AC242')
})

test('AC243: deleting a group updates the line and Cancel does not', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  const question = page.getByRole('alertdialog')
  await remove(page, 'Groceries')
  await expect(question).toBeVisible()
  await expectLine(page, '1 of 5 tasks done', '20%')
  await question.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(question).toHaveCount(0)
  await expectLine(page, '1 of 5 tasks done', '20%')

  await remove(page, 'Groceries')
  await question.getByRole('button', { name: 'Delete group', exact: true }).click()
  await expect(question).toHaveCount(0)
  await expectLine(page, '0 of 2 tasks done', '0%')
  await proof(page, testInfo, 'AC243')
})

test('AC244: without tasks the line is hidden and the empty texts stay', async ({ page }, testInfo) => {
  await seed(page, [task('t1', 'Call mom')], [{ id: 'g3', name: 'Home' }])
  const { line } = parts(page)
  await expect(line).toBeVisible()
  await remove(page, 'Call mom')
  await expect(line).toHaveCount(0)
  await expect(page.getByText('No tasks in this group.')).toBeVisible()
  await proof(page, testInfo, 'AC244')

  await remove(page, 'Home')
  await expect(page.getByText('Nothing to do. Add your first task.')).toBeVisible()
  await expect(line).toHaveCount(0)
  await add(page, 'Rice')
  await expectLine(page, '0 of 1 task done', '0%')
})

test('AC245: the hidden line takes no space', async ({ page }, testInfo) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(size)
    for (const groups of [[], [{ id: 'g3', name: 'Home' }]]) {
      await seed(page, [], groups)
      const title = await box(page.locator('h1'))
      const card = await box(page.locator('.add-card'))
      const where = `at ${size.width}px with ${groups.length} groups`
      near(card.y - (title.y + title.height), 24, `gap between the title and the add card ${where}`)
      near(card.y, 112, `top of the add card ${where}`)
    }
  }
  await proof(page, testInfo, 'AC245')
})

test('AC246: screen readers get exactly one item for the line', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  const item = page.getByRole('progressbar')
  await expect(item).toHaveCount(1)
  await expect(item).toHaveAccessibleName('Tasks done')
  await expect(item).toHaveAttribute('aria-valuetext', '20%, 1 of 5 tasks done')
  await expect(item).toHaveAttribute('aria-valuenow', '20')
  await expect(item).toHaveAttribute('aria-valuemin', '0')
  await expect(item).toHaveAttribute('aria-valuemax', '100')
  // The whole snapshot: the count and the percentage are not in it.
  expect(await parts(page).line.ariaSnapshot()).toBe('- progressbar "Tasks done"')
  await expect(page.getByLabel('Progress')).toHaveCount(0)
  await proof(page, testInfo, 'AC246')
})

test('AC247: changes are not announced', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await tick(page, 'Buy milk')
  await expectLine(page, '2 of 5 tasks done', '40%')
  const live = await parts(page).line.evaluate((line) => {
    const selector = '[aria-live], [role="status"], [role="alert"], output'
    const around = line.closest(selector)
    return [...(around ? [around] : []), ...line.querySelectorAll(selector)].map((el) => el.tagName)
  })
  expect(live).toEqual([])
  await proof(page, testInfo, 'AC247')
})

test('AC248: the line is no control', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  const { line, count, percent, bar } = parts(page)
  const state = async () => ({
    line: await line.evaluate((el) => el.outerHTML),
    titles: await page.locator('.task-title').allTextContents(),
    ticks: await page
      .getByRole('checkbox')
      .evaluateAll((boxes) => boxes.map((el) => (el as HTMLInputElement).checked)),
    saved: await page.evaluate(() => localStorage.getItem('todo-list.v1')),
  })
  const before = await state()
  expect(before.titles).toHaveLength(5)
  for (const part of [count, percent, bar]) {
    await part.click()
    expect(await state()).toEqual(before)
  }

  await page.reload()
  await expectLine(page, '1 of 5 tasks done', '20%')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox', { name: 'New task' })).toBeFocused()
  await proof(page, testInfo, 'AC248')
})

test('AC249: the line is right after a reload and the saved data keeps its format', async ({
  page,
}, testInfo) => {
  await seed(page, FIVE, GROUPS)
  // The app saves the groups only when they change.
  await page.getByRole('textbox', { name: 'New group' }).fill('Garden')
  await page.getByRole('button', { name: 'Create group' }).click()
  await tick(page, 'Buy milk')
  await expectLine(page, '2 of 5 tasks done', '40%')
  await page.reload()
  await expectLine(page, '2 of 5 tasks done', '40%')

  const saved = await page.evaluate(() => ({ ...localStorage }))
  expect(Object.keys(saved).sort()).toEqual(['todo-list.groups.v1', 'todo-list.v1'])
  const tasks: object[] = JSON.parse(saved['todo-list.v1'])
  const groups: object[] = JSON.parse(saved['todo-list.groups.v1'])
  expect(tasks).toHaveLength(5)
  expect(groups).toHaveLength(4)
  const known = ['id', 'title', 'done', 'createdAt', 'completedAt', 'groupId']
  expect(tasks.flatMap(Object.keys).filter((key) => !known.includes(key))).toEqual([])
  for (const group of groups) expect(Object.keys(group).sort()).toEqual(['id', 'name'])
  await proof(page, testInfo, 'AC249')
})

test('AC254: at 1280x800 the line matches the design', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(page, FIVE, GROUPS)
  const { line, count, percent, bar, fill } = parts(page)

  const lineBox = await box(line)
  near(lineBox.x, 280, 'left edge of the line')
  near(lineBox.x + lineBox.width, 1000, 'right edge of the line')
  near(lineBox.y, 112, 'top of the line')

  for (const text of [count, percent]) {
    await expect(text).toHaveCSS('font-size', '15px')
    await expect(text).toHaveCSS('line-height', '22px')
  }
  await expect(count).toHaveCSS('font-weight', '400')
  await expect(count).toHaveCSS('color', 'rgb(95, 95, 102)')
  await expect(percent).toHaveCSS('font-weight', '600')
  await expect(percent).toHaveCSS('color', 'rgb(26, 26, 26)')
  const percentBox = await box(percent)
  near(percentBox.x + percentBox.width, 1000, 'right edge of the percentage')

  const barBox = await box(bar)
  near(barBox.y, 142, 'top of the bar')
  near(barBox.width, 720, 'width of the bar')
  near(barBox.height, 8, 'height of the bar')
  await expect(bar).toHaveCSS('border-radius', '4px')
  await expect(bar).toHaveCSS('background-color', 'rgb(220, 220, 214)')

  const fillBox = await box(fill)
  near(fillBox.width, 144, 'width of the fill')
  near(fillBox.height, 8, 'height of the fill')
  await expect(fill).toHaveCSS('background-color', 'rgb(47, 91, 234)')
  await expect(fill).toHaveCSS('transition-duration', '0s')
  await expect(fill).toHaveCSS('animation-name', 'none')

  near((await box(page.locator('.add-card'))).y, 174, 'top of the add card')
  await proof(page, testInfo, 'AC254')
})

test('AC255: at 375x667 the line has the same sizes and gaps', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await seed(page, FIVE, GROUPS)
  const { line, bar, fill } = parts(page)
  const lineBox = await box(line)
  near(lineBox.x, 24, 'left edge of the line')
  near(lineBox.x + lineBox.width, 351, 'right edge of the line')
  near(lineBox.y, 112, 'top of the line')
  const barBox = await box(bar)
  near(barBox.width, 327, 'width of the bar')
  near(barBox.height, 8, 'height of the bar')
  near((await box(fill)).width, 65, 'width of the fill')
  near((await box(page.locator('.add-card'))).y, 174, 'top of the add card')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'sideways scroll').toBeLessThanOrEqual(0)
  await proof(page, testInfo, 'AC255')
})

test('AC257: the logo and the task rows keep their size', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await expect(parts(page).line).toBeVisible()
  const logo = await box(page.locator('h1 img'))
  near(logo.width, 40, 'width of the logo')
  near(logo.height, 40, 'height of the logo')
  near(logo.y, 48, 'top of the logo')
  near((await box(page.locator('.task').filter({ hasText: 'Call mom' }))).height, 64, 'height of a row')
  await proof(page, testInfo, 'AC257')
})

test('AC262: nothing out of scope is added', async ({ page }, testInfo) => {
  await seed(page, FIVE, GROUPS)
  await expect(page.getByRole('progressbar')).toHaveCount(1)
  const percentages = await page.locator('body *').evaluateAll((all) =>
    all
      .filter((el) => {
        const own = [...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
        return /\d\s*%/.test(own.map((node) => node.textContent).join(''))
      })
      .map((el) => ({
        text: el.textContent,
        inLine: el.closest('.progress') !== null,
        inSection: el.closest('section') !== null,
      })),
  )
  expect(percentages).toEqual([{ text: '20%', inLine: true, inSection: false }])

  const buttons = await page
    .getByRole('button')
    .evaluateAll((all) => all.map((el) => el.getAttribute('aria-label') ?? el.textContent))
  const tasks = FIVE.flatMap(({ title }) => [`Edit ${title}`, `Delete ${title}`])
  const groups = GROUPS.flatMap(({ name }) => [`Rename ${name}`, `Delete ${name}`])
  expect(buttons.sort()).toEqual(['Create group', ...tasks, ...groups].sort())
  await expect(page.getByRole('combobox')).toHaveCount(1)
  await expect(page.getByRole('link')).toHaveCount(0)
  await expect(page.getByRole('switch')).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(5)
  await proof(page, testInfo, 'AC262')
})
