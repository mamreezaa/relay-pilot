import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import playwrightConfig from '../playwright.config'

const root = resolve(__dirname, '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

describe('repo', () => {
  it('AC2: package.json lists react, vite, typescript, vitest and @playwright/test', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies }
    for (const name of ['react', 'vite', 'typescript', 'vitest', '@playwright/test']) {
      expect(all, name).toHaveProperty([name])
    }
  })

  it('AC3: npm run dev starts vite and there is no deploy config', () => {
    expect(pkg.scripts.dev.startsWith('vite')).toBe(true)
    for (const name of Object.keys(pkg.scripts)) {
      expect(name).not.toContain('deploy')
    }
    for (const file of ['vercel.json', 'netlify.toml', '.github/workflows/deploy.yml']) {
      expect(existsSync(resolve(root, file)), file).toBe(false)
    }
  })

  it('AC27: Playwright runs Chromium, Firefox and WebKit at 1280x800 and 375x667', () => {
    const projects = playwrightConfig.projects ?? []
    expect(projects).toHaveLength(6)
    const pairs = projects
      .map((p) => {
        const use = p.use ?? {}
        const browser = use.defaultBrowserType ?? use.browserName
        return `${browser}|${use.viewport?.width}x${use.viewport?.height}`
      })
      .sort()
    const expected = ['chromium', 'firefox', 'webkit']
      .flatMap((b) => ['1280x800', '375x667'].map((v) => `${b}|${v}`))
      .sort()
    expect(pairs).toEqual(expected)
  })

  it('AC27: the e2e suite has the 4 PRD example tests', () => {
    const dir = resolve(root, 'e2e')
    const titles: string[] = []
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.spec.ts'))) {
      const text = readFileSync(resolve(dir, file), 'utf8')
      for (const m of text.matchAll(/\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) {
        titles.push(m[2])
      }
    }
    for (const needle of ['Add Buy milk', 'Tick Buy milk', 'Reopen', '201 characters']) {
      expect(
        titles.some((t) => t.includes(needle)),
        needle,
      ).toBe(true)
    }
  })

  it('AC27: CI runs the full Vitest and Playwright suites', () => {
    const ci = readFileSync(resolve(root, 'ci/test.sh'), 'utf8')
    expect(ci).toContain('npx vitest run')
    expect(ci).toMatch(/npx playwright test\s*$/m)
    expect(ci).not.toContain('--project')
    expect(ci).toMatch(/playwright install[^\n]*chromium firefox webkit/)
  })

  it('AC38: the web app makes no network call, so search needs no backend', () => {
    const dir = resolve(root, 'src')
    const files = readdirSync(dir).filter(
      (f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && f !== 'test-setup.ts',
    )
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const text = readFileSync(resolve(dir, f), 'utf8')
      for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', '/todos']) {
        expect(text.includes(bad), `${f} contains ${bad}`).toBe(false)
      }
    }
  })

  it('AC105: no source file makes a network call or names an API path', () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? walk(resolve(dir, e.name))
          : [resolve(dir, e.name)],
      )
    const files = walk(resolve(root, 'src')).filter(
      (f) => !/\.test\./.test(f) && !/test-setup\.ts$/.test(f),
    )
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
      for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', '/todos', '/groups']) {
        expect(text.includes(bad), `${f} contains ${bad}`).toBe(false)
      }
    }
  })

  it('AC60: the e2e suite has the 5 search PRD example tests with AC titles', () => {
    const dir = resolve(root, 'e2e')
    const collect = (file: string) => {
      const text = readFileSync(resolve(dir, file), 'utf8')
      return [...text.matchAll(/\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2])
    }
    const all = readdirSync(dir)
      .filter((f) => f.endsWith('.spec.ts'))
      .flatMap(collect)
    expect(all).toContain('AC42: milk shows only Buy milk')
    expect(all).toContain('AC42: MILK shows only Buy milk')
    for (const prefix of ['AC45:', 'AC48:', 'AC49:']) {
      expect(all.some((t) => t.startsWith(prefix)), prefix).toBe(true)
    }
    const searchTitles = collect('search.spec.ts')
    expect(searchTitles.length).toBeGreaterThan(0)
    for (const t of searchTitles) {
      const m = /^AC(\d+):/.exec(t)
      expect(m, t).not.toBeNull()
      expect(Number(m![1]), t).toBeGreaterThanOrEqual(38)
    }
  })

  it('AC210: the changed signed-off tests keep their AC IDs, and AC166 expects the five buttons', () => {
    const read = (file: string) => readFileSync(resolve(root, file), 'utf8')
    for (const [file, ids] of [
      ['src/App.groups.test.tsx', ['AC108']],
      ['e2e/groups.spec.ts', ['AC108']],
      ['src/App.edit.test.tsx', ['AC166']],
      ['e2e/edit.spec.ts', ['AC166', 'AC137']],
      ['e2e/look.spec.ts', ['AC150']],
    ] as const) {
      const titles = [...read(file).matchAll(/\b(?:it|test)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2])
      for (const id of ids) {
        expect(titles.some((t) => t.startsWith(`${id}:`)), `${id} in ${file}`).toBe(true)
      }
    }
    for (const file of ['src/App.edit.test.tsx', 'e2e/edit.spec.ts']) {
      const text = read(file)
      const body = text.slice(text.indexOf('AC166:'))
      const names = /\[\s*'Create group'[^\]]*\]/.exec(body)
      expect([...names![0].matchAll(/'([^']*)'/g)].map((m) => m[1]), file).toEqual([
        'Create group',
        'Rename Groceries',
        'Delete Groceries',
        'Edit Buy milk',
        'Delete Buy milk',
      ])
    }
  })

  it('AC229: every logo test names an AC of its spec, and the header screenshots are taken', () => {
    const text = readFileSync(resolve(root, 'e2e/logo.spec.ts'), 'utf8')
    const titles = [...text.matchAll(/\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2])
    expect(titles.length).toBeGreaterThan(0)
    for (const t of titles) {
      const m = /^AC(\d+):/.exec(t)
      expect(m, t).not.toBeNull()
      expect(Number(m![1]), t).toBeGreaterThanOrEqual(213)
      expect(Number(m![1]), t).toBeLessThanOrEqual(231)
    }
    for (const id of ['AC219', 'AC220']) {
      expect(text).toContain(`proof(page, testInfo, '${id}')`)
    }
  })

  it('AC230: AC212 allows only the logo', () => {
    const text = readFileSync(resolve(root, 'e2e/delete.spec.ts'), 'utf8')
    const start = text.indexOf("test('AC212:")
    expect(start).toBeGreaterThan(-1)
    const body = text.slice(start, text.indexOf('\n})', start))
    for (const line of [
      "[\n    'Create group',\n    'Rename Groceries',\n    'Delete Groceries',\n    'Edit Buy milk',\n    'Delete Buy milk',\n  ]",
      "expect(page.locator('img')).toHaveCount(1)",
      "expect(title.locator('img')).toHaveCount(1)",
      "document.querySelectorAll('svg')",
      "expect(logos, 'svgs in or before the title').toBe(0)",
      "button(page, 'Delete Buy milk').click()",
      'expect(page.getByText(/undo|restore/i)).toHaveCount(0)',
    ]) {
      expect(body).toContain(line)
    }
  })

  it('AC259: every progress test names an AC of its spec', () => {
    for (const file of ['e2e/progress.spec.ts', 'src/progress.test.ts']) {
      const text = readFileSync(resolve(root, file), 'utf8')
      const tests = [
        ...text.matchAll(/^ *(?:it|test)(?:\.each\([\s\S]*?\]\))?\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gm),
      ]
      expect(tests.length, file).toBeGreaterThan(0)
      // No test is written in a form that the search above misses.
      expect(tests.length, file).toBe([...text.matchAll(/^ *(?:it|test)[.(]/gm)].length)
      for (const found of tests) {
        const title = found[2]
        const id = /^AC(\d+): /.exec(title)
        expect(id, title).not.toBeNull()
        expect(Number(id![1]), title).toBeGreaterThanOrEqual(232)
        expect(Number(id![1]), title).toBeLessThanOrEqual(262)
        if (!file.startsWith('e2e/')) continue
        const body = text.slice(found.index, text.indexOf('\n})\n', found.index))
        const proofs = [...body.matchAll(/await proof\(page, testInfo, '(.*)'\)/g)].map((m) => m[1])
        expect(proofs, title).toEqual([`AC${id![1]}`])
      }
    }
  })

  it('AC260: AC147 checks the gaps around the line, and AC222 is unchanged', () => {
    const bodyOf = (file: string, id: string) => {
      const text = readFileSync(resolve(root, file), 'utf8')
      const start = text.indexOf(`test('${id}:`)
      expect(start, id).toBeGreaterThan(-1)
      return text.slice(start, text.indexOf('\n})', start))
    }
    const look = bodyOf('e2e/look.spec.ts', 'AC147')
    expect(look).toContain('near(gap(titleBox, progressBox), 24,')
    expect(look).toContain('near(gap(progressBox, cardBox), 24,')
    expect(bodyOf('e2e/logo.spec.ts', 'AC222')).toContain(
      "near((await page.locator('.add-card').boundingBox())!.y, 112,",
    )
  })

  it('AC261: the README describes the line', () => {
    const readme = readFileSync(resolve(root, 'README.md'), 'utf8')
    const section = readme.split(/^## /m).find((part) => part.startsWith('Progress\n'))
    expect(section, '## Progress').toBeDefined()
    for (const fact of [/\bcount\b/, /\bpercentage\b/, /\bbar\b/, /rounded down/, /search/, /hidden/]) {
      expect(section).toMatch(fact)
    }
  })

  it('AC228: the logo adds no dependency', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['react', 'react-dom'])
    expect(Object.keys(pkg.devDependencies).sort()).toEqual([
      '@playwright/test',
      '@testing-library/dom',
      '@testing-library/jest-dom',
      '@testing-library/react',
      '@testing-library/user-event',
      '@types/node',
      '@types/react',
      '@types/react-dom',
      '@vitejs/plugin-react',
      'jsdom',
      'typescript',
      'vite',
      'vitest',
    ])
  })
})
