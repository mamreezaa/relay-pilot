import { describe, expect, it } from 'vitest'
import { filterTasks } from './search'
import type { Task } from './tasks'

function t(title: string, done = false): Task {
  return { id: title, title, done, createdAt: 0, completedAt: done ? 1 : null }
}

const titles = (tasks: Task[]) => tasks.map((x) => x.title)

describe('filterTasks', () => {
  it('AC42: milk matches only Buy milk', () => {
    expect(titles(filterTasks([t('Buy milk'), t('Call mom')], 'milk'))).toEqual(['Buy milk'])
  })

  it('AC42: MILK matches only Buy milk (case-insensitive)', () => {
    expect(titles(filterTasks([t('Buy milk'), t('Call mom')], 'MILK'))).toEqual(['Buy milk'])
  })

  it('AC42: special characters match literally', () => {
    expect(titles(filterTasks([t('a.b'), t('ab')], '.'))).toEqual(['a.b'])
    expect(filterTasks([t('ab')], '(')).toEqual([])
  })

  it('AC43: leading and trailing spaces are trimmed', () => {
    expect(titles(filterTasks([t('Buy milk'), t('Call mom')], '  milk  '))).toEqual(['Buy milk'])
  })

  it('AC43: inner spaces are kept', () => {
    expect(filterTasks([t('Buy milk'), t('Call mom')], 'buy  milk')).toEqual([])
  })

  it('AC44: no accent folding', () => {
    expect(filterTasks([t('Café')], 'cafe')).toEqual([])
  })

  it('AC44: matches the stored title with its line break', () => {
    const task = t('Buy\nmilk')
    expect(filterTasks([task], 'buy milk')).toEqual([])
    expect(filterTasks([task], 'milk')).toEqual([task])
  })

  it('AC45: done tasks are searched', () => {
    const done = t('Buy milk', true)
    const result = filterTasks([done, t('Call mom')], 'milk')
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(done)
  })

  it('AC46: keeps the input order', () => {
    const input = [t('Buy bread'), t('Call mom'), t('Buy milk')]
    expect(titles(filterTasks(input, 'buy'))).toEqual(['Buy bread', 'Buy milk'])
  })

  it('AC50: empty or whitespace-only query returns every task', () => {
    const input = [t('Buy bread'), t('Call mom'), t('Buy milk')]
    for (const q of ['', '   ', '\t\n ']) {
      const result = filterTasks(input, q)
      expect(titles(result)).toEqual(['Buy bread', 'Call mom', 'Buy milk'])
      expect(result).not.toBe(input)
    }
  })
})
