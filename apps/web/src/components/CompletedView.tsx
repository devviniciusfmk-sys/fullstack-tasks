import { Undo2 } from "lucide-react";
import { dateAfter, formatDueDate, localDateString, todayString } from "../dueDates";
import type { Task } from "../types";
import { DeleteButton } from "./DeleteButton";

interface CompletedViewProps {
  /** Done tasks, already filtered to the Completed view. */
  tasks: Task[];
  onToggleDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  /** Task picked in the command menu: scrolled to and briefly highlighted. */
  highlightId?: number | null;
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
export function CompletedView({ tasks, onToggleDone, onDelete, highlightId }: CompletedViewProps) {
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
    <div className="groups">
      {keys.map((key) => {
        const heading = key === "earlier" ? "Earlier" : groupHeading(key, today);
        const list = groups.get(key) ?? [];
        return (
          <section key={key} className="group" aria-label={`Completed ${heading.toLowerCase()}`}>
            <h2 className="group-head">
              {heading} <span className="num">{list.length}</span>
            </h2>
            <ul className="tasks">
              {list.map((task) => (
                <li
                  key={task.id}
                  id={`task-${task.id}`}
                  className={`task done${task.id === highlightId ? " highlighted" : ""}`}
                >
                  <span className="check checked" aria-hidden="true" />
                  <div className="task-body">
                    <p className="task-title">{task.title}</p>
                    {task.description ? <p className="task-desc">{task.description}</p> : null}
                  </div>
                  <div className="task-side">
                    <div className="task-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onToggleDone(task)}
                        aria-label={`Reopen "${task.title}"`}
                        title="Reopen"
                      >
                        <Undo2 className="i ia-back" />
                      </button>
                      <DeleteButton label={task.title} onDelete={() => onDelete(task)} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
