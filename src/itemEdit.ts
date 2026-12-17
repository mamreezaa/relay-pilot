import { GROUP_NAME_LENGTH_MESSAGE, GROUP_NAME_TAKEN_MESSAGE, checkGroupName } from './groupName';
import type { Group } from './grouping';
import type { Task } from './tasks';
import { TOO_LONG_MESSAGE, checkTitle, normaliseTitle } from './title';

export type EditKind = 'task' | 'group';

export interface ItemEdit {
  kind: EditKind;
  id: string;
  text: string;
  error: string | null;
}

// Only one item is edited at a time, so the field's id is fixed.
export const EDIT_FIELD_ID = 'edit-field';

export function pencilId(kind: EditKind, id: string): string {
  return `pencil-${kind}-${id}`;
}

export type EditCheck =
  | { kind: 'empty' }
  | { kind: 'unchanged' }
  | { kind: 'invalid'; message: string }
  | { kind: 'ok'; text: string };

export function checkEdit(
  edit: Pick<ItemEdit, 'kind' | 'id' | 'text'>,
  tasks: readonly Task[],
  groups: readonly Group[],
): EditCheck {
  const text = normaliseTitle(edit.text);
  if (text === '') return { kind: 'empty' };

  const current =
    edit.kind === 'task'
      ? tasks.find((t) => t.id === edit.id)?.title
      : groups.find((g) => g.id === edit.id)?.name;
  // Before the other rules: stored groups may already share a name, and saving one as it is must work.
  if (current !== undefined && normaliseTitle(current) === text) return { kind: 'unchanged' };

  if (edit.kind === 'task') {
    return checkTitle(text).kind === 'too-long'
      ? { kind: 'invalid', message: TOO_LONG_MESSAGE }
      : { kind: 'ok', text };
  }
  const others = groups.filter((g) => g.id !== edit.id);
  switch (checkGroupName(text, others).kind) {
    case 'too-long':
      return { kind: 'invalid', message: GROUP_NAME_LENGTH_MESSAGE };
    case 'duplicate':
      return { kind: 'invalid', message: GROUP_NAME_TAKEN_MESSAGE };
    default:
      return { kind: 'ok', text };
  }
}
