import { expect, test, type Page } from '@playwright/test'

const BLUE = [47, 91, 234, 255]
const WHITE = [255, 255, 255, 255]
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

test('AC231: no manifest and no Apple touch icon', async ({ page }) => {
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(0)
})
