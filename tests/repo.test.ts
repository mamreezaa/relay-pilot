import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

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
})
