import { useEffect, useRef } from "react";

interface Shortcuts {
  onNewTask: () => void;
  onOpenPalette: () => void;
  onToggleTheme: () => void;
  onFocusNext: () => void;
}

/** True when the key press belongs to a text field, so shortcuts stay out of the way. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  // Only text-like fields count: a focused checkbox or button must not
  // swallow shortcuts like "n" or "/".
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return ["text", "password", "email", "search", "tel", "url", "number", "date"].includes(type);
  }
  return el.isContentEditable;
}

/**
 * Global keys: ⌘K / Ctrl+K opens the command menu anywhere; N, /, D and F
 * work when you are not typing. Handlers are read from a ref, so the
 * listener is added once and never goes stale.
 */
export function useShortcuts(shortcuts: Shortcuts): void {
  const ref = useRef(shortcuts);
  ref.current = shortcuts;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const s = ref.current;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        s.onOpenPalette();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const handlers: Record<string, () => void> = {
        n: s.onNewTask,
        "/": s.onOpenPalette,
        d: s.onToggleTheme,
        f: s.onFocusNext,
      };
      const handler = handlers[event.key.toLowerCase()];
      if (handler) {
        event.preventDefault();
        handler();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
