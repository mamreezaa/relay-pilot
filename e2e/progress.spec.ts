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

  const field = page.getByRole('textbox', { name: 'New task' })
  await field.fill('Rice')
  await field.press('Enter')
  await expectLine(page, '3 of 4 tasks done', '75%')
  near((await box(fill)).width, 540, 'width of the fill at 75%')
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
