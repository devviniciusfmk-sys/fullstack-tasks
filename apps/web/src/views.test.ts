import { describe, expect, it } from "vitest";
import type { Task } from "./types";
import { groupTasks, viewCounts } from "./views";

const TODAY = "2026-12-16";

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
    createdAt: `2026-12-0${(id % 9) + 1}T10:00:00.000Z`,
    updatedAt: "2026-12-10T10:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
    ...overrides,
  };
}

const tasks: Task[] = [
  task(1, { dueDate: "2026-12-15" }), // overdue
  task(2, { dueDate: TODAY, priority: "high" }),
  task(3, { dueDate: "2026-12-18" }), // in 2 days
  task(4, { dueDate: "2027-01-20" }), // later
  task(5), // no date
  task(6, { status: "done", completedAt: `${TODAY}T12:00:00` }),
  task(7, { parentId: 2, dueDate: TODAY }), // subtask, never a group row
];

const titles = (groups: ReturnType<typeof groupTasks>) =>
  groups.map((g) => [g.title, g.tasks.map((t) => t.id)]);

describe("groupTasks", () => {
  it("splits All tasks by due date and leaves done tasks and subtasks out", () => {
    expect(titles(groupTasks(tasks, "all", TODAY, "priority"))).toEqual([
      ["Overdue", [1]],
      ["Today", [2]],
      ["Next 7 days", [3]],
      ["Later", [4]],
      ["No date", [5]],
    ]);
  });

  it("shows overdue, due today and done today in the Today view", () => {
    expect(titles(groupTasks(tasks, "today", TODAY, "priority"))).toEqual([
      ["Overdue", [1]],
      ["Due today", [2]],
      ["Done today", [6]],
    ]);
  });

  it("groups the next 7 days by day and skips empty days", () => {
    expect(titles(groupTasks(tasks, "week", TODAY, "priority"))).toEqual([
      ["Overdue", [1]],
      ["Today", [2]],
      ["Fri, Dec 18", [3]],
    ]);
  });

  it("orders a day by the clock in every view and sort, untimed tasks last", () => {
    const day = [
      task(20, { dueDate: TODAY, priority: "high" }),
      task(21, { dueDate: TODAY, dueTime: "15:00", priority: "low" }),
      task(22, { dueDate: TODAY, dueTime: "08:00", priority: "medium" }),
    ];
    for (const view of ["today", "week", "all"] as const) {
      for (const order of ["priority", "dueDate", "newest"] as const) {
        const group = groupTasks(day, view, TODAY, order).find((g) => g.title.includes("oday"));
        expect(group?.tasks.map((t) => t.id)).toEqual([22, 21, 20]);
      }
    }
  });

  it("marks the overdue group so it can be shown in red", () => {
    const [overdue] = groupTasks(tasks, "overdue", TODAY, "priority");
    expect(overdue.tone).toBe("alert");
  });
});

describe("viewCounts", () => {
  it("counts open top-level tasks per view", () => {
    expect(viewCounts(tasks, TODAY)).toEqual({
      all: 5,
      today: 2,
      week: 3,
      overdue: 1,
      completed: 1,
      trash: 0,
    });
  });
});
