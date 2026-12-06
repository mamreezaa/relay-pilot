import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, loadTasks, saveTasks } from './storage';
import type { Task } from './tasks';

const buyMilk: Task = { id: '1', title: 'Buy milk', done: false, createdAt: 1000, completedAt: null };

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC20: saveTasks writes the list under todo-list.v1', () => {
    saveTasks([buyMilk]);
    expect(STORAGE_KEY).toBe('todo-list.v1');
    expect(localStorage.getItem('todo-list.v1')).toContain('Buy milk');
  });

  it('AC20: saving an empty list removes Buy milk from the stored value', () => {
    saveTasks([buyMilk]);
    saveTasks([]);
    expect(localStorage.getItem('todo-list.v1') ?? '').not.toContain('Buy milk');
  });

  it('AC19: save then load round-trips tasks in array order', () => {
    const tasks: Task[] = [
      { id: 'a', title: 'A', done: false, createdAt: 1000, completedAt: null },
      { id: 'b', title: 'B', done: false, createdAt: 1000, completedAt: null },
      { id: 'c', title: 'C', done: true, createdAt: 2000, completedAt: 3000 },
    ];
    saveTasks(tasks);
    expect(loadTasks()).toEqual(tasks);
  });

  it('AC19: loadTasks returns an empty list when nothing is stored', () => {
    expect(loadTasks()).toEqual([]);
  });

  it('AC21: unreadable data loads as an empty list', () => {
    localStorage.setItem(STORAGE_KEY, 'not json{');
    expect(loadTasks()).toEqual([]);
  });

  it('AC21: valid JSON of the wrong shape loads as an empty list', () => {
    const wrong = [
      '{}',
      'null',
      '"x"',
      '[1]',
      '[{"id":"1","done":false,"createdAt":1,"completedAt":null}]',
      '[{"id":"1","title":"A","done":"yes","createdAt":1,"completedAt":null}]',
    ];
    for (const value of wrong) {
      localStorage.setItem(STORAGE_KEY, value);
      expect(loadTasks(), value).toEqual([]);
    }
  });

  it('AC21: unavailable localStorage loads empty and saving does not throw', () => {
    const denied = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);
    expect(loadTasks()).toEqual([]);
    expect(() => saveTasks([buyMilk])).not.toThrow();
    expect(loadTasks(null)).toEqual([]);
    expect(() => saveTasks([buyMilk], null)).not.toThrow();
  });
});
