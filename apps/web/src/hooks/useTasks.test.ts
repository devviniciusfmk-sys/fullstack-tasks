import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../api";
import type { Task } from "../types";
import { useTasks } from "./useTasks";

vi.mock("../api");
const mocked = vi.mocked(api);

function task(id: number, extra: Partial<Task> = {}): Task {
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
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
    completedAt: null,
    deletedAt: null,
    area: null,
    ...extra,
  };
}

// Stable across renders, like the real useCallback in App.
const onAuthLost = vi.fn();

async function setup(tasks: Task[]) {
  mocked.fetchTasks.mockResolvedValue(tasks);
  mocked.fetchTaskStats.mockResolvedValue({ days: [], streak: 0 } as never);
  const hook = renderHook(() => useTasks(true, onAuthLost));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

describe("useTasks", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps the error banner when a create fails and the list reloads", async () => {
    const { result } = await setup([task(1)]);
    mocked.createTask.mockRejectedValue(new Error("Server is down"));

    let saved = true;
    await act(async () => {
      saved = await result.current.create({
        title: "New",
        description: "",
        priority: "medium",
        dueDate: null,
        dueTime: null,
        repeat: "none",
        area: null,
      });
    });

    expect(saved).toBe(false);
    await waitFor(() => expect(mocked.fetchTasks).toHaveBeenCalledTimes(2));
    expect(result.current.error).toBe("Server is down");
  });

  it("puts a task back when finishing it fails and the reload fails too", async () => {
    const { result } = await setup([task(1)]);
    mocked.updateTask.mockRejectedValue(new Error("Offline"));
    mocked.fetchTasks.mockRejectedValue(new Error("Offline"));

    await act(async () => {
      await result.current.toggleDone(result.current.tasks[0]);
    });

    expect(result.current.tasks[0].status).toBe("todo");
    expect(result.current.error).not.toBe("");
  });

  it("empties the trash with one purge per tree", async () => {
    const parent = task(1, { deletedAt: "2026-12-16T11:00:00.000Z" });
    const child = task(2, { parentId: 1, deletedAt: "2026-12-16T11:00:00.000Z" });
    const orphan = task(3, { parentId: 9, deletedAt: "2026-12-16T11:00:00.000Z" });
    const { result } = await setup([]);
    mocked.fetchTrash.mockResolvedValue([parent, child, orphan]);
    mocked.purgeTask.mockResolvedValue(undefined as never);

    await act(async () => {
      await result.current.loadTrash();
    });
    mocked.fetchTrash.mockResolvedValue([]);
    await act(async () => {
      await result.current.emptyTrash();
    });

    expect(mocked.purgeTask.mock.calls.map(([id]) => id)).toEqual([1, 3]);
    expect(result.current.trash).toEqual([]);
    expect(result.current.error).toBe("");
  });
});
