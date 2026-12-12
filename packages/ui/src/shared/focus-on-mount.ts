import { useEffect } from 'react';

/**
 * Puts the cursor in the input with this id once it appears, after any text already in it.
 * For a field the player just asked to type in: a button that opens it, a sheet step, or a page
 * that holds only that field.
 */
export function useFocusOnMount(inputId: string, enabled: boolean | undefined): void {
  useEffect(() => {
    if (!enabled) return;
    const input = document.getElementById(inputId);
    if (!(input instanceof HTMLInputElement)) return;
    input.focus();
    const end = input.value.length;
    try {
      input.setSelectionRange(end, end);
    } catch {
      // Email and number inputs don't allow a selection; the cursor is already in them.
    }
  }, [enabled, inputId]);
}
