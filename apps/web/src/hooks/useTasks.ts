import { useCallback, useEffect, useRef, useState } from "react";
import {
  createTask,
  deleteTask,
  fetchTaskStats,
  fetchTasks,
  fetchTrash,
  purgeTask,
  restoreTask,
  seedExampleTasks,
  updateTask,
} from "../api";
import type { TaskEditInput } from "../components/TaskList";
import type {
  ProductivityStats,
  RepeatRule,
  Task,
  TaskArea,
  TaskPriority,
  TaskStatus,
} from "../types";
import { completedRoots } from "../views";

export interface NewTaskInput {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  dueTime: string | null;
  repeat: RepeatRule;
  area: TaskArea | null;
}

export interface UndoState {
  rootIds: number[];
  label: string;
}

function isAuthError(err: unknown): boolean {
  return err instanceof Error && err.message.startsWith("Please log in");
}

function message(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

/**
 * Everything the workspace needs about tasks: the list, the 14-day stats,
 * the trash, and every change the user can make. Each change goes to the
 * API first and then reloads, so the screen always shows what the server
 * has. `onAuthLost` runs when the token is no longer valid.
 */
export function useTasks(enabled: boolean, onAuthLost: () => void) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [productivity, setProductivity] = useState<ProductivityStats | null>(null);
  const [trash, setTrash] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [undo, setUndo] = useState<UndoState | null>(null);
  const undoTimer = useRef<number | null>(null);

  /** `keepError` keeps a banner from a failed change visible while the list reloads. */
  const load = useCallback(
    async (keepError = false) => {
      if (!enabled) return;
      if (!keepError) setError("");
      try {
        // One fetch for all tasks: views, groups and sorting happen in the
        // browser, so subtasks always stay next to their parent.
        setTasks(await fetchTasks());
        // The chart is a bonus: if its fetch fails, the list still works.
        setProductivity(await fetchTaskStats().catch(() => null));
      } catch (err) {
        if (isAuthError(err)) {
          onAuthLost();
          return;
        }
        setError(message(err, "Could not load tasks."));
      } finally {
        setLoading(false);
      }
    },
    [enabled, onAuthLost],
  );

  useEffect(() => {
    if (enabled) {
      setLoading(true);
      void load();
    } else {
      setTasks([]);
      setProductivity(null);
      setUndo(null);
    }
  }, [enabled, load]);

  useEffect(
    () => () => {
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    },
    [],
  );

  /**
   * Runs one change, reloads, and turns a failure into the error banner.
   * Resolves to true only when the server accepted the change, so callers
   * (like the composer) can keep what the user typed when it fails.
   */
  const run = useCallback(
    async (action: () => Promise<unknown>, fallback: string): Promise<boolean> => {
      try {
        await action();
      } catch (err) {
        setError(message(err, fallback));
        // Settle any optimistic change with what the server has.
        void load(true);
        return false;
      }
      await load();
      return true;
    },
    [load],
  );

  /**
   * Status changes are optimistic: the checkbox flips right away and the
   * server answer (or the reload after an error) settles the real state.
   */
  const changeStatus = useCallback(
    async (task: Task, status: TaskStatus) => {
      const completedAt = status === "done" ? new Date().toISOString() : null;
      const patch = (from: Task) => (t: Task) => (t.id === from.id ? from : t);
      setTasks((current) => current.map(patch({ ...task, status, completedAt })));
      const ok = await run(() => updateTask(task.id, { status }), "Could not update the task.");
      // If the server (or the network) said no, put back the last state we
      // know it has, even when the reload fails too.
      if (!ok) setTasks((current) => current.map(patch(task)));
      return ok;
    },
    [run],
  );

  const showUndo = useCallback((rootIds: number[], label: string) => {
    if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    setUndo({ rootIds, label });
    undoTimer.current = window.setTimeout(() => setUndo(null), 5000);
  }, []);

  const loadTrash = useCallback(async () => {
    try {
      setTrash(await fetchTrash());
    } catch (err) {
      setError(message(err, "Could not load the trash."));
    }
  }, []);

  return {
    tasks,
    productivity,
    trash,
    loading,
    error,
    undo,
    dismissError: () => setError(""),
    loadTrash,

    create: (input: NewTaskInput) => run(() => createTask(input), "Could not create the task."),

    setStatus: (task: Task, status: TaskStatus) => changeStatus(task, status),

    toggleDone: (task: Task) => changeStatus(task, task.status === "done" ? "todo" : "done"),

    edit: (task: Task, input: TaskEditInput) =>
      run(() => updateTask(task.id, input), "Could not update the task."),

    addSubtask: (parent: Task, title: string) =>
      run(
        () => createTask({ title, priority: parent.priority, parentId: parent.id }),
        "Could not add the subtask.",
      ),

    loadExamples: () => run(seedExampleTasks, "Could not load example tasks."),

    remove: (task: Task) =>
      run(async () => {
        await deleteTask(task.id);
        showUndo([task.id], `Deleted "${task.title}"`);
      }, "Could not delete the task."),

    undoDelete: async () => {
      if (!undo) return;
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
      const { rootIds } = undo;
      setUndo(null);
      // Restore brings the task (and its subtasks) back from the trash with
      // the same ids: nothing is re-created, nothing is lost.
      await run(() => Promise.all(rootIds.map(restoreTask)), "Could not undo the delete.");
    },

    clearCompleted: () =>
      run(async () => {
        // Deleting a done parent also deletes its subtasks, so only delete
        // each done root once; the undo restores those roots.
        const doneRoots = completedRoots(tasks);
        await Promise.all(doneRoots.map((t) => deleteTask(t.id)));
        const n = doneRoots.length;
        showUndo(
          doneRoots.map((t) => t.id),
          `Cleared ${n} completed ${n === 1 ? "task" : "tasks"}`,
        );
      }, "Could not clear completed tasks."),

    restore: (task: Task) =>
      run(async () => {
        await restoreTask(task.id);
        await loadTrash();
      }, "Could not restore the task."),

    purge: (task: Task) =>
      run(async () => {
        await purgeTask(task.id);
        await loadTrash();
      }, "Could not delete the task."),

    emptyTrash: () =>
      run(async () => {
        // Purging a parent also purges its subtasks, so only purge the top of
        // each tree. allSettled + reload keeps the screen right even when
        // one delete fails halfway.
        const inTrash = new Set(trash.map((t) => t.id));
        const tops = trash.filter((t) => t.parentId === null || !inTrash.has(t.parentId));
        const results = await Promise.allSettled(tops.map((t) => purgeTask(t.id)));
        await loadTrash();
        const failed = results.find((r) => r.status === "rejected");
        if (failed) throw failed.reason;
      }, "Could not empty the trash."),
  };
}

export type TasksApi = ReturnType<typeof useTasks>;
