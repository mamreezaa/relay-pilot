import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

const EMPTY = 'Nothing to do. Add your first task.'
const MSG = 'Keep it under 200 characters.'

function titles(): string[] {
  return within(screen.getByRole('list', { name: 'Tasks' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.task-title')?.textContent ?? '')
}

function input() {
  return screen.getByRole('textbox', { name: 'New task' }) as HTMLInputElement
}

function setValue(text: string) {
  fireEvent.change(input(), { target: { value: text } })
}

describe('App title rules', () => {
  it('AC5: Enter on spaces adds nothing and shows no message', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(input(), '   {Enter}')
    expect(screen.getByText(EMPTY)).toBeTruthy()
    expect(screen.queryByText(MSG)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('AC5: a padded title is saved trimmed', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(input(), '  Buy milk  {Enter}')
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC6: pasted line breaks become spaces', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(input())
    await user.paste('Buy\nmilk')
    expect(input().value).toBe('Buy milk')
    await user.keyboard('{Enter}')
    expect(titles()).toEqual(['Buy milk'])
  })

  it('AC6: pasting a line break mid-text inserts at the caret', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(input(), 'Buy ')
    await user.paste('fresh\nmilk')
    expect(input().value).toBe('Buy fresh milk')
    expect(input().selectionStart).toBe(14)
    await user.keyboard('!')
    expect(input().value).toBe('Buy fresh milk!')
  })

  it("AC7: 200 a's are added with no message", async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('a'.repeat(200))
    await user.type(input(), '{Enter}')
    expect(titles()).toEqual(['a'.repeat(200)])
    expect(screen.queryByText(MSG)).toBeNull()
  })

  it("AC8: 201 a's add nothing and show the message", async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('a'.repeat(201))
    await user.type(input(), '{Enter}')
    expect(screen.getByText(EMPTY)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe(MSG)
    expect(input().getAttribute('aria-invalid')).toBe('true')
  })

  it('AC8: the message does not show while typing', () => {
    render(<App />)
    setValue('a'.repeat(201))
    expect(screen.queryByText(MSG)).toBeNull()
  })

  it('AC9: 200 thumbs-up are accepted and 201 rejected', async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('👍'.repeat(200))
    await user.type(input(), '{Enter}')
    expect(titles()).toHaveLength(1)
    expect(screen.queryByText(MSG)).toBeNull()
    setValue('👍'.repeat(201))
    await user.type(input(), '{Enter}')
    expect(screen.getByText(MSG)).toBeTruthy()
    expect(titles()).toHaveLength(1)
  })

  it('AC10: after a rejection the text stays and Backspace to 200 hides the message', async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('a'.repeat(201))
    await user.type(input(), '{Enter}')
    expect(input().value).toBe('a'.repeat(201))
    expect(screen.getByText(MSG)).toBeTruthy()
    await user.keyboard('{Backspace}')
    expect(input().value).toHaveLength(200)
    expect(screen.queryByText(MSG)).toBeNull()
    expect(input().hasAttribute('aria-invalid')).toBe(false)
    await user.keyboard('{Enter}')
    expect(titles()).toEqual(['a'.repeat(200)])
  })

  it('AC10: the message stays while still too long, hides at 200 and comes back on the next too-long Enter', async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('a'.repeat(202))
    await user.type(input(), '{Enter}')
    expect(screen.getByText(MSG)).toBeTruthy()
    await user.keyboard('{Backspace}')
    expect(input().value).toHaveLength(201)
    expect(screen.getByText(MSG)).toBeTruthy()
    await user.keyboard('{Backspace}')
    expect(input().value).toHaveLength(200)
    expect(screen.queryByText(MSG)).toBeNull()
    await user.keyboard('a')
    expect(input().value).toHaveLength(201)
    expect(screen.queryByText(MSG)).toBeNull()
    await user.keyboard('{Enter}')
    expect(screen.getByText(MSG)).toBeTruthy()
  })

  it('AC10: clearing the input after a rejection hides the message and Enter shows nothing', async () => {
    const user = userEvent.setup()
    render(<App />)
    setValue('a'.repeat(201))
    await user.type(input(), '{Enter}')
    expect(screen.getByText(MSG)).toBeTruthy()
    await user.clear(input())
    expect(screen.queryByText(MSG)).toBeNull()
    await user.keyboard('{Enter}')
    expect(screen.queryByText(MSG)).toBeNull()
    expect(screen.getByText(EMPTY)).toBeTruthy()
  })

  it('AC11: the input has no maxlength and holds 250 typed characters', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(input().hasAttribute('maxlength')).toBe(false)
    await user.type(input(), 'a'.repeat(250))
    expect(input().value).toHaveLength(250)
  })
})
