import type { Group } from './grouping';
import type { Task } from './tasks';

export const STORAGE_KEY = 'todo-list.v1';
export const GROUPS_KEY = 'todo-list.groups.v1';

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' &&
    typeof t.done === 'boolean' &&
    typeof t.createdAt === 'number' &&
    Number.isFinite(t.createdAt) &&
    (t.completedAt === null || (typeof t.completedAt === 'number' && Number.isFinite(t.completedAt)))
  );
}

function readJson(key: string, storage?: Storage | null): unknown {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return undefined;
    const raw = store.getItem(key);
    if (raw === null) return undefined;
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function writeJson(key: string, value: unknown, storage?: Storage | null): void {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return;
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Unavailable storage or quota: the app keeps working in memory.
  }
}

function isGroup(value: unknown): value is Group {
  if (typeof value !== 'object' || value === null) return false;
  const g = value as Record<string, unknown>;
  return typeof g.id === 'string' && typeof g.name === 'string';
}

// A groupId that is not a string is dropped; the task itself is always kept.
function withValidGroupId(task: Task): Task {
  if (!('groupId' in task) || typeof task.groupId === 'string') return task;
  const { groupId: _dropped, ...rest } = task;
  return rest;
}

export function loadTasks(storage?: Storage | null): Task[] {
  const parsed = readJson(STORAGE_KEY, storage);
  if (!Array.isArray(parsed) || !parsed.every(isTask)) return [];
  return parsed.map(withValidGroupId);
}

export function saveTasks(tasks: readonly Task[], storage?: Storage | null): void {
  writeJson(STORAGE_KEY, tasks, storage);
}

export function loadGroups(storage?: Storage | null): Group[] {
  const parsed = readJson(GROUPS_KEY, storage);
  if (!Array.isArray(parsed) || !parsed.every(isGroup)) return [];
  return parsed;
}

export function saveGroups(groups: readonly Group[], storage?: Storage | null): void {
  writeJson(GROUPS_KEY, groups, storage);
}
