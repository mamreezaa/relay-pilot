import { expect, test, type Page, type TestInfo } from '@playwright/test'

const BLUE = [47, 91, 234, 255]
const WHITE = [255, 255, 255, 255]
const PAGE = [246, 246, 243, 255]
const MARK_PATH = 'M268 536L440 708L764 336'
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

async function iconHref(page: Page, type: string) {
  const link = page.locator(`head link[rel="icon"][type="${type}"]`)
  await expect(link).toHaveCount(1)
  return link.evaluate((el) => (el as HTMLLinkElement).href)
}

// Draws the PNG at its own size, so each point is one pixel of the file.
async function pixels(page: Page, png: Buffer, points: [number, number][]) {
  return page.evaluate(
    async ({ src, points }) => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return {
        width: canvas.width,
        height: canvas.height,
        rgba: points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]),
      }
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, points },
  )
}

function nearColour(actual: number[], expected: number[]) {
  return expected.every((channel, i) => Math.abs(actual[i] - channel) <= 5)
}

// The one screenshot QA shows for an AC: call it once per AC.
async function proof(page: Page, testInfo: TestInfo, ac: string) {
  const shot = testInfo.outputPath(`qa-${ac}.png`)
  await page.screenshot({ path: shot })
  await testInfo.attach(`qa-${ac}`, { path: shot, contentType: 'image/png' })
}

// Not a role query: those skip the page while it is inert behind the delete question.
function logo(page: Page) {
  return page.locator('h1 img')
}

// The size attributes hold the logo's place even without an image, so wait for the image itself.
// A broken image makes decode() fail.
async function logoLoaded(page: Page) {
  await expect(logo(page)).toHaveCount(1)
  await logo(page).evaluate((img) => (img as HTMLImageElement).decode())
}

async function logoBox(page: Page) {
  await logoLoaded(page)
  return (await logo(page).boundingBox())!
}

// The box of the title's text alone, without the logo and the empty rest of the line.
async function titleTextBox(page: Page) {
  return page.locator('h1').evaluate((h1) => {
    const range = document.createRange()
    range.selectNode([...h1.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)!)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { x, y, width, height }
  })
}

function near(actual: number, expected: number, label: string) {
  expect(Math.abs(actual - expected), `${label}: ${actual}, expected ${expected}`).toBeLessThanOrEqual(1)
}

async function expectHeader(page: Page, left: number) {
  const image = await logoBox(page)
  near(image.x, left, 'logo left')
  near(image.y, 48, 'logo top')
  near(image.width, 40, 'logo width')
  near(image.height, 40, 'logo height')
  near(image.y + image.height / 2, 68, 'logo centre')
  const text = await titleTextBox(page)
  near(text.x, left + 52, 'text left')
  near(text.y + text.height / 2, 68, 'text centre')
}

test('AC213: the logo is a white tick on blue with rounded corners', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const clip = await logoBox(page)
  // WebKit draws 2 device pixels per CSS pixel, so the scale must be 'css'.
  const { width, height, rgba } = await pixels(page, await page.screenshot({ scale: 'css', clip }), [
    [17, 27],
    [4, 20],
    [0, 0],
  ])
  expect([width, height]).toEqual([40, 40])
  expect(nearColour(rgba[0], WHITE), `(17, 27) is ${rgba[0]}`).toBe(true)
  expect(nearColour(rgba[1], BLUE), `(4, 20) is ${rgba[1]}`).toBe(true)
  expect(nearColour(rgba[2], PAGE), `(0, 0) is ${rgba[2]}`).toBe(true)
  await proof(page, testInfo, 'AC213')
})

test('AC214: the SVG file holds exactly the mark', async ({ page }) => {
  const response = await page.request.get(await iconHref(page, 'image/svg+xml'))
  const mark = await page.evaluate((text) => {
    const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
    return {
      root: root.tagName,
      viewBox: root.getAttribute('viewBox'),
      width: root.getAttribute('width'),
      height: root.getAttribute('height'),
      shapes: [...root.querySelectorAll('*')].map((el) => ({
        tag: el.tagName,
        ...Object.fromEntries(el.getAttributeNames().map((name) => [name, el.getAttribute(name)])),
      })),
    }
  }, await response.text())
  expect(mark).toEqual({
    root: 'svg',
    viewBox: '0 0 1024 1024',
    width: null,
    height: null,
    shapes: [
      { tag: 'rect', width: '1024', height: '1024', rx: '230', fill: '#2F5BEA' },
      {
        tag: 'path',
        d: MARK_PATH,
        fill: 'none',
        stroke: '#FFFFFF',
        'stroke-width': '112',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    ],
  })
})

test('AC219: the logo is left of the title at 1280x800', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await expectHeader(page, 280)
  await proof(page, testInfo, 'AC219')
})

test('AC220: the logo is left of the title at 375x667 and nothing scrolls sideways', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await expectHeader(page, 24)
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  await proof(page, testInfo, 'AC220')
})

