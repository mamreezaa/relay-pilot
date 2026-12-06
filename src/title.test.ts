import { describe, it, expect } from 'vitest';
import {
  MAX_TITLE_LENGTH,
  TOO_LONG_MESSAGE,
  normaliseTitle,
  countGraphemes,
  checkTitle,
} from './title';

describe('title', () => {
  it('AC5: whitespace-only is empty', () => {
    expect(checkTitle('   ')).toEqual({ kind: 'empty' });
    expect(checkTitle('')).toEqual({ kind: 'empty' });
    expect(checkTitle(' \n ')).toEqual({ kind: 'empty' });
  });

  it('AC5: surrounding spaces are trimmed', () => {
    expect(checkTitle('  Buy milk  ')).toEqual({ kind: 'ok', title: 'Buy milk' });
  });

  it('AC5: tabs and no-break spaces are trimmed', () => {
    expect(normaliseTitle('\t\u00a0Buy milk\u00a0\u00a0')).toBe('Buy milk');
  });

  it('AC6: a line break becomes a space', () => {
    expect(normaliseTitle('Buy\nmilk')).toBe('Buy milk');
    expect(checkTitle('Buy\nmilk')).toEqual({ kind: 'ok', title: 'Buy milk' });
  });

  it('AC6: CRLF and CR become one space each', () => {
    expect(normaliseTitle('Buy\r\nmilk')).toBe('Buy milk');
    expect(normaliseTitle('Buy\rmilk')).toBe('Buy milk');
    expect(normaliseTitle('\nBuy milk\n')).toBe('Buy milk');
  });

  it('AC7: exactly 200 characters is accepted', () => {
    expect(checkTitle('a'.repeat(200))).toEqual({ kind: 'ok', title: 'a'.repeat(200) });
  });

  it('AC7: surrounding spaces do not count toward 200', () => {
    expect(checkTitle('  ' + 'a'.repeat(200) + '  ')).toEqual({
      kind: 'ok',
      title: 'a'.repeat(200),
    });
  });

  it('AC8: 201 characters is rejected', () => {
    expect(checkTitle('a'.repeat(201))).toEqual({ kind: 'too-long' });
    expect(TOO_LONG_MESSAGE).toBe('Keep it under 200 characters.');
    expect(MAX_TITLE_LENGTH).toBe(200);
  });

  it('AC9: emoji count as one character', () => {
    expect(countGraphemes('👍')).toBe(1);
    expect(checkTitle('👍'.repeat(200))).toEqual({ kind: 'ok', title: '👍'.repeat(200) });
    expect(checkTitle('👍'.repeat(201))).toEqual({ kind: 'too-long' });
  });

  it('AC9: ZWJ sequences and combining marks count as one', () => {
    expect(countGraphemes('👨‍👩‍👧')).toBe(1);
    expect(countGraphemes('e\u0301')).toBe(1);
    expect(checkTitle('👨‍👩‍👧'.repeat(200))).toEqual({
      kind: 'ok',
      title: '👨‍👩‍👧'.repeat(200),
    });
    expect(checkTitle('👨‍👩‍👧'.repeat(201))).toEqual({ kind: 'too-long' });
  });
});
