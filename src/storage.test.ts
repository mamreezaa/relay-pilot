import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GROUPS_KEY, STORAGE_KEY, loadGroups, loadTasks, saveGroups, saveTasks } from './storage';
import type { Group } from './grouping';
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

  it('AC91: groups round-trip in order under todo-list.groups.v1', () => {
    const groups: Group[] = [
      { id: 'g2', name: 'Work' },
      { id: 'g1', name: 'Groceries' },
    ];
    saveGroups(groups);
    expect(GROUPS_KEY).toBe('todo-list.groups.v1');
    expect(localStorage.getItem('todo-list.groups.v1')).toContain('Groceries');
    expect(loadGroups()).toEqual(groups);
  });

  it('AC91: a task keeps its groupId through save and load', () => {
    const task: Task = { ...buyMilk, groupId: 'g1' };
    saveTasks([task]);
    expect(loadTasks()).toEqual([task]);
  });

  it('AC92: a list saved without groupId loads unchanged', () => {
    const old = [buyMilk, { ...buyMilk, id: '2', title: 'Call mom' }];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
    const loaded = loadTasks();
    expect(loaded).toEqual(old);
    for (const t of loaded) expect('groupId' in t).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(old));
    expect(localStorage.getItem(GROUPS_KEY)).toBeNull();
    expect(localStorage.length).toBe(1);
  });

  it('AC93: unreadable group data loads as no groups', () => {
    const bad = ['not json{', '{}', 'null', '[1]', '[{"id":1,"name":"A"}]', '[{"id":"1"}]'];
    for (const value of bad) {
      localStorage.setItem(GROUPS_KEY, value);
      expect(loadGroups(), value).toEqual([]);
    }
  });

  it('AC93: a groupId that is not a string never removes tasks', () => {
    const raw = [
      { ...buyMilk, id: '1', groupId: 42 },
      { ...buyMilk, id: '2', groupId: null },
      { ...buyMilk, id: '3', groupId: {} },
      { ...buyMilk, id: '4', groupId: 'nowhere' },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const loaded = loadTasks();
    expect(loaded.map((t) => t.id)).toEqual(['1', '2', '3', '4']);
    for (const t of loaded.slice(0, 3)) expect('groupId' in t).toBe(false);
    expect(loaded[3].groupId).toBe('nowhere');
  });

  it('AC93: unavailable storage gives no groups and saving does not throw', () => {
    const denied = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);
    expect(loadGroups()).toEqual([]);
    expect(() => saveGroups([{ id: 'g', name: 'G' }])).not.toThrow();
    expect(loadGroups(null)).toEqual([]);
    expect(() => saveGroups([{ id: 'g', name: 'G' }], null)).not.toThrow();
  });
});
