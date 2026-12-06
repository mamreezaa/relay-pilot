export const MAX_TITLE_LENGTH = 200;
export const TOO_LONG_MESSAGE = 'Keep it under 200 characters.';

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function normaliseTitle(raw: string): string {
  return raw.replace(/\r\n|\r|\n/g, ' ').trim();
}

export function countGraphemes(text: string): number {
  return [...graphemes.segment(text)].length;
}

export type TitleCheck = { kind: 'empty' } | { kind: 'too-long' } | { kind: 'ok'; title: string };

export function checkTitle(raw: string): TitleCheck {
  const title = normaliseTitle(raw);
  if (title === '') return { kind: 'empty' };
  if (countGraphemes(title) > MAX_TITLE_LENGTH) return { kind: 'too-long' };
  return { kind: 'ok', title };
}
