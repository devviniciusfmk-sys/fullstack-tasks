export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";
/** How a task repeats after it is marked done: "none" means it does not repeat. */
export type RepeatRule = "none" | "daily" | "weekly" | "monthly";
/** A small fixed set of life areas. A short list is easier to scan than free tags. */
export type TaskArea = "work" | "personal" | "health" | "home" | "money" | "learning";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  /** Optional due date as "YYYY-MM-DD" (local calendar date), or null. */
  dueDate: string | null;
  /** Optional time on the due date as "HH:MM" (local, 24h), or null. Needs a dueDate. */
  dueTime: string | null;
  /** Id of the parent task when this is a subtask, or null. One level only. */
  parentId: number | null;
  repeat: RepeatRule;
  /** Life area, or null when the user did not pick one. Suggested, never set on its own. */
  area: TaskArea | null;
  createdAt: string;
  updatedAt: string;
  /**
   * When the task was finished, as an ISO timestamp, or null while it is
   * unfinished. Set when status becomes "done", cleared when it leaves
   * "done". Powers the productivity chart and the Completed view.
   */
  completedAt: string | null;
  /**
   * When the task was moved to the trash, as an ISO timestamp, or null
   * while it is a live task. Trashed tasks are hidden from the list and
   * can be restored or deleted forever from the Trash view.
   */
  deletedAt: string | null;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  parentId?: number | null;
  repeat?: RepeatRule;
  area?: TaskArea | null;
}

export const STATUSES: TaskStatus[] = ["todo", "in_progress", "done"];
export const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

/** Limits enforced by the API (400 otherwise) and by the form (maxlength). */
export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;

export function isStatus(value: unknown): value is TaskStatus {
  return typeof value === "string" && (STATUSES as string[]).includes(value);
}

export function isPriority(value: unknown): value is TaskPriority {
  return typeof value === "string" && (PRIORITIES as string[]).includes(value);
}

export const REPEAT_RULES: RepeatRule[] = ["none", "daily", "weekly", "monthly"];

export function isRepeatRule(value: unknown): value is RepeatRule {
  return typeof value === "string" && (REPEAT_RULES as string[]).includes(value);
}

export const AREAS: TaskArea[] = ["work", "personal", "health", "home", "money", "learning"];

/** A known area, or null (no area). */
export function isArea(value: unknown): value is TaskArea | null {
  return value === null || (typeof value === "string" && (AREAS as string[]).includes(value));
}

/** A valid due date is "YYYY-MM-DD" and a real calendar date, or null (no due date). */
export function isDueDate(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** A valid due time is "HH:MM" on a 24 hour clock, or null (no time). */
export function isDueTime(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}

export interface User {
  id: number;
  email: string;
  /** bcrypt hash. Never sent to the client. */
  passwordHash: string;
  /** Optional display name, shown next to the avatar. Null when unset. */
  displayName: string | null;
  createdAt: string;
}

export interface PublicUser {
  id: number;
  email: string;
  displayName: string | null;
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, displayName: user.displayName };
}
