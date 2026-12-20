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

  it('AC62: pasting the same text over a selection keeps the caret in place', async () => {
    const user = userEvent.setup()
    render(<App />)
    const field = groupField() as HTMLInputElement
    await user.click(field)
    await user.keyboard('foo a b bar')
    field.setSelectionRange(4, 7)
    await user.paste('a\nb')
    await user.keyboard('xy')
    expect(field).toHaveValue('foo a bxy bar')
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

  describe('picker and search', () => {
    function picker() {
      return screen.getByRole('combobox', { name: 'Group' })
    }

    function searchBox() {
      return screen.getByRole('searchbox', { name: 'Search tasks' })
    }

    async function addTask(user: User, title: string) {
      await user.type(taskField(), `${title}{Enter}`)
    }

    function optionTexts(): string[] {
      return within(picker()).getAllByRole('option').map((o) => o.textContent ?? '')
    }

    const WORK_AND_GROCERIES = [
      { id: 'g1', name: 'Groceries' },
      { id: 'g2', name: 'Work' },
    ]

    function seedSearch() {
      seed(
        [task('1', 'Buy milk', 1, { groupId: 'g1' }), task('2', 'Email boss', 2, { groupId: 'g2' })],
        WORK_AND_GROCERIES,
      )
    }

    it('AC68: the picker lists No group then groups oldest first and creating a group does not change it', async () => {
      const user = userEvent.setup()
      render(<App />)
      expect(optionTexts()).toEqual(['No group'])
      expect(picker()).toHaveValue('')
      await createGroup(user, 'Groceries')
      await createGroup(user, 'Work')
      expect(optionTexts()).toEqual(['No group', 'Groceries', 'Work'])
      expect(picker()).toHaveValue('')
      const [groceries] = JSON.parse(localStorage.getItem(GROUPS_KEY)!)
      await user.selectOptions(picker(), 'Groceries')
      expect(picker()).toHaveValue(groceries.id)
      await createGroup(user, 'Home')
      expect(optionTexts()).toEqual(['No group', 'Groceries', 'Work', 'Home'])
      expect(picker()).toHaveValue(groceries.id)
    })

    it('AC68: reopening the app puts the picker back on No group', async () => {
      const user = userEvent.setup()
      seed([], WORK_AND_GROCERIES)
      const tasksBefore = localStorage.getItem(TASKS_KEY)
      const first = render(<App />)
      await user.selectOptions(picker(), 'Work')
      expect(picker()).toHaveValue('g2')
      first.unmount()
      render(<App />)
      expect(picker()).toHaveValue('')
      expect(Object.keys(localStorage).sort()).toEqual([GROUPS_KEY, TASKS_KEY])
      expect(localStorage.getItem(GROUPS_KEY)).toBe(JSON.stringify(WORK_AND_GROCERIES))
      expect(localStorage.getItem(TASKS_KEY)).toBe(tasksBefore)
    })

    it('AC69: new tasks go into the picked group and the picker keeps its choice', async () => {
      const user = userEvent.setup()
      seed([], WORK_AND_GROCERIES)
      render(<App />)
      await user.selectOptions(picker(), 'Groceries')
      await addTask(user, 'Buy milk')
      expect(within(screen.getByRole('list', { name: 'Groceries' })).getByText('Buy milk')).toBeInTheDocument()
      expect(picker()).toHaveValue('g1')
      expect(taskField()).toHaveFocus()
      await addTask(user, 'Buy eggs')
      expect(order()).toEqual(['Groceries', 'Buy eggs', 'Buy milk', 'Work'])
      const saved = JSON.parse(localStorage.getItem(TASKS_KEY)!)
      expect(saved.map((t: { groupId?: string }) => t.groupId)).toEqual(['g1', 'g1'])
      await user.selectOptions(picker(), 'No group')
      await addTask(user, 'Call mom')
      const ungrouped = JSON.parse(localStorage.getItem(TASKS_KEY)!).find(
        (t: { title: string }) => t.title === 'Call mom',
      )
      expect('groupId' in ungrouped).toBe(false)
      expect(order()[0]).toBe('Call mom')
    })

    it('AC72: tasks in a group keep order and controls and stay in their group', async () => {
      const user = userEvent.setup()
      seed([], [{ id: 'g1', name: 'Groceries' }])
      render(<App />)
      await user.selectOptions(picker(), 'Groceries')
      for (const t of ['Buy milk', 'Buy bread', 'Buy eggs']) await addTask(user, t)
      const titlesIn = () =>
        within(screen.getByRole('list', { name: 'Groceries' }))
          .getAllByRole('listitem')
          .map((li) => li.querySelector('.task-title')!.textContent)
      expect(titlesIn()).toEqual(['Buy eggs', 'Buy bread', 'Buy milk'])
      await user.click(screen.getByRole('checkbox', { name: 'Buy eggs' }))
      expect(titlesIn()).toEqual(['Buy bread', 'Buy milk', 'Buy eggs'])
      expect(screen.getByText('Buy eggs').closest('li')).toHaveClass('done')
      await user.click(screen.getByRole('checkbox', { name: 'Buy eggs' }))
      expect(titlesIn()).toEqual(['Buy eggs', 'Buy bread', 'Buy milk'])
      await user.click(screen.getByRole('button', { name: 'Delete Buy bread' }))
      expect(titlesIn()).toEqual(['Buy eggs', 'Buy milk'])
      expect(headings()).toEqual(['Groceries'])
    })

    it('AC74: adding to an empty group hides the text and deleting the task shows it again', async () => {
      const user = userEvent.setup()
      render(<App />)
      await createGroup(user, 'Work')
      expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
      await user.selectOptions(picker(), 'Work')
      await addTask(user, 'Email boss')
      expect(screen.queryByText(EMPTY_GROUP)).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Delete Email boss' }))
      expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
      expect(headings()).toEqual(['Work'])
    })

    it('AC76: a search shows only the group with a match', async () => {
      const user = userEvent.setup()
      seedSearch()
      render(<App />)
      await user.type(searchBox(), 'milk')
      expect(order()).toEqual(['Groceries', 'Buy milk'])
    })

    it('AC77: nothing matching shows only the no-match text', async () => {
      const user = userEvent.setup()
      seedSearch()
      const first = render(<App />)
      await user.type(searchBox(), 'xyz')
      expect(screen.getByText('No tasks match your search.')).toBeInTheDocument()
      expect(screen.queryAllByRole('heading')).toHaveLength(1)
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
      first.unmount()
      localStorage.clear()
      seed([], [{ id: 'g2', name: 'Work' }])
      render(<App />)
      await user.type(searchBox(), 'milk')
      expect(screen.getByText('No tasks match your search.')).toBeInTheDocument()
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
      expect(screen.queryByText(EMPTY_GROUP)).toBeNull()
    })

    it('AC78: group names are not searched and three spaces show every group', async () => {
      const user = userEvent.setup()
      seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [
        { id: 'g1', name: 'Groceries' },
        { id: 'g2', name: 'Work' },
      ])
      render(<App />)
      await user.type(searchBox(), 'groceries')
      expect(screen.getByText('No tasks match your search.')).toBeInTheDocument()
      expect(headings()).toEqual([])
      await user.clear(searchBox())
      await user.type(searchBox(), '   ')
      expect(headings()).toEqual(['Groceries', 'Work'])
      expect(screen.getByText(EMPTY_GROUP)).toBeInTheDocument()
    })

    it('AC79: adding a task and creating a group keep the query and stay hidden until it is cleared', async () => {
      const user = userEvent.setup()
      seedSearch()
      render(<App />)
      await user.type(searchBox(), 'milk')
      await user.selectOptions(picker(), 'Groceries')
      await addTask(user, 'Call dad')
      await createGroup(user, 'Home')
      expect(searchBox()).toHaveValue('milk')
      expect(order()).toEqual(['Groceries', 'Buy milk'])
      await user.clear(searchBox())
      expect(order()).toEqual(['Groceries', 'Call dad', 'Buy milk', 'Work', 'Email boss', 'Home'])
    })

    it('AC108: no control renames, deletes, collapses, reorders or moves', () => {
      seed([task('1', 'Buy milk', 1, { groupId: 'g1' })], [{ id: 'g1', name: 'Groceries' }])
      const { container } = render(<App />)
      expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
        'Create group',
        'Rename Groceries',
        'Delete Groceries',
        'Edit Buy milk',
        'Delete Buy milk',
      ])
      expect(Array.from(container.querySelectorAll('select')).map((s) => s.getAttribute('aria-label'))).toEqual([
        'Group',
      ])
      expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Groceries')
      expect(container.querySelector('details, [draggable=true], [contenteditable]')).toBeNull()
    })
  })
})
