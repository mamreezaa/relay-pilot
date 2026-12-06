import { describe, it, expect } from 'vitest';
import { tasksReducer, sortTasks, type Task } from './tasks';

const add = (state: readonly Task[], id: string, title: string, now: number) =>
  tasksReducer(state, { type: 'add', id, title, now });

describe('tasks', () => {
  it('AC4: add creates an open task', () => {
    const input: Task[] = [];
    const result = tasksReducer(input, { type: 'add', id: '1', title: 'Buy milk', now: 1000 });
    expect(result).toEqual([
      { id: '1', title: 'Buy milk', done: false, createdAt: 1000, completedAt: null },
    ]);
    expect(input).toEqual([]);
  });

  it('AC4: a new task sorts above existing open tasks', () => {
    let s = add([], '1', 'Call mom', 1000);
    s = add(s, '2', 'Buy milk', 2000);
    expect(sortTasks(s).map((t) => t.title)).toEqual(['Buy milk', 'Call mom']);
  });

  it('AC13: the same title can be added twice', () => {
    let s = add([], 'a', 'Buy milk', 1000);
    s = add(s, 'b', 'Buy milk', 1001);
    expect(s).toHaveLength(2);
    expect(s.map((t) => t.id)).toEqual(['a', 'b']);
    expect(s.every((t) => t.done === false)).toBe(true);
  });

  it('AC14: lists open tasks newest first', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 2000);
    s = add(s, '3', 'C', 3000);
    expect(sortTasks(s).map((t) => t.title)).toEqual(['C', 'B', 'A']);
  });

  it('AC14: equal createdAt keeps the later-added task first', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 1000);
    s = add(s, '3', 'C', 1000);
    expect(sortTasks(s).map((t) => t.title)).toEqual(['C', 'B', 'A']);
  });

  it('AC14: sortTasks does not mutate its input', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 2000);
    const copy = [...s];
    sortTasks(s);
    expect(s).toEqual(copy);
  });
});
