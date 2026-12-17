import { dateAfter } from "./dueDates";
import { byTimeOfDay, sortTasks } from "./sortTasks";
import type { Task } from "./types";

export interface WeekColumn {
  date: string;
  /** "Thu" */
  weekday: string;
  /** "17" */
  day: string;
  isToday: boolean;
  /** Open top-level tasks due that day: timed ones by the clock, then by priority. */
  tasks: Task[];
}

function parts(date: string): { weekday: string; day: string } {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: utc.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    day: String(d),
  };
}

/**
 * Seven day columns starting at `start`. The grid shows the same tasks as
 * the "Next 7 days" list, laid out side by side; paging moves 7 days.
 * Pure, so it is tested without a screen.
 */
export function weekColumns(tasks: Task[], start: string, today: string): WeekColumn[] {
  const open = sortTasks(
    tasks.filter((t) => t.parentId === null && t.status !== "done" && t.dueDate !== null),
    "priority",
  );
  const columns: WeekColumn[] = [];
  for (let i = 0; i < 7; i++) {
    const date = dateAfter(i, start);
    columns.push({
      date,
      ...parts(date),
      isToday: date === today,
      tasks: byTimeOfDay(open.filter((t) => t.dueDate === date)),
    });
  }
  return columns;
}

/** "Dec 17 – 23", for the grid's heading. */
export function weekRange(start: string): string {
  const fmt = (date: string) => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  };
  const end = dateAfter(6, start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth ? `${fmt(start)} – ${Number(end.slice(8))}` : `${fmt(start)} – ${fmt(end)}`;
}
