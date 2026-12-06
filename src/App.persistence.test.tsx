import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const EMPTY = 'Nothing to do. Add your first task.'
const KEY = 'todo-list.v1'

function titles(): string[] {
  return within(screen.getByRole('list', { name: 'Tasks' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.task-title')?.textContent ?? '')
}

type User = ReturnType<typeof userEvent.setup>

async function addTasks(user: User, ...names: string[]) {
  for (const name of names) {
    await user.type(screen.getByRole('textbox', { name: 'New task' }), `${name}{Enter}`)
  }
}

function box(name: string) {
  return screen.getByRole('checkbox', { name })
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App persistence', () => {
  it('AC19: Buy milk is still there and still done after reopening', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await addTasks(user, 'Buy milk')
    await user.click(box('Buy milk'))
    first.unmount()
    render(<App />)
    expect(titles()).toEqual(['Buy milk'])
    expect(box('Buy milk')).toBeChecked()
  })

  it('AC19: a remount shows the same list, done states and order', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await addTasks(user, 'A', 'B', 'C')
    await user.click(box('A'))
    await user.click(box('C'))
    expect(titles()).toEqual(['B', 'A', 'C'])
    first.unmount()
    render(<App />)
    expect(titles()).toEqual(['B', 'A', 'C'])
    expect(box('A')).toBeChecked()
    expect(box('C')).toBeChecked()
    expect(box('B')).not.toBeChecked()
  })

  it('AC20: adding writes to todo-list.v1 straight away', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk')
    expect(localStorage.getItem(KEY)).toContain('Buy milk')
  })

  it('AC20: deleting removes the task from the stored value', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk')
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(localStorage.getItem(KEY)).not.toContain('Buy milk')
  })

  it('AC20: ticking and unticking are saved', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk')
    await user.click(box('Buy milk'))
    expect(JSON.parse(localStorage.getItem(KEY) ?? '[]')[0].done).toBe(true)
    await user.click(box('Buy milk'))
    expect(JSON.parse(localStorage.getItem(KEY) ?? '[]')[0].done).toBe(false)
  })

  it('AC21: unreadable stored data shows the empty state and adding still works', async () => {
    const user = userEvent.setup()
    localStorage.setItem(KEY, 'not json{')
    render(<App />)
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    await addTasks(user, 'Buy milk')
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC21: opening the app does not overwrite unreadable data', () => {
    localStorage.setItem(KEY, 'not json{')
    render(<App />)
    expect(localStorage.getItem(KEY)).toBe('not json{')
  })

  it('AC21: adding still works when localStorage throws', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    render(<App />)
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    await addTasks(user, 'Buy milk')
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC22: opening the app writes nothing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)
    expect(spy).not.toHaveBeenCalled()
  })

  it('AC22: a storage event from another tab does not change the list', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'A')
    const other = JSON.stringify([
      { id: 'b', title: 'B', done: false, createdAt: 1, completedAt: null },
    ])
    localStorage.setItem(KEY, other)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: other }))
    })
    expect(titles()).toEqual(['A'])
  })

  it('AC22: last write wins', async () => {
    const user = userEvent.setup()
    const one = render(<App />)
    const two = render(<App />)
    const add = async (c: HTMLElement, name: string) => {
      await user.type(within(c).getByRole('textbox', { name: 'New task' }), `${name}{Enter}`)
    }
    await add(one.container, 'A')
    await add(two.container, 'B')
    const stored = localStorage.getItem(KEY) ?? ''
    expect(stored).toContain('B')
    expect(stored).not.toContain('"A"')
    one.unmount()
    two.unmount()
    render(<App />)
    expect(titles()).toEqual(['B'])
  })
})
