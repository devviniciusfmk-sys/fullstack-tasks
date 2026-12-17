import { describe, expect, it } from "vitest";
import type { Task } from "./types";
import { weekColumns, weekRange } from "./weekGrid";

const TODAY = "2026-12-17";

function task(id: number, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: `Task ${id}`,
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

describe("weekColumns", () => {
  const tasks = [
    task(1, { dueDate: TODAY, priority: "low" }),
    task(2, { dueDate: TODAY, priority: "high" }),
    task(3, { dueDate: "2026-12-19" }),
    task(4, { dueDate: "2026-12-19", status: "done" }), // done: hidden
    task(5, { dueDate: "2026-12-19", parentId: 3 }), // subtask: hidden
    task(6, { dueDate: "2026-12-24" }), // day 8: next page
    task(7), // no date: never in the grid
  ];

  it("makes seven days from the start, with open top-level tasks by priority", () => {
    const cols = weekColumns(tasks, TODAY, TODAY);
    expect(cols.map((c) => c.date)).toEqual([
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
    ]);
    expect(cols[0]).toMatchObject({ weekday: "Thu", day: "17", isToday: true });
    expect(cols[0].tasks.map((t) => t.id)).toEqual([2, 1]);
    expect(cols[2].tasks.map((t) => t.id)).toEqual([3]);
    expect(cols.flatMap((c) => c.tasks).map((t) => t.id)).not.toContain(6);
  });

  it("puts timed tasks first in a day, by the clock", () => {
    const [today] = weekColumns(
      [
        task(1, { dueDate: TODAY, priority: "high" }),
        task(2, { dueDate: TODAY, dueTime: "16:00", priority: "low" }),
        task(3, { dueDate: TODAY, dueTime: "09:30" }),
      ],
      TODAY,
      TODAY,
    );
    expect(today.tasks.map((t) => t.id)).toEqual([3, 2, 1]);
  });

  it("pages to the next week", () => {
    const cols = weekColumns(tasks, "2026-12-24", TODAY);
    expect(cols[0].tasks.map((t) => t.id)).toEqual([6]);
    expect(cols.some((c) => c.isToday)).toBe(false);
  });
});

describe("weekRange", () => {
  it("reads like a calendar heading", () => {
    expect(weekRange("2026-12-17")).toBe("Dec 17 – 23");
    expect(weekRange("2026-12-28")).toBe("Dec 28 – Jan 3");
  });
});
