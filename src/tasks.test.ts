import { describe, it, expect } from 'vitest';
import { tasksReducer, sortTasks, type Task } from './tasks';

const add = (state: readonly Task[], id: string, title: string, now: number) =>
  tasksReducer(state, { type: 'add', id, title, now });

const tick = (state: readonly Task[], id: string, now: number) =>
  tasksReducer(state, { type: 'tick', id, now });
const untick = (state: readonly Task[], id: string) =>
  tasksReducer(state, { type: 'untick', id });
const del = (state: readonly Task[], id: string) =>
  tasksReducer(state, { type: 'delete', id });
const titles = (s: readonly Task[]) => sortTasks(s).map((t) => t.title);

describe('tasks', () => {
  it('AC15: tick marks the task done with completedAt', () => {
    const input = add([], '1', 'A', 1000);
    const copy = structuredClone(input);
    const result = tick(input, '1', 5000);
    expect(result).toEqual([
      { id: '1', title: 'A', done: true, createdAt: 1000, completedAt: 5000 },
    ]);
    expect(input).toEqual(copy);
  });

  it('AC15: done tasks sort below open tasks, most recently completed last', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 2000);
    s = add(s, '3', 'C', 3000);
    s = tick(s, '1', 4000);
    s = tick(s, '3', 5000);
    expect(titles(s)).toEqual(['B', 'A', 'C']);
  });

  it('AC15: ticks in the same millisecond keep the later tick last', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 2000);
    s = tick(s, '2', 5000);
    s = tick(s, '1', 5000);
    expect(titles(s)).toEqual(['B', 'A']);
    const a = s.find((t) => t.id === '1')!;
    const b = s.find((t) => t.id === '2')!;
    expect(a.completedAt!).toBeGreaterThan(b.completedAt!);
  });

  it('AC15: tick on a done task keeps its completedAt', () => {
    let s = add([], '1', 'A', 1000);
    s = tick(s, '1', 5000);
    s = tick(s, '1', 9000);
    expect(s[0].completedAt).toBe(5000);
  });

  it('AC16: ticking Buy milk moves it below Call mom', () => {
    let s = add([], '1', 'Buy milk', 1000);
    s = add(s, '2', 'Call mom', 2000);
    s = tick(s, '1', 3000);
    expect(titles(s)).toEqual(['Call mom', 'Buy milk']);
    expect(s.find((t) => t.title === 'Buy milk')!.done).toBe(true);
  });

  it('AC17: untick returns a task to creation order among open tasks', () => {
    let s = add([], '1', 'A', 1000);
    s = add(s, '2', 'B', 2000);
    s = add(s, '3', 'C', 3000);
    s = tick(s, '1', 4000);
    s = tick(s, '3', 5000);
    expect(titles(s)).toEqual(['B', 'A', 'C']);
    s = untick(s, '3');
    expect(titles(s)).toEqual(['C', 'B', 'A']);
    const c = s.find((t) => t.id === '3')!;
    expect(c.done).toBe(false);
    expect(c.completedAt).toBeNull();
    expect(s.find((t) => t.id === '1')!.done).toBe(true);
  });

  it('AC17: untick on an open task changes nothing', () => {
    const s = add([], '1', 'A', 1000);
    expect(untick(s, '1')).toEqual(s);
  });

  it('AC18: delete removes open and done tasks', () => {
    let s = add([], '1', 'Buy milk', 1000);
    s = add(s, '2', 'Call mom', 2000);
    s = tick(s, '2', 3000);
    s = del(s, '2');
    expect(titles(s)).toEqual(['Buy milk']);
    s = del(s, '1');
    expect(s).toEqual([]);
  });

  it('AC18: delete removes only the task with that id', () => {
    let s = add([], 'a', 'Buy milk', 1000);
    s = add(s, 'b', 'Buy milk', 1001);
    s = del(s, 'a');
    expect(s.map((t) => t.id)).toEqual(['b']);
  });

  it('AC18: delete with an unknown id changes nothing', () => {
    const s = add([], '1', 'A', 1000);
    expect(del(s, 'nope')).toEqual(s);
  });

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

describe('task groups', () => {
  it('AC69: add puts the task in the given group', () => {
    const s = tasksReducer([], { type: 'add', id: '1', title: 'A', now: 1000, groupId: 'g1' });
    expect(s[0].groupId).toBe('g1');
  });

  it('AC69: add without a group leaves groupId out', () => {
    const s = tasksReducer([], { type: 'add', id: '1', title: 'A', now: 1000 });
    expect('groupId' in s[0]).toBe(false);
  });

  it('AC72: tick and untick keep the group', () => {
    let s = tasksReducer([], { type: 'add', id: '1', title: 'A', now: 1000, groupId: 'g1' });
    s = tick(s, '1', 2000);
    expect(s[0].groupId).toBe('g1');
    s = untick(s, '1');
    expect(s[0].groupId).toBe('g1');
  });
});

describe('group delete', () => {
  it('AC170: delete-group removes the open and done tasks of that group only', () => {
    const input: Task[] = [
      { id: '1', title: 'Buy milk', done: false, createdAt: 1000, completedAt: null, groupId: 'g1' },
      { id: '2', title: 'Email boss', done: false, createdAt: 2000, completedAt: null, groupId: 'g2' },
      { id: '3', title: 'Eggs', done: true, createdAt: 3000, completedAt: 5000, groupId: 'g1' },
      { id: '4', title: 'Call mom', done: false, createdAt: 4000, completedAt: null },
    ];
    const copy = structuredClone(input);
    const result = tasksReducer(input, { type: 'delete-group', groupId: 'g1' });
    expect(result).toEqual([copy[1], copy[3]]);
    expect(input).toEqual(copy);
  });
});

describe('task edit', () => {
  it('AC122: edit changes only the title and keeps the order', () => {
    const input: Task[] = [
      { id: '1', title: 'A', done: false, createdAt: 1000, completedAt: null },
      { id: '2', title: 'B', done: true, createdAt: 2000, completedAt: 4000, groupId: 'g1' },
      { id: '3', title: 'C', done: false, createdAt: 3000, completedAt: null },
    ];
    const copy = structuredClone(input);
    const result = tasksReducer(input, { type: 'edit', id: '2', title: 'B2' });
    expect(result).toEqual([copy[0], { ...copy[1], title: 'B2' }, copy[2]]);
    expect(Object.keys(result[1])).toEqual(Object.keys(copy[1]));
    expect(input).toEqual(copy);
  });
});
