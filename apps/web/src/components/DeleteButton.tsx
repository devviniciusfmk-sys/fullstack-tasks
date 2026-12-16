import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface DeleteButtonProps {
  /** What is being deleted, used in the accessible labels, e.g. a task title. */
  label: string;
  onDelete: () => void;
}

/**
 * Delete is a two-step action: the first click asks ("Sure?"), the second
 * deletes. The question cancels itself after 5 seconds, so a stray click
 * never deletes anything on its own. Shared by the task list and the
 * Completed view so both delete the same way.
 */
export function DeleteButton({ label, onDelete }: DeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function ask(): void {
    setConfirming(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setConfirming(false), 5000);
  }

  function confirm(): void {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setConfirming(false);
    onDelete();
  }

  if (confirming) {
    return (
      <button
        type="button"
        className="btn btn-danger-soft"
        onClick={confirm}
        aria-label={`Confirm delete ${label}`}
      >
        Delete?
      </button>
    );
  }
  return (
    <button
      type="button"
      className="icon-btn danger"
      onClick={ask}
      aria-label={`Delete ${label}`}
      title="Delete"
    >
      <Trash2 className="i ia-shake" />
    </button>
  );
}
