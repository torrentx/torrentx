import { useEffect, type KeyboardEvent, type RefObject } from "react";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialog focus: moves in on mount (to `[data-autofocus]`, else the first control, unless a child already took it),
 * returns to where it was on unmount; the returned handler keeps Tab inside `panel`.
 */
export function useDialogFocus(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = panel.current;
    if (root && !root.contains(document.activeElement)) {
      (root.querySelector<HTMLElement>("[data-autofocus]") ?? root.querySelector<HTMLElement>(FOCUSABLE) ?? root).focus();
    }
    return () => before?.focus?.();
  }, [panel]);

  return (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.key !== "Tab" || !panel.current || !panel.current.contains(e.target as Node)) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest("[inert]"),
    );
    if (items.length === 0) return e.preventDefault();
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
}
