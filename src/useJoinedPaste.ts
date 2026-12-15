import { useLayoutEffect, useRef } from 'react';
import type { ClipboardEvent, RefObject } from 'react';
import { joinLineBreaks } from './title';

export function useJoinedPaste(
  value: string,
  onChange: (next: string) => void,
): {
  inputRef: RefObject<HTMLInputElement | null>;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
} {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (caretRef.current === null) return;
    inputRef.current?.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [value]);

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/[\r\n]/.test(text)) return;
    event.preventDefault();
    const el = event.currentTarget;
    const inserted = joinLineBreaks(text);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    caretRef.current = start + inserted.length;
    onChange(value.slice(0, start) + inserted + value.slice(end));
  }

  return { inputRef, onPaste };
}
