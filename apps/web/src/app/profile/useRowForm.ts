import { useEffect, useRef } from 'react';

import type { FieldState } from './actions.ts';

/**
 * For a form inside a settings row that opens in place (#279), as on Manage › Settings (#239):
 * opening the row puts the cursor in the field, and the row closes once the change is saved.
 * `close` is for the Cancel button.
 */
export function useRowForm(state: FieldState) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const details = formRef.current?.closest('details');
    if (!details) return;
    const onToggle = () => {
      if (details.open) formRef.current?.querySelector<HTMLElement>('input, select')?.focus();
    };
    details.addEventListener('toggle', onToggle);
    return () => {
      details.removeEventListener('toggle', onToggle);
    };
  }, []);

  useEffect(() => {
    if (state !== null && 'saved' in state) close();
  }, [state]);

  function close() {
    const details = formRef.current?.closest('details');
    if (details) details.open = false;
  }

  return { formRef, close };
}
