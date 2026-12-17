import { describe, expect, it } from "vitest";
import { pickNextTask, type RankedTask } from "./nextTask";

interface Task extends RankedTask {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  parentId: number | null;
  repeat: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
}

function task(overrides: Partial<Task> & { id: number }): Task {
  return {
    title: `Task ${overrides.id}`,
    description: null,
    status: "todo",
    priority: "medium",
    dueDate: null,
    parentId: null,
    repeat: "none",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    ...overrides,
  };
}

describe("pickNextTask", () => {
  it("high priority beats medium priority", () => {
    const result = pickNextTask([
      task({ id: 1, priority: "medium", createdAt: "2026-12-10T08:00:00.000Z" }),
      task({ id: 2, priority: "high", createdAt: "2026-12-10T09:00:00.000Z" }),
    ]);
    expect(result?.task.id).toBe(2);
    expect(result?.reason).toBe("Highest priority unfinished task");
  });

  it("the oldest task wins when priority is tied", () => {
    const result = pickNextTask([
      task({ id: 1, priority: "medium", createdAt: "2026-12-10T09:00:00.000Z" }),
      task({ id: 2, priority: "medium", createdAt: "2026-12-10T08:00:00.000Z" }),
    ]);
    expect(result?.task.id).toBe(2);
    expect(result?.reason).toBe("Medium priority and the oldest unfinished task");
  });

  it("says priority alone decided it when the winner is alone at its priority", () => {
    // This is the case the old reason logic got wrong: the winner was always
    // the oldest of its priority group, so the "highest priority" branch
    // could never run. A single high task among low ones must hit it.
    const result = pickNextTask([
      task({ id: 1, priority: "low", createdAt: "2026-12-10T08:00:00.000Z" }),
      task({ id: 2, priority: "high", createdAt: "2026-12-10T09:00:00.000Z" }),
    ]);
    expect(result?.task.id).toBe(2);
    expect(result?.reason).toBe("Highest priority unfinished task");
  });

  it("an in progress task beats a todo task at the same priority", () => {
    const result = pickNextTask([
      task({ id: 1, priority: "high", status: "todo", createdAt: "2026-12-10T08:00:00.000Z" }),
      task({
        id: 2,
        priority: "high",
        status: "in_progress",
        createdAt: "2026-12-10T09:00:00.000Z",
      }),
    ]);
    expect(result?.task.id).toBe(2);
    expect(result?.reason).toBe("Already in progress, finish it first");
  });

  it("ignores done tasks, even a high priority one", () => {
    const result = pickNextTask([
      task({ id: 1, priority: "high", status: "done", createdAt: "2026-12-10T08:00:00.000Z" }),
      task({ id: 2, priority: "low", status: "todo", createdAt: "2026-12-10T09:00:00.000Z" }),
    ]);
    expect(result?.task.id).toBe(2);
    expect(result?.reason).toBe("Highest priority unfinished task");
  });

  it("returns null when every task is done", () => {
    const result = pickNextTask([
      task({ id: 1, priority: "high", status: "done" }),
      task({ id: 2, priority: "low", status: "done" }),
    ]);
    expect(result).toBeNull();
  });

  it("returns null for an empty list", () => {
    expect(pickNextTask([])).toBeNull();
  });
});
