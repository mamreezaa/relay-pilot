import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'
const TOO_LONG = 'Keep it under 200 characters.'
const NO_MATCH = 'No tasks match your search.'
const LENGTH = 'Group name must be 1-50 characters'
const TAKEN = 'A group with this name already exists'
const GROCERIES = { id: 'g1', name: 'Groceries' }
const WORK = { id: 'g2', name: 'Work' }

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

function storedNames(): string[] {
  return JSON.parse(localStorage.getItem(GROUPS_KEY)!).map((g: { name: string }) => g.name)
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

function nameField() {
  return screen.getByRole('textbox', { name: 'Group name' }) as HTMLInputElement
}

function queryNameField() {
  return screen.queryByRole('textbox', { name: 'Group name' })
}

function headings(): string[] {
  return screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '')
}

function buttonNames(): (string | null)[] {
  return screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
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

async function rename(user: User, from: string, to: string) {
  await user.click(button(`Rename ${from}`))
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

describe('renaming a group', () => {
  it('AC109: every task and every group heading has exactly one pencil', () => {
    seed(
      [
        task('1', 'Call mom', 3),
        task('2', 'Buy milk', 2, { groupId: 'g1' }),
        task('3', 'Eggs', 1, { groupId: 'g1', done: true, completedAt: 5 }),
      ],
      [GROCERIES],
    )
    render(<App />)
    const pencils = screen.getAllByRole('button', { name: /^(Edit|Rename) / })
    expect(pencils.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Edit Call mom',
      'Rename Groceries',
      'Edit Buy milk',
      'Edit Eggs',
    ])
    const heading = screen.getByRole('heading', { level: 2 })
    expect(heading.textContent).toBe('Groceries')
    expect(heading.querySelector('button')).toBeNull()
    expect(heading.nextElementSibling).toBe(button('Rename Groceries'))
  })

  it('AC110: Rename opens a focused, selected Group name field', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [GROCERIES])
    render(<App />)
    await user.click(button('Rename Groceries'))
    const field = nameField()
    expect(field).toHaveValue('Groceries')
    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Groceries'.length])
    expect(within(field.form!).getAllByRole('button').map((b) => b.textContent)).toEqual(['Save', 'Cancel'])
    expect(headings()).toEqual([])
    expect(screen.queryByRole('button', { name: /^Rename / })).toBeNull()
    expect(titles()).toEqual(['Buy milk'])
    await user.keyboard('Food')
    expect(field).toHaveValue('Food')
  })

  it('AC111: Save and Enter save the trimmed group name', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES])
    render(<App />)
    await rename(user, 'Groceries', '  Food  ')
    await user.click(button('Save'))
    expect(headings()).toEqual(['Food'])
    expect(storedNames()).toEqual(['Food'])
    expect(queryNameField()).toBeNull()
    await rename(user, 'Food', 'Shopping{Enter}')
    expect(headings()).toEqual(['Shopping'])
    expect(storedNames()).toEqual(['Shopping'])
    expect(queryNameField()).toBeNull()
  })

  it('AC112: Cancel and Esc bring back the old group name', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES])
    render(<App />)
    await rename(user, 'Groceries', 'Food')
    await user.click(button('Cancel'))
    expect(headings()).toEqual(['Groceries'])
    expect(queryNameField()).toBeNull()
    await rename(user, 'Groceries', 'Food{Escape}')
    expect(headings()).toEqual(['Groceries'])
    expect(queryNameField()).toBeNull()
    expect(storedNames()).toEqual(['Groceries'])
  })

  it('AC113: renaming a group drops the open task edit', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1)], [WORK])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    fireEvent.change(titleField(), { target: { value: 'a'.repeat(201) } })
    await user.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(TOO_LONG)
    await user.click(button('Rename Work'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(titles()).toEqual(['Buy milk'])
    expect(queryTitleField()).toBeNull()
    expect(nameField()).toHaveValue('Work')
    expect(nameField()).toHaveFocus()
    expect(nameField()).not.toHaveAttribute('aria-invalid')
    expect(storedTitles()).toEqual(['Buy milk'])
  })

  it('AC113: a task and a group with the same id are edited separately', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1, { groupId: '1' })], [{ id: '1', name: 'Groceries' }])
    render(<App />)
    await user.click(button('Edit Buy milk'))
    expect(queryNameField()).toBeNull()
    expect(headings()).toEqual(['Groceries'])
    await user.click(button('Rename Groceries'))
    expect(queryTitleField()).toBeNull()
    expect(titles()).toEqual(['Buy milk'])
    await user.keyboard('Food{Enter}')
    expect(button('Rename Food')).toHaveFocus()
    expect(headings()).toEqual(['Food'])
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC114: an open rename survives a search that hides the group', async () => {
    const user = userEvent.setup()
    seed(
      [task('1', 'Buy milk', 2, { groupId: 'g1' }), task('2', 'Email boss', 1, { groupId: 'g2' })],
      [GROCERIES, WORK],
    )
    render(<App />)
    await rename(user, 'Groceries', 'Food')
    await user.type(searchBox(), 'boss')
    expect(queryNameField()).toBeNull()
    expect(headings()).toEqual(['Work'])
    await user.clear(searchBox())
    expect(nameField()).toHaveValue('Food')
    expect(searchBox()).toHaveFocus()
    expect(storedNames()).toEqual(['Groceries', 'Work'])
  })

  it('AC115: an empty or blank group name cannot be saved', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES])
    render(<App />)
    await user.click(button('Rename Groceries'))
    expect(button('Save')).toBeEnabled()
    for (const text of ['', '   ']) {
      await user.clear(nameField())
      if (text !== '') await user.type(nameField(), text)
      expect(button('Save')).toBeDisabled()
      await user.type(nameField(), '{Enter}')
      fireEvent.submit(nameField().form!)
      expect(nameField()).toHaveValue(text)
      expect(screen.queryByRole('alert')).toBeNull()
    }
    expect(storedNames()).toEqual(['Groceries'])
  })

  it('AC118: a taken or too long group name is rejected and the text stays', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES, WORK])
    render(<App />)
    for (const [text, message] of [
      ['Work', TAKEN],
      [' work ', TAKEN],
      ['a'.repeat(51), LENGTH],
    ]) {
      await user.click(button('Rename Groceries'))
      fireEvent.change(nameField(), { target: { value: text } })
      expect(screen.queryByRole('alert')).toBeNull()
      await user.keyboard('{Enter}')
      const alert = screen.getByRole('alert')
      expect(alert.textContent).toBe(message)
      expect(nameField()).toHaveValue(text)
      expect(nameField()).toHaveAttribute('aria-invalid', 'true')
      expect(nameField()).toHaveAttribute('aria-describedby', alert.id)
      expect(storedNames()).toEqual(['Groceries', 'Work'])
      await user.click(button('Cancel'))
    }
  })

  it('AC118: the message switches when a taken name becomes too long', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES, { id: 'g2', name: 'a'.repeat(50) }])
    render(<App />)
    await user.click(button('Rename Groceries'))
    fireEvent.change(nameField(), { target: { value: 'a'.repeat(50) } })
    await user.keyboard('{Enter}')
    expect(screen.getByRole('alert').textContent).toBe(TAKEN)
    await user.type(nameField(), 'a')
    expect(screen.getByRole('alert').textContent).toBe(LENGTH)
    await user.type(nameField(), '{Backspace}')
    expect(screen.getByRole('alert').textContent).toBe(TAKEN)
    await user.type(nameField(), '{Backspace}')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(nameField()).toHaveValue('a'.repeat(49))
  })

  it('AC119: a group may change only its case, and Café is allowed next to Cafe', async () => {
    const user = userEvent.setup()
    seed([], [{ id: 'g1', name: 'groceries' }, { id: 'g2', name: 'Cafe' }, { id: 'g3', name: 'Work' }])
    render(<App />)
    await rename(user, 'groceries', 'Groceries{Enter}')
    await rename(user, 'Work', 'Café{Enter}')
    expect(headings()).toEqual(['Groceries', 'Cafe', 'Café'])
    expect(storedNames()).toEqual(['Groceries', 'Cafe', 'Café'])
  })

  it('AC123: a renamed group keeps its place, tasks and the picker choice', async () => {
    const user = userEvent.setup()
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [GROCERIES, WORK])
    render(<App />)
    const picker = screen.getByRole('combobox', { name: 'Group' })
    await user.selectOptions(picker, 'Groceries')
    await rename(user, 'Groceries', 'Food{Enter}')
    expect(headings()).toEqual(['Food', 'Work'])
    expect(picker).toHaveDisplayValue('Food')
    expect(within(picker).getAllByRole('option').map((o) => o.textContent)).toEqual(['No group', 'Food', 'Work'])
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Rice{Enter}')
    const items = within(screen.getByRole('list', { name: 'Food' })).getAllByRole('listitem')
    expect(items.map((li) => li.querySelector('.task-title')!.textContent)).toEqual(['Rice', 'Buy milk'])
  })

  it('AC134: only the group name changes in storage', async () => {
    const user = userEvent.setup()
    // The extra key stands for anything else stored with a group.
    const groups = [{ ...GROCERIES, extra: 7 }, WORK]
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], groups)
    const tasksBefore = localStorage.getItem(TASKS_KEY)
    const first = render(<App />)
    await rename(user, 'Groceries', 'Food{Enter}')
    expect(JSON.parse(localStorage.getItem(GROUPS_KEY)!)).toEqual([{ ...groups[0], name: 'Food' }, WORK])
    expect(localStorage.getItem(TASKS_KEY)).toBe(tasksBefore)
    expect(Object.keys(localStorage).sort()).toEqual([GROUPS_KEY, TASKS_KEY])
    first.unmount()
    render(<App />)
    expect(headings()).toEqual(['Food', 'Work'])
    expect(within(screen.getByRole('list', { name: 'Food' })).getByText('Buy milk')).toBeInTheDocument()
  })

  it('AC135: an unchanged rename closes the field and writes nothing', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES])
    const raw = localStorage.getItem(GROUPS_KEY)
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)
    await rename(user, 'Groceries', ' Groceries ')
    expect(nameField()).toHaveValue(' Groceries ')
    await user.click(button('Save'))
    expect(queryNameField()).toBeNull()
    expect(headings()).toEqual(['Groceries'])
    expect(localStorage.getItem(GROUPS_KEY)).toBe(raw)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('AC136: pasted line breaks in the group name field become spaces', async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES])
    render(<App />)
    await user.click(button('Rename Groceries'))
    await user.paste('Oat\nmilk')
    expect(nameField()).toHaveValue('Oat milk')
    await user.keyboard('{Enter}')
    expect(headings()).toEqual(['Oat milk'])
  })

  it('AC137: both Delete buttons show while a group is renamed', async () => {
    const user = userEvent.setup()
    seed(
      [task('1', 'Buy milk', 2, { groupId: 'g1' }), task('2', 'Buy bread', 1, { groupId: 'g1' })],
      [GROCERIES],
    )
    render(<App />)
    await user.click(button('Rename Groceries'))
    expect(nameField()).toBeInTheDocument()
    expect(buttonNames().filter((name) => name?.startsWith('Delete'))).toEqual([
      'Delete Buy milk',
      'Delete Buy bread',
    ])
  })

  it("AC138: focus returns to the group's pencil", async () => {
    const user = userEvent.setup()
    seed([], [GROCERIES, WORK])
    render(<App />)
    await rename(user, 'Groceries', 'Food{Escape}')
    expect(button('Rename Groceries')).toHaveFocus()
    await rename(user, 'Groceries', 'Food')
    await user.click(button('Cancel'))
    expect(button('Rename Groceries')).toHaveFocus()
    await rename(user, 'Groceries', 'Food{Enter}')
    expect(button('Rename Food')).toHaveFocus()
    await rename(user, 'Food', 'Shopping')
    await user.click(button('Save'))
    expect(button('Rename Shopping')).toHaveFocus()
  })

  it('AC166: the only buttons are Create group, Rename, Edit and Delete', () => {
    seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [GROCERIES])
    render(<App />)
    expect(buttonNames()).toEqual([
      'Create group',
      'Rename Groceries',
      'Delete Groceries',
      'Edit Buy milk',
      'Delete Buy milk',
    ])
  })
})
