import { describe, it, expect } from 'vitest';
import { checkGroupName } from './groupName';

describe('checkGroupName', () => {
  it('AC62: the name is trimmed', () => {
    expect(checkGroupName('  Work  ', [])).toEqual({ kind: 'ok', name: 'Work' });
  });

  it('AC62: line breaks become spaces', () => {
    expect(checkGroupName('Home\nchores', [])).toEqual({ kind: 'ok', name: 'Home chores' });
  });

  it('AC63: 50 thumbs-up are accepted and 51 are too long', () => {
    expect(checkGroupName('👍'.repeat(50), []).kind).toBe('ok');
    expect(checkGroupName('👍'.repeat(51), [])).toEqual({ kind: 'too-long' });
  });

  it('AC64: empty and whitespace-only names are empty', () => {
    for (const raw of ['', '   ', '\n']) {
      expect(checkGroupName(raw, [])).toEqual({ kind: 'empty' });
    }
  });

  it('AC65: 51 letters are too long and 50 are fine', () => {
    expect(checkGroupName('a'.repeat(51), [])).toEqual({ kind: 'too-long' });
    expect(checkGroupName('a'.repeat(50), []).kind).toBe('ok');
    expect(checkGroupName(`  ${'a'.repeat(50)}  `, [])).toEqual({ kind: 'ok', name: 'a'.repeat(50) });
  });

  it('AC66: a duplicate ignores case and outer spaces', () => {
    expect(checkGroupName(' groceries ', [{ name: 'Groceries' }])).toEqual({ kind: 'duplicate' });
  });

  it('AC66: accents are not ignored', () => {
    expect(checkGroupName('Café', [{ name: 'Cafe' }])).toEqual({ kind: 'ok', name: 'Café' });
  });
});
