import { expect, test, type Page } from '@playwright/test'

const EMPTY = 'Nothing to do. Add your first task.'

let dialogs: string[]

test.beforeEach(async ({ page }) => {
  dialogs = []
  page.on('dialog', (d) => {
    dialogs.push(d.type())
    void d.dismiss()
  })
  await page.goto('/')
})

function titles(page: Page) {
  return page.getByRole('list', { name: 'Tasks' }).locator('.task-title')
}

function title(page: Page, text: string) {
  return titles(page).filter({ hasText: text })
}

function checkbox(page: Page, name: string) {
  return page.getByRole('checkbox', { name, exact: true })
}

async function addTask(page: Page, text: string) {
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill(text)
  await input.press('Enter')
  await expect(title(page, text).first()).toBeVisible()
}

test('AC15: ticking A then C gives B, A, C with A and C struck through', async ({
  page,
}) => {
  await addTask(page, 'A')
  await addTask(page, 'B')
  await addTask(page, 'C')
  await checkbox(page, 'A').click()
  await checkbox(page, 'C').click()

  await expect(titles(page)).toHaveText(['B', 'A', 'C'])
  await expect(titles(page).nth(1)).toHaveCSS('text-decoration-line', 'line-through')
  await expect(titles(page).nth(2)).toHaveCSS('text-decoration-line', 'line-through')
  await expect(titles(page).nth(0)).toHaveCSS('text-decoration-line', 'none')
})

test('AC16: Tick Buy milk — it shows done at the bottom', async ({ page }) => {
  await addTask(page, 'Buy milk')
  await addTask(page, 'Call mom')
  await checkbox(page, 'Buy milk').click()

  await expect(titles(page)).toHaveText(['Call mom', 'Buy milk'])
  await expect(checkbox(page, 'Buy milk')).toBeChecked()
  await expect(titles(page).nth(1)).toHaveCSS('text-decoration-line', 'line-through')
})

test('AC17: unticking C puts it back first among open tasks', async ({ page }) => {
  await addTask(page, 'A')
  await addTask(page, 'B')
  await addTask(page, 'C')
  await checkbox(page, 'A').click()
  await checkbox(page, 'C').click()
  await expect(titles(page)).toHaveText(['B', 'A', 'C'])

  await checkbox(page, 'C').click()
  await expect(titles(page)).toHaveText(['C', 'B', 'A'])
  await expect(checkbox(page, 'C')).not.toBeChecked()
  await expect(titles(page).nth(0)).toHaveCSS('text-decoration-line', 'none')
  await expect(checkbox(page, 'A')).toBeChecked()
})

test('AC18: one click deletes an open and a done task with no dialog', async ({
  page,
}) => {
  await addTask(page, 'Buy milk')
  await addTask(page, 'Call mom')
  await checkbox(page, 'Call mom').click()
  await expect(checkbox(page, 'Call mom')).toBeChecked()

  await page.getByRole('button', { name: 'Delete Call mom' }).click()
  await expect(titles(page)).toHaveText(['Buy milk'])

  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await expect(page.getByRole('list', { name: 'Tasks' })).toHaveCount(0)
  expect(dialogs).toEqual([])
})

test('AC23: empty state returns after the last task is deleted', async ({ page }) => {
  await expect(page.getByText(EMPTY, { exact: true })).toBeVisible()
  await addTask(page, 'Buy milk')
  await expect(page.getByText(EMPTY, { exact: true })).toBeHidden()

  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await expect(page.getByText(EMPTY, { exact: true })).toBeVisible()
})

test('AC24: checkbox and delete button are found by role and the task title', async ({
  page,
}) => {
  await addTask(page, 'Buy milk')
  await expect(page.getByRole('checkbox', { name: /Buy milk/ })).toHaveCount(1)
  const buttons = page.getByRole('button', { name: /Buy milk/ })
  await expect(buttons).toHaveCount(2)
  await expect(buttons.nth(0)).toHaveAccessibleName('Edit Buy milk')
  await expect(buttons.nth(1)).toHaveAccessibleName('Delete Buy milk')
})

test('AC24: a long unbroken title in a task row does not cause horizontal scrolling', async ({
  page,
}) => {
  const long = 'a'.repeat(200)
  await addTask(page, long)
  await checkbox(page, long).click()
  await expect(checkbox(page, long)).toBeChecked()

  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    )
    .toBe(true)

  const del = page.getByRole('button', { name: `Delete ${long}` })
  await expect(del).toBeVisible()
  const box = await del.boundingBox()
  const viewport = page.viewportSize()
  expect(box).not.toBeNull()
  expect(viewport).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width)
})

test('AC25: add, tick, untick and delete each take one action with no dialog', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill('Buy milk')
  await input.press('Enter')
  await expect(titles(page)).toHaveText(['Buy milk'])

  await checkbox(page, 'Buy milk').click()
  await expect(checkbox(page, 'Buy milk')).toBeChecked()

  await checkbox(page, 'Buy milk').click()
  await expect(checkbox(page, 'Buy milk')).not.toBeChecked()

  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await expect(page.getByRole('list', { name: 'Tasks' })).toHaveCount(0)
  expect(dialogs).toEqual([])
})

test('AC26: double-clicking a title does not make it editable and no extra controls exist', async ({
  page,
}) => {
  await addTask(page, 'A')
  await addTask(page, 'B')
  await addTask(page, 'C')
  await titles(page).filter({ hasText: 'B' }).dblclick()

  const boxes = page.getByRole('list', { name: 'Tasks' }).getByRole('checkbox')
  await expect(boxes).toHaveCount(3)
  for (const cb of await boxes.all()) await expect(cb).not.toBeChecked()
  await expect(titles(page)).toHaveText(['C', 'B', 'A'])

  await expect(page.getByRole('textbox')).toHaveCount(2)
  await expect(
    page.locator('[contenteditable]:not([contenteditable="false"])'),
  ).toHaveCount(0)
  await expect(
    page.locator('input[type=date], input[type=datetime-local], input[type=time]'),
  ).toHaveCount(0)
  await expect(page.locator('select')).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: 'Group' })).toHaveCount(1)
  const matching = page.getByRole('button', {
    name: /edit|date|remind|priorit|tag|log ?in|sign ?in|account|sync|share/i,
  })
  await expect(matching).toHaveCount(3)
  for (const [i, title] of ['C', 'B', 'A'].entries()) {
    await expect(matching.nth(i)).toHaveAccessibleName(`Edit ${title}`)
  }
})
