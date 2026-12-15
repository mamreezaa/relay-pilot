import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

const TASKS_KEY = 'todo-list.v1'
const GROUPS_KEY = 'todo-list.groups.v1'
const LENGTH = 'Group name must be 1-50 characters'
const TAKEN = 'A group with this name already exists'
const EMPTY_GROUP = 'No tasks in this group.'
const EMPTY = 'Nothing to do. Add your first task.'

type User = ReturnType<typeof userEvent.setup>

function task(id: string, title: string, createdAt: number, extra: object = {}) {
  return { id, title, done: false, createdAt, completedAt: null, ...extra }
}

function seed(tasks: unknown[], groups?: unknown) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks))
  if (groups !== undefined) localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

function groupField() {
  return screen.getByRole('textbox', { name: 'New group' })
}

function taskField() {
  return screen.getByRole('textbox', { name: 'New task' })
}

function createButton() {
  return screen.getByRole('button', { name: 'Create group' })
}

async function createGroup(user: User, name: string) {
  await user.clear(groupField())
  await user.type(groupField(), name)
  await user.click(createButton())
}

function headings(): string[] {
  return screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '')
}

function order(): string[] {
  const out: string[] = []
  document.querySelectorAll('h2, .task-title').forEach((el) => out.push(el.textContent ?? ''))
  return out
}

beforeEach(() => {
  localStorage.clear()
})

