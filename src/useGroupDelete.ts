import { useLayoutEffect, useRef, useState } from 'react';
import type { Group } from './grouping';
import type { Task } from './tasks';

export interface DeleteQuestion {
  groupId: string;
  name: string;
  count: number;
}

export function trashId(groupId: string): string {
  return `trash-group-${groupId}`;
}

export function useGroupDelete(
  tasks: readonly Task[],
  onDelete: (groupId: string) => void,
): {
  question: DeleteQuestion | null;
  ask(group: Group): void;
  cancel(): void;
  confirm(): void;
} {
  const [question, setQuestion] = useState<DeleteQuestion | null>(null);
  const focusIdRef = useRef<string | null>(null);

  // The trash button can take the focus only after the commit that makes the page active again.
  useLayoutEffect(() => {
    const id = focusIdRef.current;
    focusIdRef.current = null;
    if (id !== null) document.getElementById(id)?.focus();
  }, [question]);

  function ask(group: Group) {
    const count = tasks.filter((t) => t.groupId === group.id).length;
    if (count === 0) onDelete(group.id);
    else setQuestion({ groupId: group.id, name: group.name, count });
  }

  function cancel() {
    if (question === null) return;
    focusIdRef.current = trashId(question.groupId);
    setQuestion(null);
  }

  function confirm() {
    if (question === null) return;
    setQuestion(null);
    onDelete(question.groupId);
  }

  return { question, ask, cancel, confirm };
}
