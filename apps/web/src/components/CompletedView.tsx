import { Undo2 } from "lucide-react";
import { dateAfter, formatDueDate, localDateString, todayString } from "../dueDates";
import type { Task } from "../types";
import { PRIORITY_LABELS } from "../types";
import { DeleteButton } from "./DeleteButton";

interface CompletedViewProps {
  /** Done tasks, already filtered to the Completed view. */
  tasks: Task[];
  onToggleDone: (task: Task) => void;
  onDelete: (task: Task) => void;
}

/** Heading for a completion-day group: Today, Yesterday, or "Dec 8". */
function groupHeading(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === dateAfter(-1, today)) return "Yesterday";
  return formatDueDate(date);
}

/**
 * History view: done tasks grouped by the day they were completed, newest
 * day first. The group heading is the only date shown — a finished task
 * gets one action (Reopen) plus Delete, nothing else.
 * Tasks without a completion time (finished before completedAt existed)
 * sit under "Earlier".
 */
export function CompletedView({ tasks, onToggleDone, onDelete }: CompletedViewProps) {
  const today = todayString();
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    // Group by the completion's local date, not the UTC date of the
    // stored timestamp (after 21:00 in America/Sao_Paulo those differ).
    const key = task.completedAt ? localDateString(task.completedAt) : "earlier";
    const list = groups.get(key) ?? [];
    list.push(task);
    groups.set(key, list);
  }
  const keys = [...groups.keys()].sort((a, b) => {
    if (a === "earlier") return 1;
    if (b === "earlier") return -1;
    return b.localeCompare(a);
  });

  return (
    <div className="completed-view">
      {keys.map((key) => (
        <section
          key={key}
          aria-label={`Completed ${key === "earlier" ? "earlier" : groupHeading(key, today)}`}
        >
          <h3 className="completed-group-heading">
            {key === "earlier" ? "Earlier" : groupHeading(key, today)}
          </h3>
          <ul className="task-list">
            {(groups.get(key) ?? []).map((task) => (
              <li key={task.id} className={`task-card priority-${task.priority}`}>
                <div className="task-title">
                  <strong className="done">{task.title}</strong>
                </div>
                <div className="task-meta">
                  <span className={`pill pill-${task.priority}`}>
                    {PRIORITY_LABELS[task.priority]} priority
                  </span>
                  <div className="task-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => onToggleDone(task)}
                      aria-label={`Reopen "${task.title}"`}
                    >
                      <Undo2 size={15} />
                      Reopen
                    </button>
                    <DeleteButton label={task.title} onDelete={() => onDelete(task)} />
                  </div>
                </div>
                {task.description ? <p className="task-description">{task.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
