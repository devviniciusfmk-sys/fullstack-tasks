import type { Task } from "./types";

/** Today's date as "YYYY-MM-DD" in local time. */
export function todayString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Local "YYYY-MM-DD" for an ISO timestamp, e.g. a completedAt value.
 *  Slicing the timestamp would give the UTC date, which is tomorrow
 *  after 21:00 in America/Sao_Paulo. */
export function localDateString(iso: string): string {
  return todayString(new Date(iso));
}

function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

/** True when the task is unfinished and its due date is before today. */
export function isOverdue(task: Task, today = todayString()): boolean {
  return task.status !== "done" && task.dueDate !== null && task.dueDate < today;
}

/** True when the task is unfinished and due today. */
export function isDueToday(task: Task, today = todayString()): boolean {
  return task.status !== "done" && task.dueDate === today;
}

/** True when the task is unfinished and due within the next `days` days (including today). */
export function isDueWithinDays(task: Task, days: number, today = todayString()): boolean {
  if (task.status === "done" || task.dueDate === null) return false;
  const diff = daysBetween(today, task.dueDate);
  return diff >= 0 && diff <= days;
}

/** "2026-12-10" + 7 days -> "2026-12-17". Handles month and year rollover. */
export function dateAfter(days: number, from = todayString()): string {
  const [year, month, day] = from.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** "14:30" -> "2:30 PM" in en-US, "14:30" in pt-BR: the reader's own clock style. */
export function formatDueTime(dueTime: string, locale?: string): string {
  const [hours, minutes] = dueTime.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return dueTime;
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

/** Short human label for a due date, e.g. "Due today · 2:30 PM", "Overdue by 2 days", "Dec 31". */
export function dueDateLabel(task: Task, today = todayString(), locale?: string): string | null {
  const label = dayLabel(task, today);
  if (!label || !task.dueTime) return label;
  return `${label} · ${formatDueTime(task.dueTime, locale)}`;
}

function dayLabel(task: Task, today: string): string | null {
  if (!task.dueDate) return null;
  if (task.status === "done") return formatDueDate(task.dueDate);
  const diff = daysBetween(today, task.dueDate);
  if (diff < 0) return diff === -1 ? "Overdue by 1 day" : `Overdue by ${-diff} days`;
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  return `Due ${formatDueDate(task.dueDate)}`;
}

/** "2026-12-31" -> "Dec 31". Falls back to the raw value when it is not a date. */
export function formatDueDate(dueDate: string): string {
  const [year, month, day] = dueDate.split("-").map(Number);
  if (!year || !month || !day) return dueDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export type DateView = "all" | "today" | "week" | "overdue";

/** Filters tasks to one of the date views (Today / Next 7 days / Overdue). */
export function filterByDateView(tasks: Task[], view: DateView, today = todayString()): Task[] {
  switch (view) {
    case "today":
      return tasks.filter((t) => isDueToday(t, today) || isOverdue(t, today));
    case "week":
      return tasks.filter((t) => isDueWithinDays(t, 6, today) || isOverdue(t, today));
    case "overdue":
      return tasks.filter((t) => isOverdue(t, today));
    default:
      return tasks;
  }
}
