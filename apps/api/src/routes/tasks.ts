import { type Request, type Response, Router } from "express";
import type { AuthedRequest } from "../auth.js";
import { isValidTimeZone } from "../productivity.js";
import { advanceDueDate } from "../repeat.js";
import { seedTasks } from "../seed-data.js";
import { DUE_TIME_NEEDS_DATE, TaskInputError, type TaskStore } from "../store.js";
import {
  AREAS,
  DESCRIPTION_MAX_LENGTH,
  isArea,
  isDueDate,
  isDueTime,
  isPriority,
  isRepeatRule,
  isStatus,
  type Task,
  type TaskInput,
  TITLE_MAX_LENGTH,
} from "../types.js";

const DUE_TIME_ERROR = "dueTime must be a time like 14:30, or null.";
const AREA_ERROR = `area must be one of ${AREAS.join(", ")}, or null.`;

function parseParentId(value: unknown): { parentId?: number | null; error?: string } {
  if (value === undefined) return {};
  if (value === null) return { parentId: null };
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return { parentId: value };
  return { error: "parentId must be a task id, or null." };
}

function parseId(req: Request): number | null {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function checkLengths(
  title: string | undefined,
  description: string | null | undefined,
): string | null {
  if (title !== undefined && title.length > TITLE_MAX_LENGTH) {
    return `title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }
  if (
    description !== undefined &&
    description !== null &&
    description.length > DESCRIPTION_MAX_LENGTH
  ) {
    return `description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

function parseInput(body: unknown): { input?: TaskInput; error?: string } {
  if (typeof body !== "object" || body === null)
    return { error: "Request body must be a JSON object." };
  const b = body as Record<string, unknown>;
  if (typeof b.title !== "string" || b.title.trim() === "") {
    return { error: "title is required." };
  }
  const lengthError = checkLengths(b.title.trim(), b.description as string | null | undefined);
  if (lengthError) return { error: lengthError };
  if (b.status !== undefined && !isStatus(b.status)) {
    return { error: "status must be todo, in_progress or done." };
  }
  if (b.priority !== undefined && !isPriority(b.priority)) {
    return { error: "priority must be low, medium or high." };
  }
  if (b.description !== undefined && b.description !== null && typeof b.description !== "string") {
    return { error: "description must be a string." };
  }
  if (b.dueDate !== undefined && !isDueDate(b.dueDate)) {
    return { error: "dueDate must be a date like 2026-12-31, or null." };
  }
  if (b.dueTime !== undefined && !isDueTime(b.dueTime)) return { error: DUE_TIME_ERROR };
  if (b.dueTime && !b.dueDate) return { error: DUE_TIME_NEEDS_DATE };
  const { parentId, error: parentError } = parseParentId(b.parentId);
  if (parentError) return { error: parentError };
  if (b.repeat !== undefined && !isRepeatRule(b.repeat)) {
    return { error: "repeat must be none, daily, weekly or monthly." };
  }
  if (b.area !== undefined && !isArea(b.area)) return { error: AREA_ERROR };
  return {
    input: {
      title: b.title.trim(),
      description: (b.description as string | null) ?? null,
      status: b.status as TaskInput["status"],
      priority: b.priority as TaskInput["priority"],
      dueDate: (b.dueDate as string | null) ?? null,
      dueTime: (b.dueTime as string | null) ?? null,
      parentId,
      repeat: b.repeat as TaskInput["repeat"],
      area: (b.area as TaskInput["area"]) ?? null,
    },
  };
}

function parsePatch(body: unknown): { input?: Partial<TaskInput>; error?: string } {
  if (typeof body !== "object" || body === null)
    return { error: "Request body must be a JSON object." };
  const b = body as Record<string, unknown>;
  const input: Partial<TaskInput> = {};
  if (b.title !== undefined) {
    if (typeof b.title !== "string" || b.title.trim() === "")
      return { error: "title must not be empty." };
    input.title = b.title.trim();
  }
  if (b.description !== undefined) {
    if (b.description !== null && typeof b.description !== "string") {
      return { error: "description must be a string." };
    }
    input.description = b.description as string | null;
  }
  const lengthError = checkLengths(input.title, input.description);
  if (lengthError) return { error: lengthError };
  if (b.status !== undefined) {
    if (!isStatus(b.status)) return { error: "status must be todo, in_progress or done." };
    input.status = b.status;
  }
  if (b.priority !== undefined) {
    if (!isPriority(b.priority)) return { error: "priority must be low, medium or high." };
    input.priority = b.priority;
  }
  if (b.dueDate !== undefined) {
    if (!isDueDate(b.dueDate)) return { error: "dueDate must be a date like 2026-12-31, or null." };
    input.dueDate = b.dueDate;
  }
  if (b.dueTime !== undefined) {
    if (!isDueTime(b.dueTime)) return { error: DUE_TIME_ERROR };
    if (b.dueTime !== null && b.dueDate === null) return { error: DUE_TIME_NEEDS_DATE };
    input.dueTime = b.dueTime;
  }
  if (b.parentId !== undefined) {
    const { parentId, error: parentError } = parseParentId(b.parentId);
    if (parentError) return { error: parentError };
    input.parentId = parentId;
  }
  if (b.repeat !== undefined) {
    if (!isRepeatRule(b.repeat)) return { error: "repeat must be none, daily, weekly or monthly." };
    input.repeat = b.repeat;
  }
  if (b.area !== undefined) {
    if (!isArea(b.area)) return { error: AREA_ERROR };
    input.area = b.area;
  }
  return { input };
}

export function tasksRouter(store: TaskStore): Router {
  const router = Router();

  // Every route here runs behind requireAuth (see app.ts), so req.userId is set.
  const userId = (req: Request): number => (req as AuthedRequest).userId;

  router.get("/", async (req: Request, res: Response) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const priority = typeof req.query.priority === "string" ? req.query.priority : undefined;
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    if (status !== undefined && !isStatus(status)) {
      res.status(400).json({ error: "status must be todo, in_progress or done." });
      return;
    }
    if (priority !== undefined && !isPriority(priority)) {
      res.status(400).json({ error: "priority must be low, medium or high." });
      return;
    }
    const tasks = await store.list(userId(req), { status, priority, q });
    res.json(tasks);
  });

  // Productivity stats: completions per day for the last `days` days
  // (default 14, 1–90), plus the current streak and the all-time total.
  // The client sends its local `today` (YYYY-MM-DD) and `tz` (IANA name)
  // so the chart ends on the user's day, not the server's UTC day.
  // Registered before "/:id" so "stats" is not read as a task id.
  router.get("/stats", async (req: Request, res: Response) => {
    const raw = typeof req.query.days === "string" ? Number(req.query.days) : 14;
    const days = Number.isInteger(raw) ? Math.min(90, Math.max(1, raw)) : 14;
    const today = typeof req.query.today === "string" ? req.query.today : undefined;
    if (today !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
      res.status(400).json({ error: "today must be a date like 2026-12-31." });
      return;
    }
    const timeZone = typeof req.query.tz === "string" ? req.query.tz : undefined;
    if (timeZone !== undefined && !isValidTimeZone(timeZone)) {
      res.status(400).json({ error: "tz must be an IANA timezone name." });
      return;
    }
    const stats = await store.stats(userId(req), days, { today, timeZone });
    res.json(stats);
  });

  // Trash: tasks that were deleted but can still be restored. Listed
  // newest first. Also before "/:id", for the same reason.
  router.get("/trash", async (req: Request, res: Response) => {
    res.json(await store.listTrash(userId(req)));
  });

  router.get("/:id", async (req: Request, res: Response) => {
    const id = parseId(req);
    if (id === null) {
      res.status(400).json({ error: "id must be a positive number." });
      return;
    }
    const task = await store.get(userId(req), id);
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    res.json(task);
  });

  router.post("/", async (req: Request, res: Response) => {
    const { input, error } = parseInput(req.body);
    if (error || !input) {
      res.status(400).json({ error });
      return;
    }
    if (input.parentId !== undefined && input.parentId !== null) {
      const parent = await store.get(userId(req), input.parentId);
      if (!parent || parent.parentId !== null) {
        res.status(400).json({ error: "parentId must be one of your top-level tasks." });
        return;
      }
    }
    const task = await store.create(userId(req), input);
    res.status(201).json(task);
  });

  // Loads the starter tasks into the logged-in account, but only when the
  // list is empty. Powers the "Load example tasks" button in the empty state.
  router.post("/seed", async (req: Request, res: Response) => {
    await store.seedIfEmpty(userId(req), seedTasks);
    const tasks = await store.list(userId(req), {});
    res.status(201).json(tasks);
  });

  router.patch("/:id", async (req: Request, res: Response) => {
    const id = parseId(req);
    if (id === null) {
      res.status(400).json({ error: "id must be a positive number." });
      return;
    }
    const { input, error } = parsePatch(req.body);
    if (error || !input) {
      res.status(400).json({ error });
      return;
    }
    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === id) {
        res.status(400).json({ error: "A task cannot be its own parent." });
        return;
      }
      const parent = await store.get(userId(req), input.parentId);
      if (!parent || parent.parentId !== null) {
        res.status(400).json({ error: "parentId must be one of your top-level tasks." });
        return;
      }
    }
    const before = await store.get(userId(req), id);
    let task: Task | null;
    try {
      // The store checks "a time needs a date" against the saved task, inside
      // its own lock, so a "clear the date" that lands first is seen.
      task = await store.update(userId(req), id, input);
    } catch (error) {
      if (!(error instanceof TaskInputError)) throw error;
      res.status(400).json({ error: error.message });
      return;
    }
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    // Repeating task: when it is marked done, the next occurrence is born
    // with the due date advanced, and the finished one stays done.
    if (
      before &&
      before.status !== "done" &&
      task.status === "done" &&
      task.repeat !== "none" &&
      task.dueDate
    ) {
      const nextDue = advanceDueDate(task.dueDate, task.repeat);
      if (nextDue) {
        await store.create(userId(req), {
          title: task.title,
          description: task.description,
          status: "todo",
          priority: task.priority,
          dueDate: nextDue,
          dueTime: task.dueTime,
          parentId: task.parentId,
          repeat: task.repeat,
          area: task.area,
        });
      }
    }
    res.json(task);
  });

  router.delete("/:id", async (req: Request, res: Response) => {
    const id = parseId(req);
    if (id === null) {
      res.status(400).json({ error: "id must be a positive number." });
      return;
    }
    // Soft delete: the task moves to the trash (see /trash) and can be
    // restored. Only "Delete forever" removes the row for good.
    const removed = await store.remove(userId(req), id);
    if (!removed) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    res.status(204).send();
  });

  router.post("/:id/restore", async (req: Request, res: Response) => {
    const id = parseId(req);
    if (id === null) {
      res.status(400).json({ error: "id must be a positive number." });
      return;
    }
    const restored = await store.restore(userId(req), id);
    if (!restored) {
      res.status(404).json({ error: "Task not found in the trash." });
      return;
    }
    const task = await store.get(userId(req), id);
    res.json(task);
  });

  router.delete("/:id/permanent", async (req: Request, res: Response) => {
    const id = parseId(req);
    if (id === null) {
      res.status(400).json({ error: "id must be a positive number." });
      return;
    }
    const purged = await store.purge(userId(req), id);
    if (!purged) {
      res.status(404).json({ error: "Task not found in the trash." });
      return;
    }
    res.status(204).send();
  });

  return router;
}
