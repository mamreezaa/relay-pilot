import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { pencilId } from './itemEdit'
import { useItemEdit } from './useItemEdit'

afterEach(() => {
  document.body.replaceChildren()
})

test('AC177: drop ends the edit and leaves the focus where it is', () => {
  const pencil = document.createElement('button')
  pencil.id = pencilId('task', 't1')
  document.body.append(pencil)
  const { result } = renderHook(() => useItemEdit([], [], () => {}))
  act(() => result.current.start('task', 't1', 'Buy milk'))
  expect(result.current.edit).not.toBeNull()

  act(() => result.current.drop())
  expect(result.current.edit).toBeNull()
  expect(document.body).toHaveFocus()
})
