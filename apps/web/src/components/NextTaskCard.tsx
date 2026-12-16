import type { NextTask } from "@nextup/core";
import { Check, Play, Sparkles, Timer } from "lucide-react";
import type { Task } from "../types";

interface NextTaskCardProps {
  next: NextTask<Task> | null;
  onStart: (taskId: number) => void;
  onMarkDone: (taskId: number) => void;
  onFocus: (task: Task) => void;
}

/** "Up next": the one task the next-task rule picks, and why, in plain words. */
export function NextTaskCard({ next, onStart, onMarkDone, onFocus }: NextTaskCardProps) {
  if (!next) {
    return (
      <section className="panel next" aria-label="Up next">
        <p className="panel-label">
          <Sparkles className="i i-sm" aria-hidden="true" />
          Up next
        </p>
        <p className="next-title">All done, nice work.</p>
        <p className="next-reason">Add a task and I will suggest where to start.</p>
      </section>
    );
  }

  const { task, reason } = next;
  return (
    <section className="panel next" aria-label="Up next">
      <p className="panel-label">
        <Sparkles className="i i-sm" aria-hidden="true" />
        Up next
      </p>
      <p className="next-title">{task.title}</p>
      <p className="next-reason">{reason}.</p>
      <div className="next-actions">
        {task.status === "in_progress" ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onFocus(task)}
            aria-label={`Focus on suggested task ${task.title}`}
          >
            <Timer className="i i-sm ia-spin" aria-hidden="true" />
            Focus
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => onStart(task.id)}>
            <Play className="i i-sm ia-nudge" aria-hidden="true" />
            Start
          </button>
        )}
        {task.status !== "in_progress" ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onFocus(task)}
            aria-label={`Focus on suggested task ${task.title}`}
          >
            <Timer className="i i-sm ia-spin" aria-hidden="true" />
            Focus
          </button>
        ) : null}
        <button type="button" className="btn btn-secondary" onClick={() => onMarkDone(task.id)}>
          <Check className="i i-sm ia-pop" aria-hidden="true" />
          Done
        </button>
      </div>
    </section>
  );
}
