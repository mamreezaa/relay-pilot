import { countGraphemes, normaliseTitle } from './title';

export const MAX_GROUP_NAME_LENGTH = 50;
export const GROUP_NAME_LENGTH_MESSAGE = 'Group name must be 1-50 characters';
export const GROUP_NAME_TAKEN_MESSAGE = 'A group with this name already exists';

export type GroupNameCheck =
  | { kind: 'empty' }
  | { kind: 'too-long' }
  | { kind: 'duplicate' }
  | { kind: 'ok'; name: string };

export function checkGroupName(raw: string, groups: readonly { name: string }[]): GroupNameCheck {
  const name = normaliseTitle(raw);
  if (name === '') return { kind: 'empty' };
  if (countGraphemes(name) > MAX_GROUP_NAME_LENGTH) return { kind: 'too-long' };
  const key = name.toLowerCase();
  if (groups.some((g) => normaliseTitle(g.name).toLowerCase() === key)) return { kind: 'duplicate' };
  return { kind: 'ok', name };
}
