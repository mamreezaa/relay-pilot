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
})