describe('groups', () => {
  it('AC62: Create group trims the name, adds it below the others and clears the field', async () => {
    const user = userEvent.setup()
    render(<App />)
    await createGroup(user, 'Groceries')
    await createGroup(user, '  Work  ')
    expect(headings()).toEqual(['Groceries', 'Work'])
    expect(groupField()).toHaveValue('')
    expect(JSON.parse(localStorage.getItem(GROUPS_KEY)!).map((g: { name: string }) => g.name)).toEqual([
      'Groceries',
      'Work',
    ])
  })

  it('AC62: a pasted line break in a group name becomes a space', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(groupField())
    await user.paste('Home\nOffice')
    expect(groupField()).toHaveValue('Home Office')
    await user.click(createButton())
    expect(headings()).toEqual(['Home Office'])
  })

  it('AC63: 50 thumbs-up create a group and 51 show the length message', () => {
    render(<App />)
    fireEvent.change(groupField(), { target: { value: '👍'.repeat(51) } })
    fireEvent.click(createButton())
    expect(screen.getByRole('alert')).toHaveTextContent(LENGTH)
    expect(headings()).toEqual([])
    fireEvent.change(groupField(), { target: { value: '👍'.repeat(50) } })
    fireEvent.click(createButton())
    expect(headings()).toEqual(['👍'.repeat(50)])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('AC64: empty and whitespace-only names do nothing', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(createButton())
    await user.type(groupField(), '   ')
    await user.click(createButton())
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(localStorage.getItem(GROUPS_KEY)).toBeNull()
  })

  it('AC65: a long name shows the message under the field, keeps the text, and editing hides it', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(groupField(), 'a'.repeat(51))
    await user.click(createButton())
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(LENGTH)
    expect(alert).toHaveAttribute('id', 'group-error')
    expect(groupField()).toHaveValue('a'.repeat(51))
    expect(groupField()).toHaveAttribute('aria-invalid', 'true')
    expect(groupField()).toHaveAttribute('aria-describedby', 'group-error')
    await user.type(groupField(), '{Backspace}')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(groupField()).not.toHaveAttribute('aria-invalid')
  })

  it('AC65: editing a long name into a duplicate shows the duplicate message', async () => {
    const user = userEvent.setup()
    render(<App />)
    await createGroup(user, 'aa')
    await user.type(groupField(), 'a'.repeat(51))
    await user.click(createButton())
    expect(screen.getByRole('alert')).toHaveTextContent(LENGTH)
    fireEvent.change(groupField(), { target: { value: 'AA' } })
    expect(screen.getByRole('alert')).toHaveTextContent(TAKEN)
  })

  it('AC66: a duplicate name is rejected and the text stays', async () => {
    const user = userEvent.setup()
    render(<App />)
    await createGroup(user, 'Groceries')
    await createGroup(user, ' groceries ')
    expect(screen.getByRole('alert')).toHaveTextContent(TAKEN)
    expect(groupField()).toHaveValue(' groceries ')
    expect(headings()).toEqual(['Groceries'])
  })

  it('AC66: Café is created next to Cafe', async () => {
    const user = userEvent.setup()
    render(<App />)
    await createGroup(user, 'Cafe')
    await createGroup(user, 'Café')
    expect(headings()).toEqual(['Cafe', 'Café'])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('AC70: ungrouped tasks come first with no heading, then groups oldest first', () => {
    seed(
      [task('1', 'Buy milk', 1, { groupId: 'g1' }), task('2', 'Call mom', 2)],
      [
        { id: 'g1', name: 'Groceries' },
        { id: 'g2', name: 'Work' },
      ],
    )
    render(<App />)
    expect(order()).toEqual(['Call mom', 'Groceries', 'Buy milk', 'Work'])
    expect(screen.getByRole('list', { name: 'Tasks' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Groceries' })).toBeInTheDocument()
  })

  it('AC71: a task whose group is gone shows above the groups', () => {
    seed([task('1', 'Buy milk', 1, { groupId: 'gone' })], [{ id: 'g1', name: 'Work' }])
    render(<App />)
    expect(order()).toEqual(['Buy milk', 'Work'])
  })

  it('AC74: a new group shows the empty-group text, and deleting its last task shows it again', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await createGroup(user, 'Work')
    expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
    first.unmount()
    const [group] = JSON.parse(localStorage.getItem(GROUPS_KEY)!)
    seed([task('1', 'Email boss', 1, { groupId: group.id })])
    render(<App />)
    expect(screen.queryByText(EMPTY_GROUP)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Delete Email boss' }))
    expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
    expect(headings()).toEqual(['Work'])
  })

  it('AC75: the empty state shows only with no tasks and no groups', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'milk')
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    await user.clear(screen.getByRole('searchbox', { name: 'Search tasks' }))
    await createGroup(user, 'Work')
    expect(screen.queryByText(EMPTY)).toBeNull()
    expect(headings()).toEqual(['Work'])
    expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
  })

  it('AC91: groups, tasks, order and done states are the same after reopening', () => {
    seed(
      [
        { ...task('1', 'Buy milk', 1, { groupId: 'g1' }), done: true, completedAt: 5 },
        task('2', 'Call mom', 2),
      ],
      [
        { id: 'g1', name: 'Groceries' },
        { id: 'g2', name: 'Work' },
      ],
    )
    const first = render(<App />)
    const before = order()
    first.unmount()
    render(<App />)
    expect(order()).toEqual(before)
    expect(before).toEqual(['Call mom', 'Groceries', 'Buy milk', 'Work'])
    expect(screen.getByRole('checkbox', { name: 'Buy milk' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Call mom' })).not.toBeChecked()
  })

  it('AC92: an old list opens ungrouped with nothing written until a group is created', async () => {
    const user = userEvent.setup()
    const raw = JSON.stringify([task('1', 'Buy milk', 1)])
    localStorage.setItem(TASKS_KEY, raw)
    render(<App />)
    expect(headings()).toEqual([])
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
    expect(localStorage.getItem(TASKS_KEY)).toBe(raw)
    expect(localStorage.getItem(GROUPS_KEY)).toBeNull()
    await createGroup(user, 'Work')
    expect(localStorage.getItem(TASKS_KEY)).toBe(raw)
    expect(localStorage.getItem(GROUPS_KEY)).not.toBeNull()
  })

  it('AC93: unreadable groups leave Buy milk ungrouped, and groupId 42 still shows', () => {
    localStorage.setItem(TASKS_KEY, JSON.stringify([task('1', 'Buy milk', 1, { groupId: 'g1' })]))
    localStorage.setItem(GROUPS_KEY, 'not json{')
    const first = render(<App />)
    expect(within(screen.getByRole('list', { name: 'Tasks' })).getByText('Buy milk')).toBeInTheDocument()
    expect(headings()).toEqual([])
    first.unmount()
    seed([task('1', 'Buy milk', 1, { groupId: 42 })])
    render(<App />)
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
  })

  it('AC101: Enter in New group creates only a group and keeps focus; Enter in the task field adds only a task', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(groupField(), 'Work{Enter}')
    expect(headings()).toEqual(['Work'])
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(groupField()).toHaveValue('')
    expect(groupField()).toHaveFocus()
    await user.type(taskField(), 'Buy milk{Enter}')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(headings()).toEqual(['Work'])
    expect(JSON.parse(localStorage.getItem(GROUPS_KEY)!)).toHaveLength(1)
  })
})
