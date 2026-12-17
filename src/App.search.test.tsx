import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

const EMPTY = 'Nothing to do. Add your first task.'
const NO_MATCH = 'No tasks match your search.'

type User = ReturnType<typeof userEvent.setup>

function titles(): string[] {
  return within(screen.getByRole('list', { name: 'Tasks' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.task-title')?.textContent ?? '')
}

function addInput() {
  return screen.getByRole('textbox', { name: 'New task' })
}

function search() {
  return screen.getByRole('searchbox', { name: 'Search tasks' })
}

async function addTasks(user: User, ...names: string[]) {
  for (const name of names) {
    await user.type(addInput(), `${name}{Enter}`)
  }
}

function box(name: string) {
  return screen.getByRole('checkbox', { name })
}

beforeEach(() => {
  localStorage.clear()
})

describe('App search', () => {
  it('AC39: search field has placeholder and label, sits after the add input, outside the form, before the list', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await addTasks(user, 'Buy milk')
    const fields = container.querySelectorAll('input[type=search]')
    expect(fields).toHaveLength(1)
    const field = fields[0]
    expect(field).toHaveAttribute('placeholder', 'Search tasks')
    expect(field).toHaveAttribute('aria-label', 'Search tasks')
    expect(field.closest('form')).toBeNull()
    const list = container.querySelector('ul[aria-label="Tasks"]') as Element
    expect(addInput().compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('AC40: Enter in the search field adds nothing; after Add focus returns to the add input', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk{Enter}')
    expect(JSON.parse(localStorage['todo-list.v1'])).toHaveLength(2)
    expect(titles()).toEqual(['Buy milk'])
    await user.type(addInput(), 'Call dad{Enter}')
    expect(addInput()).toHaveFocus()
  })

  it('AC42: milk and MILK show only Buy milk', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    expect(titles()).toEqual(['Buy milk'])
    await user.clear(search())
    await user.type(search(), 'MILK')
    expect(titles()).toEqual(['Buy milk'])
  })

  it("AC43: '  milk  ' shows only Buy milk; 'buy  milk' shows the no-match text", async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), '  milk  ')
    expect(titles()).toEqual(['Buy milk'])
    await user.clear(search())
    await user.type(search(), 'buy  milk')
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument()
  })

  it('AC45: a done match stays struck through', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.click(box('Buy milk'))
    await user.type(search(), 'milk')
    const items = within(screen.getByRole('list', { name: 'Tasks' })).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveClass('done')
  })

  it('AC46: filtered tasks keep sortTasks order and tick, untick, delete work', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Buy bread', 'Call mom')
    await user.type(search(), 'buy')
    expect(titles()).toEqual(['Buy bread', 'Buy milk'])
    await user.click(box('Buy bread'))
    expect(titles()).toEqual(['Buy milk', 'Buy bread'])
    expect(box('Buy bread').closest('li')).toHaveClass('done')
    await user.click(box('Buy bread'))
    expect(titles()).toEqual(['Buy bread', 'Buy milk'])
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(titles()).toEqual(['Buy bread'])
    expect(search()).toHaveValue('buy')
  })

  it('AC48: no match shows the no-match text instead of the list', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk')
    await user.type(search(), 'xyz')
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Tasks' })).toBeNull()
  })

  it('AC48: deleting the last match shows the no-match text', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Tasks' })).toBeNull()
  })

  it('AC49: clearing the field shows the full list', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    expect(titles()).toEqual(['Buy milk'])
    await user.clear(search())
    expect(titles()).toEqual(['Call mom', 'Buy milk'])
  })

  it('AC50: a whitespace-only query shows the full list', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), '   ')
    expect(titles()).toEqual(['Call mom', 'Buy milk'])
    expect(screen.queryByText(NO_MATCH)).toBeNull()
  })

  it('AC51: with zero tasks the empty state wins', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(search(), 'milk')
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    expect(screen.queryByText(NO_MATCH)).toBeNull()
  })

  it('AC52: the query is not saved', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    expect(Object.keys(localStorage)).toEqual(['todo-list.v1'])
    expect(localStorage['todo-list.v1'].split('milk')).toHaveLength(2)
    unmount()
    render(<App />)
    expect(search()).toHaveValue('')
    expect(titles()).toEqual(['Call mom', 'Buy milk'])
  })

  it('AC54: Add during a search keeps the query and hides a non-matching new task', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    await addTasks(user, 'Call dad')
    expect(search()).toHaveValue('milk')
    expect(titles()).toEqual(['Buy milk'])
    await user.clear(search())
    expect(titles()).toHaveLength(3)
  })

  it('AC55: Add with no match after it shows the no-match text', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(search(), 'milk')
    await addTasks(user, 'Call dad')
    expect(screen.getByText(NO_MATCH)).toBeInTheDocument()
    expect(search()).toHaveValue('milk')
  })

  it('AC59: no highlight, filter, sort or recent-search controls', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.type(search(), 'milk')
    expect(container.querySelector('ul mark, mark')).toBeNull()
    expect(
      container.querySelector('datalist, [role=listbox], [role=radio], [role=tab]'),
    ).toBeNull()
    expect(Array.from(container.querySelectorAll('select')).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Group',
    ])
    for (const b of screen.getAllByRole('button')) {
      expect(b.getAttribute('aria-label') ?? b.textContent).toMatch(/^(Edit |Delete |Create group$)/)
    }
    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
  })
})
