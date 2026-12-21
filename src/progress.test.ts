import { describe, it, expect } from 'vitest';
import { progressOf } from './progress';
import type { Task } from './tasks';

let n = 0;
const task = (extra: Partial<Task> = {}): Task => ({
  id: String(++n),
  title: `Task ${n}`,
  done: false,
  createdAt: n * 1000,
  completedAt: null,
  ...extra,
});

describe('progressOf', () => {
  it.each([
    [1, 3, 33],
    [2, 3, 66],
    [29, 50, 58],
    [1, 200, 0],
    [199, 200, 99],
    [200, 200, 100],
  ])('AC236: the percentage is rounded down: %i of %i is %i%%', (done, total, percent) => {
    const tasks = Array.from({ length: total }, (_, i) => task({ done: i < done }));
    expect(progressOf(tasks)).toEqual({ done, total, percent });
  });

  it('AC235: every task counts, also one whose group no longer exists', () => {
    const tasks = [
      task(),
      task({ groupId: 'g1' }),
      task({ groupId: 'g1' }),
      task({ groupId: 'g1', done: true, completedAt: 1 }),
      task({ groupId: 'g2' }),
    ];
    expect(progressOf(tasks)).toEqual({ done: 1, total: 5, percent: 20 });
    expect(progressOf([...tasks, task({ groupId: 'gone' })])).toEqual({
      done: 1,
      total: 6,
      percent: 16,
    });
  });

  it('AC244: without tasks there is no progress', () => {
    expect(progressOf([])).toBeNull();
  });
});
