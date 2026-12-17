import { describe, it, expect } from 'vitest';
import type { Group } from './grouping';
import { checkEdit, type EditKind } from './itemEdit';
import type { Task } from './tasks';

const tasks: Task[] = [
  { id: 't1', title: 'Buy milk', done: false, createdAt: 1000, completedAt: null },
];
const groups: Group[] = [
  { id: 'g1', name: 'Groceries' },
  { id: 'g2', name: 'Work' },
];
const check = (kind: EditKind, id: string, text: string, inGroups: readonly Group[] = groups) =>
  checkEdit({ kind, id, text }, tasks, inGroups);

describe('checkEdit', () => {
  it('AC111: checkEdit trims the text', () => {
    expect(check('task', 't1', '  Oat milk  ')).toEqual({ kind: 'ok', text: 'Oat milk' });
    expect(check('group', 'g1', '  Food  ')).toEqual({ kind: 'ok', text: 'Food' });
  });

  it('AC115: empty and whitespace-only text is empty', () => {
    for (const text of ['', '   ']) {
      expect(check('task', 't1', text)).toEqual({ kind: 'empty' });
      expect(check('group', 'g1', text)).toEqual({ kind: 'empty' });
    }
  });

  it('AC116: 201 characters are invalid and 200 thumbs-up are ok', () => {
    expect(check('task', 't1', 'a'.repeat(201))).toEqual({
      kind: 'invalid',
      message: 'Keep it under 200 characters.',
    });
    expect(check('task', 't1', '👍'.repeat(200))).toEqual({ kind: 'ok', text: '👍'.repeat(200) });
  });

  it('AC118: a taken name is invalid, ignoring case and spaces', () => {
    for (const text of ['Work', ' work ']) {
      expect(check('group', 'g1', text)).toEqual({
        kind: 'invalid',
        message: 'A group with this name already exists',
      });
    }
    expect(check('group', 'g1', 'a'.repeat(51))).toEqual({
      kind: 'invalid',
      message: 'Group name must be 1-50 characters',
    });
    expect(check('group', 'g1', 'a'.repeat(50))).toEqual({ kind: 'ok', text: 'a'.repeat(50) });
  });

  it('AC119: a group may change only its case, and accents count', () => {
    const lower = [{ id: 'g1', name: 'groceries' }];
    expect(check('group', 'g1', 'Groceries', lower)).toEqual({ kind: 'ok', text: 'Groceries' });
    const cafe = [
      { id: 'g1', name: 'Cafe' },
      { id: 'g2', name: 'Work' },
    ];
    expect(check('group', 'g2', 'Café', cafe)).toEqual({ kind: 'ok', text: 'Café' });
  });

  it('AC135: unchanged text is unchanged', () => {
    expect(check('task', 't1', ' Buy milk ')).toEqual({ kind: 'unchanged' });
    expect(check('group', 'g1', ' Groceries ')).toEqual({ kind: 'unchanged' });
    const twins = [
      { id: 'g1', name: 'Work' },
      { id: 'g2', name: 'Work' },
    ];
    expect(check('group', 'g1', 'Work', twins)).toEqual({ kind: 'unchanged' });
    expect(check('group', 'g2', 'Work', twins)).toEqual({ kind: 'unchanged' });
  });
});
