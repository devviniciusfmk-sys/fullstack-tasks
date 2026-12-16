import type { Task, TaskPriority } from "./types";

export type SortOrder = "priority" | "dueDate" | "newest";

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Sorts a task list for display. "priority" keeps the next-task rule
 * (highest priority first, in progress first, oldest first); "dueDate"
 * puts the most urgent due date first, tasks without a date last;
 * "newest" shows the most recently created first.
 */
export function sortTasks(tasks: Task[], order: SortOrder): Task[] {
  const sorted = [...tasks];
  if (order === "newest") {
    return sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  if (order === "dueDate") {
    return sorted.sort((a, b) => {
      if (a.dueDate === null && b.dueDate === null) return 0;
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });
  }
  return sorted.sort((a, b) => {
    const byPriority = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (byPriority !== 0) return byPriority;
    if (a.status === "in_progress" && b.status !== "in_progress") return -1;
    if (b.status === "in_progress" && a.status !== "in_progress") return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
