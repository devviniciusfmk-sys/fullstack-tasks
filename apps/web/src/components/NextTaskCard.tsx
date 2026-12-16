import { Check, Play, Sparkles, Timer } from "lucide-react";
import type { NextTask } from "../nextTask";
import type { Task } from "../types";
import { PRIORITY_LABELS } from "../types";

interface NextTaskCardProps {
  next: NextTask | null;
  onStart: (taskId: number) => void;
  onMarkDone: (taskId: number) => void;
  onFocus: (task: Task) => void;
}

export function NextTaskCard({ next, onStart, onMarkDone, onFocus }: NextTaskCardProps) {
  if (!next) {
    return (
      <section className="card next-task-card">
        <h2>What should I do next?</h2>
        <p className="next-task-empty">All done, nice work.</p>
      </section>
    );
  }

  const { task, reason } = next;
  return (
    <section className="card next-task-card">
      <span className="next-task-eyebrow">
        <Sparkles size={12} />
        Suggested next
      </span>
      <h2>What should I do next?</h2>
      <p className="next-task-title">{task.title}</p>
      <p className="next-task-reason">{reason}</p>
      <div className="next-task-meta">
        <span className={`pill pill-${task.priority}`}>
          {PRIORITY_LABELS[task.priority]} priority
        </span>
        {task.description ? (
          <span className="next-task-description">{task.description}</span>
        ) : null}
      </div>
      <div className="next-task-actions">
        {task.status !== "in_progress" ? (
          <button type="button" className="btn btn-primary" onClick={() => onStart(task.id)}>
            <Play size={15} />
            Start it
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onFocus(task)}
          aria-label={`Focus on suggested task ${task.title}`}
        >
          <Timer size={15} />
          Focus
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => onMarkDone(task.id)}>
          <Check size={15} />
          Mark done
        </button>
      </div>
    </section>
  );
}
