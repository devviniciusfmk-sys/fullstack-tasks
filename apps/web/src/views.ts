import { dateAfter, isDueWithinDays, isOverdue, localDateString } from "./dueDates";
import { byTimeOfDay, type SortOrder, sortTasks } from "./sortTasks";
import type { Task } from "./types";

/** The pages in the sidebar. The first four list open tasks. */
export type View = "all" | "today" | "week" | "overdue" | "completed" | "trash";

export const VIEW_TITLES: Record<View, string> = {
  all: "All tasks",
  today: "Today",
  week: "Next 7 days",
  overdue: "Overdue",
  completed: "Completed",
  trash: "Trash",
};

export interface TaskGroup {
  id: string;
  title: string;
  /** Top-level tasks of the group. Their subtasks are looked up separately. */
  tasks: Task[];
  tone?: "alert";
}

function isRoot(task: Task): boolean {
  return task.parentId === null;
}

function isOpen(task: Task): boolean {
  return task.status !== "done";
}

/** Short day name for a date, e.g. "Fri, Dec 18". */
function dayHeading(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === dateAfter(1, today)) return "Tomorrow";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Finished top-level tasks. The Completed view, its count and "Clear
 * completed" all use this one list, so they can never disagree.
 */
export function completedRoots(tasks: Task[]): Task[] {
  return tasks.filter((t) => isRoot(t) && !isOpen(t));
}

/** How many open top-level tasks each sidebar view holds. */
export function viewCounts(tasks: Task[], today: string): Record<View, number> {
  const open = tasks.filter((t) => isRoot(t) && isOpen(t));
  return {
    all: open.length,
    today: open.filter((t) => t.dueDate !== null && t.dueDate <= today).length,
    week: open.filter((t) => isDueWithinDays(t, 6, today) || isOverdue(t, today)).length,
    overdue: open.filter((t) => isOverdue(t, today)).length,
    completed: completedRoots(tasks).length,
    trash: 0,
  };
}

/**
 * Splits the top-level tasks of a view into the groups shown on screen.
 * Only open tasks are listed, except "Done today" at the end of Today, so
 * finishing something gives a little reward instead of a vanishing row.
 * A group that is a single day lists timed tasks first, by the clock.
 * Empty groups are left out.
 */
export function groupTasks(
  tasks: Task[],
  view: View,
  today: string,
  order: SortOrder,
): TaskGroup[] {
  const roots = tasks.filter(isRoot);
  const open = sortTasks(roots.filter(isOpen), order);
  const overdue = open.filter((t) => isOverdue(t, today));
  let groups: TaskGroup[] = [];

  if (view === "overdue") {
    groups = [{ id: "overdue", title: "Overdue", tasks: overdue, tone: "alert" }];
  } else if (view === "today") {
    const doneToday = roots.filter(
      (t) => !isOpen(t) && t.completedAt !== null && localDateString(t.completedAt) === today,
    );
    groups = [
      { id: "overdue", title: "Overdue", tasks: overdue, tone: "alert" },
      {
        id: "today",
        title: "Due today",
        tasks: byTimeOfDay(open.filter((t) => t.dueDate === today)),
      },
      { id: "done-today", title: "Done today", tasks: doneToday },
    ];
  } else if (view === "week") {
    groups = [{ id: "overdue", title: "Overdue", tasks: overdue, tone: "alert" }];
    for (let day = 0; day <= 6; day++) {
      const date = dateAfter(day, today);
      groups.push({
        id: date,
        title: dayHeading(date, today),
        tasks: byTimeOfDay(open.filter((t) => t.dueDate === date)),
      });
    }
  } else if (view === "all") {
    const week = dateAfter(6, today);
    groups = [
      { id: "overdue", title: "Overdue", tasks: overdue, tone: "alert" },
      { id: "today", title: "Today", tasks: byTimeOfDay(open.filter((t) => t.dueDate === today)) },
      {
        id: "upcoming",
        title: "Next 7 days",
        tasks: open.filter((t) => t.dueDate !== null && t.dueDate > today && t.dueDate <= week),
      },
      {
        id: "later",
        title: "Later",
        tasks: open.filter((t) => t.dueDate !== null && t.dueDate > week),
      },
      { id: "no-date", title: "No date", tasks: open.filter((t) => t.dueDate === null) },
    ];
  }
  return groups.filter((g) => g.tasks.length > 0);
}

/** Subtitle under the view title, e.g. "Wednesday, December 16". */
export function longDate(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
