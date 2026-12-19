import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'
const GROCERIES = { id: 'g1', name: 'Groceries' }
const HOME = { id: 'g2', name: 'Home' }

function task(id: string, title: string, createdAt: number, extra: object = {}) {
  return { id, title, done: false, createdAt, completedAt: null, ...extra }
}

function seed(tasks: unknown[], groups: unknown[]) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks))
  localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('deleting', () => {
  it('AC169: deleting an empty group does not write the task list', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [GROCERIES, HOME])
    const tasksBefore = localStorage.getItem(TASKS_KEY)
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)
    await user.click(button('Delete Home'))
    expect(setItem.mock.calls).toEqual([[GROUPS_KEY, JSON.stringify([GROCERIES])]])
    expect(localStorage.getItem(TASKS_KEY)).toBe(tasksBefore)
  })

  it('AC192: a repeated Enter does not press a trash button', () => {
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [GROCERIES])
    render(<App />)
    for (const name of ['Delete Buy milk', 'Delete Groceries']) {
      // Enter presses a button unless its keydown is prevented.
      for (const repeat of [false, true]) {
        const keyDown = createEvent.keyDown(button(name), { key: 'Enter', repeat })
        fireEvent(button(name), keyDown)
        expect(keyDown.defaultPrevented, `${name}, repeat ${repeat}`).toBe(repeat)
      }
    }
  })
})
