import { describe, it, expect } from 'vitest';
import { listContent, type Group } from './grouping';
import type { Task } from './tasks';

let n = 0;
const task = (title: string, extra: Partial<Task> = {}): Task => ({
  id: String(++n),
  title,
  done: false,
  createdAt: n * 1000,
  completedAt: null,
  ...extra,
});
const groceries: Group = { id: 'g1', name: 'Groceries' };
const work: Group = { id: 'g2', name: 'Work' };

function list(c: ReturnType<typeof listContent>) {
  if (c.kind !== 'list') throw new Error(`expected list, got ${c.kind}`);
  return c;
}

describe('listContent', () => {
  it('AC70: ungrouped tasks come first, then groups oldest first', () => {
    const tasks = [task('Buy milk', { groupId: 'g1' }), task('Call mom')];
    const c = list(listContent(tasks, [groceries, work], ''));
    expect(c.ungrouped.map((t) => t.title)).toEqual(['Call mom']);
    expect(c.sections.map((s) => [s.group.name, s.tasks.map((t) => t.title)])).toEqual([
      ['Groceries', ['Buy milk']],
      ['Work', []],
    ]);
  });

  it('AC71: a task whose group is gone is ungrouped', () => {
    const c = list(listContent([task('Buy milk', { groupId: 'gone' })], [groceries], ''));
    expect(c.ungrouped.map((t) => t.title)).toEqual(['Buy milk']);
  });

  it('AC72: tasks in a group are open newest first, then done', () => {
    const a = task('milk', { groupId: 'g1' });
    const b = task('bread', { groupId: 'g1' });
    const e = task('eggs', { groupId: 'g1' });
    const done = { ...e, done: true, completedAt: 99999 };
    const c = list(listContent([a, b, done], [groceries], ''));
    expect(c.sections[0].tasks.map((t) => t.title)).toEqual(['bread', 'milk', 'eggs']);
  });

  it('AC74: a group with no tasks has an empty section', () => {
    const c = list(listContent([task('x')], [work], ''));
    expect(c.sections).toEqual([{ group: work, tasks: [] }]);
  });

  it('AC75: no tasks and no groups is empty, whatever the query', () => {
    expect(listContent([], [], '')).toEqual({ kind: 'empty' });
    expect(listContent([], [], 'milk')).toEqual({ kind: 'empty' });
  });

  it('AC75: one group and no tasks is a list', () => {
    expect(listContent([], [work], '').kind).toBe('list');
  });

  it('AC76: a search covers all groups and hides groups with no match', () => {
    const tasks = [
      task('Buy milk', { groupId: 'g1' }),
      task('Email boss', { groupId: 'g2' }),
      task('Milk the cow'),
    ];
    const c = list(listContent(tasks, [groceries, work], 'milk'));
    expect(c.ungrouped.map((t) => t.title)).toEqual(['Milk the cow']);
    expect(c.sections.map((s) => [s.group.name, s.tasks.map((t) => t.title)])).toEqual([
      ['Groceries', ['Buy milk']],
    ]);
  });

  it('AC77: nothing matching is no-match, also with groups and no tasks', () => {
    const tasks = [task('Buy milk', { groupId: 'g1' }), task('Email boss', { groupId: 'g2' })];
    expect(listContent(tasks, [groceries, work], 'xyz')).toEqual({ kind: 'no-match' });
    expect(listContent([], [work], 'milk')).toEqual({ kind: 'no-match' });
  });

  it('AC78: group names are not searched', () => {
    expect(listContent([task('Buy milk', { groupId: 'g1' })], [groceries], 'groceries')).toEqual({
      kind: 'no-match',
    });
  });

  it('AC78: three spaces show every group, including empty ones', () => {
    const c = list(listContent([task('Buy milk', { groupId: 'g1' })], [groceries, work], '   '));
    expect(c.sections.map((s) => s.group.name)).toEqual(['Groceries', 'Work']);
  });
});
