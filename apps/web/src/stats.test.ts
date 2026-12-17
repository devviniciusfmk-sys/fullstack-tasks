import { describe, expect, it } from "vitest";
import { sortTasks } from "./sortTasks";
import { computeStats } from "./stats";
import type { Task } from "./types";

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

describe("computeStats", () => {
  it("counts total, done, overdue and due today, and the completion percent", () => {
    const stats = computeStats(
      [
        task({ id: 1, status: "done" }),
        task({ id: 2, dueDate: "2026-12-09" }),
        task({ id: 3, dueDate: "2026-12-10" }),
        task({ id: 4, dueDate: "2026-12-20" }),
      ],
      "2026-12-10",
    );
    expect(stats).toEqual({
      total: 4,
      done: 1,
      open: 3,
      overdue: 1,
      dueToday: 1,
      nextUp: 3,
      completionPct: 25,
    });
  });

  it("reports zeros for an empty list", () => {
    expect(computeStats([], "2026-12-10")).toEqual({
      total: 0,
      done: 0,
      open: 0,
      overdue: 0,
      dueToday: 0,
      nextUp: 0,
      completionPct: 0,
    });
  });
});

describe("sortTasks", () => {
  it("sorts by priority, then in progress, then oldest", () => {
    const sorted = sortTasks(
      [
        task({ id: 1, priority: "low", createdAt: "2026-12-10T08:00:00.000Z" }),
        task({ id: 2, priority: "high", createdAt: "2026-12-10T09:00:00.000Z" }),
        task({
          id: 3,
          priority: "high",
          status: "in_progress",
          createdAt: "2026-12-10T10:00:00.000Z",
        }),
      ],
      "priority",
    );
    expect(sorted.map((t) => t.id)).toEqual([3, 2, 1]);
  });

  it("sorts by due date, undated tasks last", () => {
    const sorted = sortTasks(
      [
        task({ id: 1, dueDate: null }),
        task({ id: 2, dueDate: "2026-12-20" }),
        task({ id: 3, dueDate: "2026-12-09" }),
      ],
      "dueDate",
    );
    expect(sorted.map((t) => t.id)).toEqual([3, 2, 1]);
  });

  it("sorts newest first", () => {
    const sorted = sortTasks(
      [
        task({ id: 1, createdAt: "2026-12-10T08:00:00.000Z" }),
        task({ id: 2, createdAt: "2026-12-10T10:00:00.000Z" }),
      ],
      "newest",
    );
    expect(sorted.map((t) => t.id)).toEqual([2, 1]);
  });
});
