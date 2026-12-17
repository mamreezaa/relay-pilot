import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'
const TOO_LONG = 'Keep it under 200 characters.'
const NO_MATCH = 'No tasks match your search.'

type User = ReturnType<typeof userEvent.setup>

function task(id: string, title: string, createdAt: number, extra: object = {}) {
  return { id, title, done: false, createdAt, completedAt: null, ...extra }
}

function seed(tasks: unknown[], groups?: unknown) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks))
  if (groups !== undefined) localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

function storedTitles(): string[] {
  return JSON.parse(localStorage.getItem(TASKS_KEY)!).map((t: { title: string }) => t.title)
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

function titleField() {
  return screen.getByRole('textbox', { name: 'Task title' }) as HTMLInputElement
}

function queryTitleField() {
  return screen.queryByRole('textbox', { name: 'Task title' })
}

function searchBox() {
  return screen.getByRole('searchbox', { name: 'Search tasks' })
}

function titles(): string[] {
  return Array.from(document.querySelectorAll('.task-title')).map((el) => el.textContent ?? '')
}

function checkboxNames(): (string | null)[] {
  return screen.getAllByRole('checkbox').map((cb) => cb.getAttribute('aria-label'))
}

// Typing replaces the old text, because the pencil selects all of it.
async function edit(user: User, from: string, to: string) {
  await user.click(button(`Edit ${from}`))
  await user.keyboard(to)
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('editing a task title', () => {
  it('AC110: the pencil opens a focused, selected field with Save and Cancel', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    const field = titleField()
    expect(field).toHaveValue('Buy milk')
    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Buy milk'.length])
    expect(
      within(screen.getByRole('listitem')).getAllByRole('button').map((b) => b.textContent),
    ).toEqual(['Save', 'Cancel'])
    expect(titles()).toEqual([])
    await user.keyboard('Oat milk')
    expect(field).toHaveValue('Oat milk')
  })

  it('AC111: Save and Enter save the trimmed title and close the field', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await edit(user, 'Buy milk', '  Oat milk  ')
    await user.click(button('Save'))
    expect(titles()).toEqual(['Oat milk'])
    expect(storedTitles()).toEqual(['Oat milk'])
    expect(queryTitleField()).toBeNull()
    await edit(user, 'Oat milk', 'Soy milk{Enter}')
    expect(titles()).toEqual(['Soy milk'])
    expect(storedTitles()).toEqual(['Soy milk'])
    expect(queryTitleField()).toBeNull()
  })

  it('AC112: Cancel and Esc bring back the old title', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk')
    await user.click(button('Cancel'))
    expect(titles()).toEqual(['Buy milk'])
    expect(queryTitleField()).toBeNull()
    await edit(user, 'Buy milk', 'Oat milk{Escape}')
    expect(titles()).toEqual(['Buy milk'])
    expect(queryTitleField()).toBeNull()
    expect(storedTitles()).toEqual(['Buy milk'])
  })

  it('AC112: Esc while composing does not cancel', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk')
    fireEvent.keyDown(titleField(), { key: 'Escape', isComposing: true })
    expect(titleField()).toHaveValue('Oat milk')
    fireEvent.keyDown(titleField(), { key: 'Escape', keyCode: 229 })
    expect(titleField()).toHaveValue('Oat milk')
    fireEvent.keyDown(titleField(), { key: 'Escape', keyCode: 27 })
    expect(queryTitleField()).toBeNull()
  })

  it('AC113: editing another task drops the first edit', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 2), task('2', 'Buy bread', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk')
    await user.click(button('Edit Buy bread'))
    expect(titles()).toEqual(['Buy milk'])
    expect(screen.getAllByRole('textbox', { name: 'Task title' })).toHaveLength(1)
    expect(titleField()).toHaveValue('Buy bread')
    expect(titleField()).toHaveFocus()
    expect(storedTitles()).toEqual(['Buy milk', 'Buy bread'])
  })

  it('AC114: an open edit survives adding, creating a group, clicking elsewhere and searching', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk')
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Call dad{Enter}')
    expect(titleField()).toHaveValue('Oat milk')
    await user.type(screen.getByRole('textbox', { name: 'New group' }), 'Home{Enter}')
    expect(titleField()).toHaveValue('Oat milk')
    await user.click(screen.getByRole('main'))
    expect(titleField()).toHaveValue('Oat milk')
    await user.type(searchBox(), 'boss')
    expect(queryTitleField()).toBeNull()
    await user.clear(searchBox())
    expect(titleField()).toHaveValue('Oat milk')
    expect(searchBox()).toHaveFocus()
    expect(titles()).toEqual(['Call dad'])
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Home')
    expect(storedTitles()).toEqual(['Buy milk', 'Call dad'])
  })

  it('AC115: an empty or blank title cannot be saved', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    expect(button('Save')).toBeEnabled()
    for (const text of ['', '   ']) {
      await user.clear(titleField())
      if (text !== '') await user.type(titleField(), text)
      expect(button('Save')).toBeDisabled()
      await user.type(titleField(), '{Enter}')
      fireEvent.submit(titleField().form!)
      expect(titleField()).toHaveValue(text)
      expect(screen.queryByRole('alert')).toBeNull()
    }
    expect(storedTitles()).toEqual(['Buy milk'])
  })

  it('AC116: a title over 200 characters shows the message and keeps the text; 200 thumbs-up are saved', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    expect(titleField()).not.toHaveAttribute('aria-invalid')
    expect(titleField()).not.toHaveAttribute('aria-describedby')
    fireEvent.change(titleField(), { target: { value: 'a'.repeat(201) } })
    expect(screen.queryByRole('alert')).toBeNull()
    await user.keyboard('{Enter}')
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(TOO_LONG)
    expect(alert).toHaveAttribute('id', 'edit-error')
    expect(titleField()).toHaveValue('a'.repeat(201))
    expect(titleField()).toHaveAttribute('aria-invalid', 'true')
    expect(titleField()).toHaveAttribute('aria-describedby', 'edit-error')
    expect(storedTitles()).toEqual(['Buy milk'])
    fireEvent.change(titleField(), { target: { value: '👍'.repeat(200) } })
    await user.keyboard('{Enter}')
    expect(titles()).toEqual(['👍'.repeat(200)])
    expect(storedTitles()).toEqual(['👍'.repeat(200)])
  })

  it('AC120: the message stays at 201 and hides at 200 characters', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    fireEvent.change(titleField(), { target: { value: 'a'.repeat(202) } })
    await user.click(button('Save'))
    expect(screen.getByRole('alert')).toHaveTextContent(TOO_LONG)
    await user.type(titleField(), '{Backspace}')
    expect(titleField()).toHaveValue('a'.repeat(201))
    expect(screen.getByRole('alert')).toHaveTextContent(TOO_LONG)
    await user.type(titleField(), '{Backspace}')
    expect(titleField()).toHaveValue('a'.repeat(200))
    expect(screen.queryByRole('alert')).toBeNull()
    await user.type(titleField(), 'a')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('AC122: an edited task keeps its place, group and done state', async () => {
    const user = userEvent.setup()
    seed(
      [
        task('1', 'Buy bread', 3, { groupId: 'g1' }),
        task('2', 'Buy milk', 2, { groupId: 'g1' }),
        task('3', 'Eggs', 1, { groupId: 'g1', done: true, completedAt: 5 }),
      ],
      [{ id: 'g1', name: 'Groceries' }],
    )
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk{Enter}')
    await edit(user, 'Eggs', 'Brown eggs{Enter}')
    const items = within(screen.getByRole('list', { name: 'Groceries' })).getAllByRole('listitem')
    expect(items.map((li) => li.querySelector('.task-title')!.textContent)).toEqual([
      'Buy bread',
      'Oat milk',
      'Brown eggs',
    ])
    expect(items.map((li) => li.classList.contains('done'))).toEqual([false, false, true])
    expect(screen.getByRole('checkbox', { name: 'Brown eggs' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Oat milk' })).not.toBeChecked()
  })

  it('AC124: search uses the new title at once', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 2), task('2', 'Call mom', 1)])
    render(<App />)
    await user.type(searchBox(), 'milk')
    await edit(user, 'Buy milk', 'Buy rice{Enter}')
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument()
    expect(document.body).toHaveFocus()
    await user.clear(searchBox())
    expect(titles()).toEqual(['Buy rice', 'Call mom'])
    expect(searchBox()).toHaveFocus()
    await user.type(searchBox(), 'rice')
    expect(titles()).toEqual(['Buy rice'])
  })

  it('AC134: only the title changes in storage and it is there after reopening', async () => {
    const user = userEvent.setup()
    const tasks = [
      task('1', 'Buy milk', 1, { groupId: 'g1' }),
      task('2', 'Eggs', 2, { groupId: 'g1', done: true, completedAt: 5 }),
      task('3', 'Call mom', 3),
    ]
    seed(tasks, [{ id: 'g1', name: 'Groceries' }])
    const groupsBefore = localStorage.getItem(GROUPS_KEY)
    const first = render(<App />)
    await edit(user, 'Buy milk', 'Oat milk{Enter}')
    expect(JSON.parse(localStorage.getItem(TASKS_KEY)!)).toEqual([
      { ...tasks[0], title: 'Oat milk' },
      tasks[1],
      tasks[2],
    ])
    expect(localStorage.getItem(GROUPS_KEY)).toBe(groupsBefore)
    expect(Object.keys(localStorage).sort()).toEqual([GROUPS_KEY, TASKS_KEY])
    first.unmount()
    render(<App />)
    expect(titles()).toEqual(['Call mom', 'Oat milk', 'Eggs'])
  })

  it('AC135: an unchanged save closes the field and writes nothing', async () => {
    const user = userEvent.setup()
    const raw = JSON.stringify([task('1', 'Buy milk', 1)])
    localStorage.setItem(TASKS_KEY, raw)
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)
    await edit(user, 'Buy milk', ' Buy milk ')
    expect(titleField()).toHaveValue(' Buy milk ')
    await user.click(button('Save'))
    expect(queryTitleField()).toBeNull()
    expect(titles()).toEqual(['Buy milk'])
    expect(localStorage.getItem(TASKS_KEY)).toBe(raw)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('AC136: pasted line breaks in the title field become spaces', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    await user.paste('Oat\nmilk')
    expect(titleField()).toHaveValue('Oat milk')
    await user.keyboard('{Enter}')
    expect(titles()).toEqual(['Oat milk'])
  })

  it('AC137: Delete is hidden only on the task being edited', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 2), task('2', 'Buy bread', 1)])
    render(<App />)
    expect(screen.getAllByRole('button', { name: /^Delete / })).toHaveLength(2)
    await user.click(button('Edit Buy milk'))
    const left = screen.getAllByRole('button', { name: /^Delete / })
    expect(left).toHaveLength(1)
    expect(left[0]).toHaveAccessibleName('Delete Buy bread')
  })

  it('AC138: focus returns to the pencil after Enter, Save, Cancel and Esc', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 2), task('2', 'Buy bread', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk{Enter}')
    expect(button('Edit Oat milk')).toHaveFocus()
    await edit(user, 'Oat milk', 'Soy milk')
    await user.click(button('Save'))
    expect(button('Edit Soy milk')).toHaveFocus()
    await edit(user, 'Soy milk', 'Rice milk')
    await user.click(button('Cancel'))
    expect(button('Edit Soy milk')).toHaveFocus()
    await edit(user, 'Soy milk', 'Rice milk{Escape}')
    expect(button('Edit Soy milk')).toHaveFocus()
  })

  it('AC139: ticking a task being edited moves it and keeps the edit open', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 2), task('2', 'Buy bread', 1)])
    render(<App />)
    await edit(user, 'Buy milk', 'Oat milk')
    expect(checkboxNames()).toEqual(['Buy milk', 'Buy bread'])
    await user.click(screen.getByRole('checkbox', { name: 'Buy milk' }))
    expect(checkboxNames()).toEqual(['Buy bread', 'Buy milk'])
    expect(titleField()).toHaveValue('Oat milk')
    await user.click(button('Save'))
    expect(titles()).toEqual(['Buy bread', 'Oat milk'])
    expect(screen.getByRole('checkbox', { name: 'Oat milk' })).toBeChecked()
    expect(screen.getByText('Oat milk').closest('li')).toHaveClass('done')
  })
})
