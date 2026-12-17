import type { TaskInput } from "./types.js";

/** Starter tasks, so the app is not empty on first run. */
export const seedTasks: TaskInput[] = [
  {
    title: "Finish the NextUp README",
    description: "Explain what the app does, how to run it, and what is still missing.",
    status: "in_progress",
    priority: "high",
  },
  {
    title: "Add a task from the frontend",
    description: "Use the form on the homepage and check it appears in the list.",
    status: "todo",
    priority: "medium",
  },
  {
    title: "Try the filters",
    description: "Filter by status and priority, then mark a task as done.",
    status: "todo",
    priority: "low",
  },
];

/** The shared demo account. Anyone can open it from the login screen, so
 *  nothing private should ever go in it. */
export const DEMO_EMAIL = "demo@fullstack-tasks.app";

/**
 * Five example tasks for the demo account, with due dates relative to today
 * so the demo always shows one overdue, one due today, one in progress and
 * one already done. Built by a function (not a constant) for that reason.
 * Deliberately generic: the demo is public, so nothing in it may reveal
 * anything about the owner. `today` is the client's local date
 * ("YYYY-MM-DD") — the server's UTC date would put the "due today" task
 * on tomorrow after 21:00 in America/Sao_Paulo.
 */
export function demoTasks(today = new Date().toISOString().slice(0, 10)): TaskInput[] {
  const day = (offset: number): string => {
    const [year, month, date] = today.split("-").map(Number);
    const d = new Date(Date.UTC(year, month - 1, date + offset));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };
  return [
    {
      title: "Plan the weekly grocery run",
      description: "Check the fridge first, then make the list for Saturday.",
      status: "in_progress",
      priority: "high",
      dueDate: day(0),
      area: "home",
    },
    {
      title: "Finish the portfolio README",
      description: "Add the live demo link and the screenshot, then push.",
      status: "todo",
      priority: "high",
      dueDate: day(-1),
      area: "work",
    },
    {
      title: "Book the dentist appointment",
      description: "Call in the morning — the last checkup was six months ago.",
      status: "todo",
      priority: "medium",
      dueDate: day(1),
      dueTime: "09:30",
      area: "health",
    },
    {
      title: "Read chapter 4 of the TypeScript book",
      description: "Generics, with the exercises at the end of the chapter.",
      status: "todo",
      priority: "low",
      dueDate: day(3),
      area: "learning",
    },
    {
      title: "Water the plants",
      description: "Balcony and kitchen window, a little for each.",
      status: "done",
      priority: "medium",
      dueDate: day(-2),
      area: "home",
    },
  ];
}
