import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const EMPTY = 'Nothing to do. Add your first task.'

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

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
  it('AC1: first load shows the input and the empty state', () => {
    render(<App />)
    expect(screen.getByRole('textbox', { name: 'New task' })).toBeInTheDocument()
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
  })

  it('AC4: Enter adds the task at the top as open', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Call mom{Enter}')
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Buy milk{Enter}')
    expect(titles()).toEqual(['Buy milk', 'Call mom'])
  })

  it('AC12: after adding, the input is empty and focused', async () => {
    const user = userEvent.setup()
    render(<App />)
    const input = screen.getByRole('textbox', { name: 'New task' })
    await user.type(input, 'Buy milk{Enter}')
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    await user.keyboard('Eggs{Enter}')
    expect(titles()).toEqual(['Eggs', 'Buy milk'])
  })

  it('AC13: adding the same title twice gives two tasks', async () => {
    const user = userEvent.setup()
    render(<App />)
    const input = screen.getByRole('textbox', { name: 'New task' })
    await user.type(input, 'Buy milk{Enter}')
    await user.type(input, 'Buy milk{Enter}')
    expect(titles()).toEqual(['Buy milk', 'Buy milk'])
  })

  it('AC14: A, B, C are listed C, B, A', async () => {
    const user = userEvent.setup()
    render(<App />)
    const input = screen.getByRole('textbox', { name: 'New task' })
    await user.type(input, 'A{Enter}')
    await user.type(input, 'B{Enter}')
    await user.type(input, 'C{Enter}')
    expect(titles()).toEqual(['C', 'B', 'A'])
  })

  it('AC1: the empty state hides once a task exists', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Buy milk{Enter}')
    expect(screen.queryByText(EMPTY)).toBeNull()
  })

  it('Enter on an empty input adds nothing', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('textbox', { name: 'New task' }))
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
  })

  it('AC15: ticking A then C gives B, A, C with A and C struck through', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'A', 'B', 'C')
    await user.click(box('A'))
    await user.click(box('C'))
    expect(titles()).toEqual(['B', 'A', 'C'])
    expect(box('A').closest('li')).toHaveClass('done')
    expect(box('C').closest('li')).toHaveClass('done')
    expect(box('B').closest('li')).not.toHaveClass('done')
    expect(box('A')).toBeChecked()
    expect(box('C')).toBeChecked()
    expect(box('B')).not.toBeChecked()
  })

  it('AC16: ticking Buy milk shows it done below Call mom', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.click(box('Buy milk'))
    expect(titles()).toEqual(['Call mom', 'Buy milk'])
    expect(box('Buy milk')).toBeChecked()
    expect(box('Buy milk').closest('li')).toHaveClass('done')
  })

  it('AC17: unticking C puts it back first among open tasks', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'A', 'B', 'C')
    await user.click(box('A'))
    await user.click(box('C'))
    expect(titles()).toEqual(['B', 'A', 'C'])
    await user.click(box('C'))
    expect(titles()).toEqual(['C', 'B', 'A'])
    expect(box('C')).not.toBeChecked()
    expect(box('C').closest('li')).not.toHaveClass('done')
    expect(box('A')).toBeChecked()
  })

  it('AC18: one click deletes an open task and a done task with no confirm', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm')
    render(<App />)
    await addTasks(user, 'Buy milk', 'Call mom')
    await user.click(box('Call mom'))
    await user.click(screen.getByRole('button', { name: 'Delete Call mom' }))
    expect(titles()).toEqual(['Buy milk'])
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(screen.queryByRole('list')).toBeNull()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('AC18: deleting one of two same-title tasks leaves the other', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk', 'Buy milk')
    await user.click(screen.getAllByRole('button', { name: 'Delete Buy milk' })[0])
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC23: empty state shows on first load, hides with a task and returns after the last delete', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    await addTasks(user, 'Buy milk')
    expect(screen.queryByText(EMPTY)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('AC24: each task has one checkbox and one delete button named by its title', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'Buy milk')
    expect(screen.getAllByRole('checkbox', { name: /Buy milk/ })).toHaveLength(1)
    const buttons = screen.getAllByRole('button', { name: /Buy milk/ })
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveAccessibleName('Edit Buy milk')
    expect(buttons[1]).toHaveAccessibleName('Delete Buy milk')
    expect(box('Buy milk')).toHaveAttribute('type', 'checkbox')
    expect(box('Buy milk').tagName).toBe('INPUT')
  })

  it('AC25: tick, untick and delete each take one click and open no dialog', async () => {
    const user = userEvent.setup()
    const spies = [
      vi.spyOn(window, 'confirm'),
      vi.spyOn(window, 'alert'),
      vi.spyOn(window, 'prompt'),
    ]
    render(<App />)
    await addTasks(user, 'Buy milk')
    await user.click(box('Buy milk'))
    expect(box('Buy milk')).toBeChecked()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(box('Buy milk'))
    expect(box('Buy milk')).not.toBeChecked()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Delete Buy milk' }))
    expect(screen.queryByText('Buy milk')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })

  it('AC26: clicking or double-clicking a title does not tick any task', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addTasks(user, 'A', 'B', 'C')
    const titleB = screen.getByText('B', { selector: '.task-title' })
    await user.click(titleB)
    for (const cb of screen.getAllByRole('checkbox')) expect(cb).not.toBeChecked()
    await user.dblClick(titleB)
    for (const cb of screen.getAllByRole('checkbox')) expect(cb).not.toBeChecked()
    expect(titles()).toEqual(['C', 'B', 'A'])
  })

  it('AC26: no edit, date, priority, tag, account, sync or share controls', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await addTasks(user, 'Buy milk')
    await user.dblClick(screen.getByText('Buy milk'))
    expect(screen.getAllByRole('textbox')).toHaveLength(2)
    expect(container.querySelector('[contenteditable]')).toBeNull()
    expect(container.querySelector('input[type=date], input[type=datetime-local], input[type=time]')).toBeNull()
    expect(Array.from(container.querySelectorAll('select')).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Group',
    ])
    const matching = screen.queryAllByRole('button', {
      name: /edit|date|remind|priorit|tag|log ?in|sign ?in|account|sync|share/i,
    })
    expect(matching).toHaveLength(1)
    expect(matching[0]).toHaveAccessibleName('Edit Buy milk')
    for (const b of screen.getAllByRole('button')) {
      expect(b.getAttribute('aria-label') ?? b.textContent).toMatch(/^(Edit |Delete |Create group$)/)
    }
  })
})
