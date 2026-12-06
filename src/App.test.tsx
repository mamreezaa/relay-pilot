import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('AC1: first load shows the input and the empty state', () => {
    render(<App />)
    expect(screen.getByRole('textbox', { name: 'New task' })).toBeInTheDocument()
    expect(screen.getByText('Nothing to do. Add your first task.')).toBeInTheDocument()
  })
})
