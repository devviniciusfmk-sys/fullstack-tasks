export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";
export type RepeatRule = "none" | "daily" | "weekly" | "monthly";
export type TaskArea = "work" | "personal" | "health" | "home" | "money" | "learning";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  /** Time on the due date, "HH:MM" on a 24 hour clock, or null. Only set with a dueDate. */
  dueTime: string | null;
  parentId: number | null;
  repeat: RepeatRule;
  /** Life area the user picked, or null. */
  area: TaskArea | null;
  createdAt: string;
  updatedAt: string;
  /** When the task was finished (ISO timestamp), or null while unfinished. */
  completedAt: string | null;
  /** When the task was moved to the trash (ISO timestamp), or null while live. */
  deletedAt: string | null;
}

/** One day of completions for the productivity chart. */
export interface DayCount {
  date: string;
  completed: number;
}

export interface ProductivityStats {
  days: DayCount[];
  /** Consecutive days with at least one completion. */
  streak: number;
  totalCompleted: number;
}

/** The logged-in user's public profile. */
export interface PublicUser {
  id: number;
  email: string;
  displayName: string | null;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const REPEAT_LABELS: Record<RepeatRule, string> = {
  none: "Does not repeat",
  daily: "Repeats daily",
  weekly: "Repeats weekly",
  monthly: "Repeats monthly",
};

export const AREAS: TaskArea[] = ["work", "personal", "health", "home", "money", "learning"];

export const AREA_LABELS: Record<TaskArea, string> = {
  work: "Work",
  personal: "Personal",
  health: "Health",
  home: "Home",
  money: "Money",
  learning: "Learning",
};
