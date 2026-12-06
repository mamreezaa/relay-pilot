import { expect, test, type Page } from '@playwright/test'

function box(page: Page) {
  return page.getByRole('textbox', { name: 'New task' })
}

async function addTask(page: Page, title: string) {
  const input = box(page)
  await input.fill(title)
  await input.press('Enter')
}

function titles(page: Page) {
  return page.getByRole('list', { name: 'Tasks' }).locator('.task-title')
}

function emptyState(page: Page) {
  return page.getByText('Nothing to do. Add your first task.', { exact: true })
}

async function paste(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'New task' }).evaluate((el, t) => {
    const dt = new DataTransfer()
    dt.setData('text/plain', t)
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
    // Firefox ignores clipboardData in the ClipboardEvent init dict, so always define it on the instance.
    Object.defineProperty(ev, 'clipboardData', { value: dt })
    el.focus()
    el.dispatchEvent(ev)
  }, text)
}

const MESSAGE = 'Keep it under 200 characters.'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('AC5: spaces add nothing and show no message; padded titles are trimmed', async ({
  page,
}) => {
  await addTask(page, '   ')
  await expect(emptyState(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)

  await addTask(page, '  Buy milk  ')
  await expect(titles(page)).toHaveText(['Buy milk'])
  await expect(titles(page)).toHaveCount(1)
  expect(await titles(page).first().textContent()).toBe('Buy milk')
})

test('AC6: pasted line breaks become spaces', async ({ page }) => {
  await paste(page, 'Buy\nmilk')
  await expect(box(page)).toHaveValue('Buy milk')
  await box(page).press('Enter')
  await expect(titles(page)).toHaveText(['Buy milk'])
})

test('AC7: 200 characters are accepted with no message', async ({ page }) => {
  const title = 'a'.repeat(200)
  await addTask(page, title)
  await expect(titles(page)).toHaveText([title])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('AC8: 201 characters — rejected with "Keep it under 200 characters."', async ({
  page,
}) => {
  const title = 'a'.repeat(201)
  await addTask(page, title)
  await expect(emptyState(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveText(MESSAGE)
  await expect(box(page)).toHaveValue(title)
})

test('AC9: 200 thumbs-up are accepted and 201 are rejected', async ({ page }) => {
  const ok = '👍'.repeat(200)
  await addTask(page, ok)
  await expect(titles(page)).toHaveText([ok])
  await expect(page.getByRole('alert')).toHaveCount(0)

  const tooLong = '👍'.repeat(201)
  await addTask(page, tooLong)
  await expect(page.getByRole('alert')).toHaveText(MESSAGE)
  await expect(titles(page)).toHaveCount(1)
  await expect(box(page)).toHaveValue(tooLong)
})

test('AC10: the text stays and Backspace to 200 hides the message', async ({ page }) => {
  const input = box(page)
  await addTask(page, 'a'.repeat(201))
  await expect(page.getByRole('alert')).toBeVisible()
  expect((await input.inputValue()).length).toBe(201)

  await input.press('End')
  await input.press('Backspace')
  expect((await input.inputValue()).length).toBe(200)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('AC11: no maxlength and 250 typed characters are kept', async ({ page }) => {
  const input = box(page)
  await expect(input).not.toHaveAttribute('maxlength')
  await input.pressSequentially('a'.repeat(250))
  expect((await input.inputValue()).length).toBe(250)
})
