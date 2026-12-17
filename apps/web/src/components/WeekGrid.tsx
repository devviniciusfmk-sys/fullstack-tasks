import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { dateAfter } from "../dueDates";
import type { Task } from "../types";
import { AREA_LABELS, PRIORITY_LABELS } from "../types";
import { weekColumns, weekRange } from "../weekGrid";

interface WeekGridProps {
  tasks: Task[];
  today: string;
  /** Open tasks already past due, shown as a link above the grid. */
  overdueCount: number;
  onToggleDone: (task: Task) => void;
  onShowOverdue: () => void;
}

/**
 * The "Next 7 days" view as a grid: one column per day, starting today.
 * Arrows page a week at a time. Only tasks with a due date show here; the
 * list view still has everything.
 */
export function WeekGrid({
  tasks,
  today,
  overdueCount,
  onToggleDone,
  onShowOverdue,
}: WeekGridProps) {
  const [offset, setOffset] = useState(0);
  const start = dateAfter(offset * 7, today);
  const columns = weekColumns(tasks, start, today);

  return (
    <section className="week-grid" aria-label={`Week of ${weekRange(start)}`}>
      <div className="week-nav">
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous week"
          onClick={() => setOffset((o) => o - 1)}
        >
          <ChevronLeft className="i i-sm" aria-hidden="true" />
        </button>
        <p className="week-range">{weekRange(start)}</p>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next week"
          onClick={() => setOffset((o) => o + 1)}
        >
          <ChevronRight className="i i-sm" aria-hidden="true" />
        </button>
        {offset !== 0 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setOffset(0)}>
            Back to today
          </button>
        ) : null}
        {overdueCount > 0 && offset === 0 ? (
          <button type="button" className="week-overdue" onClick={onShowOverdue}>
            {overdueCount} overdue
          </button>
        ) : null}
      </div>
      <ol className="week-cols">
        {columns.map((col) => (
          <li
            key={col.date}
            className={`week-col${col.isToday ? " is-today" : ""}`}
            aria-label={`${col.weekday} ${col.day}${col.isToday ? ", today" : ""}: ${col.tasks.length} ${col.tasks.length === 1 ? "task" : "tasks"}`}
          >
            <p className="week-day" aria-hidden="true">
              <span>{col.weekday}</span>
              <strong className="num">{col.day}</strong>
            </p>
            {col.tasks.length === 0 ? (
              <p className="week-empty" aria-hidden="true">
                —
              </p>
            ) : (
              <ul>
                {col.tasks.map((task) => (
                  <li key={task.id} className={`week-task p-${task.priority}`}>
                    <div className="week-task-top">
                      <input
                        type="checkbox"
                        className="check"
                        checked={false}
                        onChange={() => onToggleDone(task)}
                        aria-label={`Mark "${task.title}" as done`}
                      />
                      {task.area ? (
                        <small className={`area area-${task.area}`}>{AREA_LABELS[task.area]}</small>
                      ) : null}
                    </div>
                    <p className="week-task-text">
                      {task.title}
                      <span className="sr-only">, {PRIORITY_LABELS[task.priority]} priority</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
