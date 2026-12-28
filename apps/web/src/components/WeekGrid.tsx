import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dateAfter, formatDueTime } from "../dueDates";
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
  const gridRef = useRef<HTMLElement>(null);
  const rangeRef = useRef<HTMLParagraphElement>(null);
  // Where focus goes after a control removes itself (a finished task, or
  // "Back to today"), so keyboard users are never dropped on the page body.
  const [refocus, setRefocus] = useState<
    { date: string; index: number; taskId: number } | "range" | null
  >(null);

  useEffect(() => {
    if (refocus === null) return;
    let target: HTMLElement | null = null;
    if (refocus !== "range") {
      // Wait until the finished task has left the grid.
      if (gridRef.current?.querySelector(`[data-task="${refocus.taskId}"]`)) return;
      const boxes = gridRef.current?.querySelectorAll<HTMLInputElement>(
        `[data-date="${refocus.date}"] input[type="checkbox"]`,
      );
      if (boxes && boxes.length > 0) target = boxes[Math.min(refocus.index, boxes.length - 1)];
    }
    (target ?? rangeRef.current)?.focus();
    setRefocus(null);
  });

  function finish(task: Task, date: string, index: number): void {
    onToggleDone(task);
    setRefocus({ date, index, taskId: task.id });
  }

  return (
    <section ref={gridRef} className="week-grid" aria-label={`Week of ${weekRange(start)}`}>
      <div className="week-nav">
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous week"
          onClick={() => setOffset((o) => o - 1)}
        >
          <ChevronLeft className="i i-sm" aria-hidden="true" />
        </button>
        {/* A status, so a screen reader says the new week after each arrow. */}
        <p ref={rangeRef} className="week-range" role="status" tabIndex={-1}>
          {weekRange(start)}
        </p>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next week"
          onClick={() => setOffset((o) => o + 1)}
        >
          <ChevronRight className="i i-sm" aria-hidden="true" />
        </button>
        {offset !== 0 ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setOffset(0);
              setRefocus("range");
            }}
          >
            Back to today
          </button>
        ) : null}
        {overdueCount > 0 && offset === 0 ? (
          <button type="button" className="week-overdue" onClick={onShowOverdue}>
            {`${overdueCount} overdue`}
          </button>
        ) : null}
      </div>
      <ol className="week-cols">
        {columns.map((col) => (
          <li
            key={col.date}
            data-date={col.date}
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
                {col.tasks.map((task, index) => (
                  <li key={task.id} data-task={task.id} className={`week-task p-${task.priority}`}>
                    <div className="week-task-top">
                      <input
                        type="checkbox"
                        className="check"
                        checked={false}
                        onChange={() => finish(task, col.date, index)}
                        aria-label={`Mark "${task.title}" as done`}
                      />
                      {task.area ? (
                        <small className={`area area-${task.area}`}>{AREA_LABELS[task.area]}</small>
                      ) : null}
                    </div>
                    {task.dueTime ? (
                      <p className="week-task-time">{formatDueTime(task.dueTime)}</p>
                    ) : null}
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
