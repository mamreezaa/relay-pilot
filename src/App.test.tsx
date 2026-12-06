import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

const EMPTY = 'Nothing to do. Add your first task.'

function titles(): string[] {
  return within(screen.getByRole('list', { name: 'Tasks' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent)
}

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
})
