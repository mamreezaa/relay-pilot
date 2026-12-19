import { useLayoutEffect, useRef, useState } from 'react';
import type { Group } from './grouping';
import { checkEdit, EDIT_FIELD_ID, pencilId, type EditKind, type ItemEdit } from './itemEdit';
import type { Task } from './tasks';

export interface ItemEditing {
  edit: ItemEdit | null;
  start(kind: EditKind, id: string, text: string): void;
  change(text: string): void;
  save(): void;
  cancel(): void;
  drop(): void;
}

export function useItemEdit(
  tasks: readonly Task[],
  groups: readonly Group[],
  onSave: (kind: EditKind, id: string, text: string) => void,
): ItemEditing {
  const [edit, setEdit] = useState<ItemEdit | null>(null);
  const focusIdRef = useRef<string | null>(null);

  // Focus moves only right after a start or a close. The target is cleared even when it is not on
  // the page, so an item that a search brings back later does not take the focus.
  useLayoutEffect(() => {
    const id = focusIdRef.current;
    focusIdRef.current = null;
    if (id === null) return;
    const target = document.getElementById(id);
    target?.focus();
    if (target instanceof HTMLInputElement) target.select();
  }, [edit]);

  function start(kind: EditKind, id: string, text: string) {
    focusIdRef.current = EDIT_FIELD_ID;
    setEdit({ kind, id, text, error: null });
  }

  function close(closed: ItemEdit) {
    focusIdRef.current = pencilId(closed.kind, closed.id);
    setEdit(null);
  }

  function change(text: string) {
    if (edit === null) return;
    const next = { ...edit, text };
    if (edit.error !== null) {
      const check = checkEdit(next, tasks, groups);
      next.error = check.kind === 'invalid' ? check.message : null;
    }
    setEdit(next);
  }

  function save() {
    if (edit === null) return;
    const check = checkEdit(edit, tasks, groups);
    if (check.kind === 'empty') return;
    if (check.kind === 'invalid') {
      setEdit({ ...edit, error: check.message });
      return;
    }
    // An unchanged text is not passed on: any new array would be written to storage.
    if (check.kind === 'ok') onSave(edit.kind, edit.id, check.text);
    close(edit);
  }

  function cancel() {
    if (edit !== null) close(edit);
  }

  // For an edit whose item is deleted: there is no pencil left to take the focus.
  function drop() {
    setEdit(null);
  }

  return { edit, start, change, save, cancel, drop };
}