test('AC221: the logo stays in place in every state of the page', async ({ page }, testInfo) => {
  await expect(page.getByText('Nothing to do. Add your first task.')).toBeVisible()
  const first = await logoBox(page)
  const expectLogoInPlace = async () => {
    await expect(page.locator('img')).toHaveCount(1)
    const image = await logoBox(page)
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      near(image[key], first[key], `logo ${key}`)
    }
    near(image.width, 40, 'logo width')
    near(image.height, 40, 'logo height')
    expect(image.x + image.width).toBeLessThan((await titleTextBox(page)).x)
  }
  await expectLogoInPlace()

  await page.evaluate(() => {
    const task = { id: 't1', title: 'Buy milk', done: false, createdAt: 1, completedAt: null, groupId: 'g1' }
    localStorage.setItem('todo-list.v1', JSON.stringify([task]))
    localStorage.setItem('todo-list.groups.v1', JSON.stringify([{ id: 'g1', name: 'Groceries' }]))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Edit Buy milk' }).click()
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible()
  await expectLogoInPlace()
  await page.getByRole('button', { name: 'Cancel' }).click()

  const search = page.getByRole('searchbox', { name: 'Search tasks' })
  await search.fill('zzz')
  await expect(page.getByText('No tasks match your search.')).toBeVisible()
  await expectLogoInPlace()
  await search.fill('')

  await page.getByRole('button', { name: 'Delete Groceries' }).click()
  await expect(page.getByRole('alertdialog', { name: 'Delete "Groceries"?' })).toBeVisible()
  await expectLogoInPlace()
  await proof(page, testInfo, 'AC221')
})

test('AC222: the title keeps its look and nothing below it moves', async ({ page }, testInfo) => {
  await logoLoaded(page)
  const title = page.locator('h1')
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(title).toHaveText('To-do')
    await expect(title).toHaveCSS('font-family', /^"?Inter\b/)
    await expect(title).toHaveCSS('font-size', '32px')
    await expect(title).toHaveCSS('font-weight', '700')
    await expect(title).toHaveCSS('line-height', '40px')
    await expect(title).toHaveCSS('color', 'rgb(26, 26, 26)')
    near((await page.locator('.add-card').boundingBox())!.y, 112, `add card top at ${viewport.width}`)
  }
  await proof(page, testInfo, 'AC222')
})

test('AC223: screen readers get only To-do and the logo is no control', async ({ page }, testInfo) => {
  await logoLoaded(page)
  await expect(page.getByRole('heading', { level: 1, name: 'To-do', exact: true })).toHaveCount(1)
  await expect(page.getByRole('img')).toHaveCount(0)
  await expect(logo(page)).toHaveAttribute('alt', '')
  await expect(
    page.locator('a img, button img, [role="button"] img, [role="link"] img'),
  ).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox', { name: 'New task' })).toBeFocused()
  await proof(page, testInfo, 'AC223')
})

test('AC224: the page links both icons and keeps its title', async ({ page }) => {
  await expect(page).toHaveTitle('To-do')
  const icons = page.locator('head link[rel="icon"]')
  await expect(icons).toHaveCount(2)
  await expect(page.locator('head link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1)
  await expect(page.locator('head link[rel="icon"][type="image/png"][sizes="32x32"]')).toHaveCount(1)
})

test('AC225: each icon link returns a real image', async ({ page }) => {
  // The dev server answers a missing file with 200 and the HTML page, so the type and body count.
  const svg = await page.request.get(await iconHref(page, 'image/svg+xml'))
  expect(svg.status()).toBe(200)
  expect(svg.headers()['content-type']).toBe('image/svg+xml')
  expect(await svg.text()).toContain(MARK_PATH)

  const png = await page.request.get(await iconHref(page, 'image/png'))
  expect(png.status()).toBe(200)
  expect(png.headers()['content-type']).toBe('image/png')
  expect([...(await png.body()).subarray(0, 8)]).toEqual(PNG_SIGNATURE)
})

test('AC226: the PNG fallback is 32x32 with the mark and transparent corners', async ({ page }) => {
  const response = await page.request.get(await iconHref(page, 'image/png'))
  const { width, height, rgba } = await pixels(page, await response.body(), [
    [0, 0],
    [31, 0],
    [0, 31],
    [31, 31],
    [4, 16],
    [13, 22],
  ])
  expect([width, height]).toEqual([32, 32])
  expect(rgba.slice(0, 4).map((corner) => corner[3])).toEqual([0, 0, 0, 0])
  expect(nearColour(rgba[4], BLUE), `(4, 16) is ${rgba[4]}`).toBe(true)
  expect(nearColour(rgba[5], WHITE), `(13, 22) is ${rgba[5]}`).toBe(true)
})

test('AC227: the logo and the icons come from the app, and the logo is the SVG tab icon', async ({
  page,
}) => {
  const image = await logo(page).evaluate(async (el) => {
    const img = el as HTMLImageElement
    await img.decode()
    return { src: img.src, complete: img.complete }
  })
  expect(image.complete).toBe(true)
  const svg = await iconHref(page, 'image/svg+xml')
  expect(image.src).toBe(svg)
  const { host } = new URL(page.url())
  for (const address of [image.src, svg, await iconHref(page, 'image/png')]) {
    expect(new URL(address).host, address).toBe(host)
  }
})

test('AC231: no manifest and no Apple touch icon', async ({ page }) => {
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(0)
})
