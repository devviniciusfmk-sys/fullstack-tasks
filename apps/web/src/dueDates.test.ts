import { describe, expect, it } from "vitest";
import {
  dateAfter,
  dueDateLabel,
  filterByDateView,
  formatDueDate,
  formatDueTime,
  isDueToday,
  isDueWithinDays,
  isOverdue,
} from "./dueDates";
import type { Task } from "./types";

const TODAY = "2026-12-10";

function task(overrides: Partial<Task> & { id: number }): Task {
  return {
    title: `Task ${overrides.id}`,
    description: null,
    status: "todo",
    priority: "medium",
    dueDate: null,
    dueTime: null,
    parentId: null,
    repeat: "none",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
    ...overrides,
  };
}

describe("due date helpers", () => {
  it("flags overdue and due-today tasks, and ignores done ones", () => {
    expect(isOverdue(task({ id: 1, dueDate: "2026-12-09" }), TODAY)).toBe(true);
    expect(isOverdue(task({ id: 2, dueDate: "2026-12-10" }), TODAY)).toBe(false);
    expect(isOverdue(task({ id: 3, dueDate: "2026-12-09", status: "done" }), TODAY)).toBe(false);
    expect(isOverdue(task({ id: 4, dueDate: null }), TODAY)).toBe(false);
    expect(isDueToday(task({ id: 5, dueDate: "2026-12-10" }), TODAY)).toBe(true);
    expect(isDueToday(task({ id: 6, dueDate: "2026-12-11" }), TODAY)).toBe(false);
  });

  it("finds tasks due within N days", () => {
    expect(isDueWithinDays(task({ id: 1, dueDate: "2026-12-16" }), 6, TODAY)).toBe(true);
    expect(isDueWithinDays(task({ id: 2, dueDate: "2026-12-17" }), 6, TODAY)).toBe(false);
    expect(isDueWithinDays(task({ id: 3, dueDate: "2026-12-09" }), 6, TODAY)).toBe(false);
  });

  it("labels due dates in plain words", () => {
    expect(dueDateLabel(task({ id: 1, dueDate: "2026-12-09" }), TODAY)).toBe("Overdue by 1 day");
    expect(dueDateLabel(task({ id: 2, dueDate: "2026-12-08" }), TODAY)).toBe("Overdue by 2 days");
    expect(dueDateLabel(task({ id: 3, dueDate: "2026-12-10" }), TODAY)).toBe("Due today");
    expect(dueDateLabel(task({ id: 4, dueDate: "2026-12-11" }), TODAY)).toBe("Due tomorrow");
    expect(dueDateLabel(task({ id: 5, dueDate: "2026-12-25" }), TODAY)).toBe("Due Dec 25");
    expect(dueDateLabel(task({ id: 6, dueDate: null }), TODAY)).toBeNull();
    expect(formatDueDate("2026-12-31")).toBe("Dec 31");
  });

  it("adds the time in the reader's clock style", () => {
    const dentist = task({ id: 7, dueDate: "2026-12-10", dueTime: "14:30" });
    expect(dueDateLabel(dentist, TODAY, "en-US")).toBe("Due today · 2:30 PM");
    expect(dueDateLabel(dentist, TODAY, "pt-BR")).toBe("Due today · 14:30");
    expect(formatDueTime("09:05", "en-US")).toBe("9:05 AM");
  });

  it("computes dates after N days, across month and year boundaries", () => {
    expect(dateAfter(0, TODAY)).toBe("2026-12-10");
    expect(dateAfter(1, TODAY)).toBe("2026-12-11");
    expect(dateAfter(7, TODAY)).toBe("2026-12-17");
    expect(dateAfter(7, "2026-12-28")).toBe("2027-01-04");
    expect(dateAfter(1, "2026-02-28")).toBe("2026-03-01");
  });

  it("filters the Today, Next 7 days and Overdue views", () => {
    const tasks = [
      task({ id: 1, dueDate: "2026-12-09" }),
      task({ id: 2, dueDate: "2026-12-10" }),
      task({ id: 3, dueDate: "2026-12-15" }),
      task({ id: 4, dueDate: "2026-12-20" }),
      task({ id: 5, dueDate: null }),
      task({ id: 6, dueDate: "2026-12-09", status: "done" }),
    ];
    expect(filterByDateView(tasks, "today", TODAY).map((t) => t.id)).toEqual([1, 2]);
    expect(filterByDateView(tasks, "week", TODAY).map((t) => t.id)).toEqual([1, 2, 3]);
    expect(filterByDateView(tasks, "overdue", TODAY).map((t) => t.id)).toEqual([1]);
    expect(filterByDateView(tasks, "all", TODAY)).toHaveLength(6);
  });
});
