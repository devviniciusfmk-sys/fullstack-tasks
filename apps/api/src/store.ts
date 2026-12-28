import type { Pool } from "pg";
import { sharedPool } from "./db.js";
import {
  buildDaySeries,
  computeStreak,
  isValidTimeZone,
  localDateInTimeZone,
  type ProductivityStats,
  type StatsOptions,
} from "./productivity.js";
import type { RepeatRule, Task, TaskArea, TaskInput, TaskPriority, TaskStatus } from "./types.js";

export type { ProductivityStats, StatsOptions } from "./productivity.js";

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  q?: string;
}

/**
 * An edit that breaks a rule only visible against the saved task, like a
 * time on a task whose date is gone. The route answers 400 with the message.
 */
export class TaskInputError extends Error {}

export const DUE_TIME_NEEDS_DATE = "dueTime needs a dueDate.";

/**
 * Tasks are always scoped to one user: every method takes the owner's
 * userId first, so one account can never see another account's tasks.
 */
export interface TaskStore {
  list(userId: number, filters: TaskFilters): Promise<Task[]>;
  get(userId: number, id: number): Promise<Task | null>;
  create(userId: number, input: TaskInput): Promise<Task>;
  update(userId: number, id: number, input: Partial<TaskInput>): Promise<Task | null>;
  /**
   * Moves a task to the trash (sets deleted_at, with its subtasks).
   * The row stays in the database until purge() deletes it for good.
   */
  remove(userId: number, id: number): Promise<boolean>;
  /** Brings a trashed task (and its subtasks) back to the list. */
  restore(userId: number, id: number): Promise<boolean>;
  /** Deletes a trashed task (and its subtasks) permanently. */
  purge(userId: number, id: number): Promise<boolean>;
  /** Trashed tasks, newest first. */
  listTrash(userId: number): Promise<Task[]>;
  seedIfEmpty(userId: number, tasks: TaskInput[]): Promise<void>;
  /** Per-day completions for the last `days` days, plus the current streak.
   *  `options.today`/`options.timeZone` are the client's local date and
   *  timezone; without them the server falls back to its own UTC date. */
  stats(userId: number, days: number, options?: StatsOptions): Promise<ProductivityStats>;
}

/** In-memory store used when DATABASE_URL is not set (local dev and tests). */
export class MemoryTaskStore implements TaskStore {
  private tasks: (Task & { userId: number })[] = [];
  private nextId = 1;

  async list(userId: number, filters: TaskFilters): Promise<Task[]> {
    return this.tasks
      .filter((t) => t.userId === userId && t.deletedAt === null)
      .filter((t) => !filters.status || t.status === filters.status)
      .filter((t) => !filters.priority || t.priority === filters.priority)
      .filter(
        (t) =>
          !filters.q ||
          t.title.toLowerCase().includes(filters.q.toLowerCase()) ||
          (t.description ?? "").toLowerCase().includes(filters.q.toLowerCase()),
      )
      .sort((a, b) => b.id - a.id)
      .map(stripOwner);
  }

  async get(userId: number, id: number): Promise<Task | null> {
    const task = this.tasks.find((t) => t.userId === userId && t.id === id && t.deletedAt === null);
    return task ? stripOwner(task) : null;
  }

  async create(userId: number, input: TaskInput): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task & { userId: number } = {
      id: this.nextId++,
      userId,
      title: input.title,
      description: input.description ?? null,
      status: input.status ?? "todo",
      priority: input.priority ?? "medium",
      dueDate: input.dueDate ?? null,
      // A time only means something on a day.
      dueTime: input.dueDate ? (input.dueTime ?? null) : null,
      parentId: input.parentId ?? null,
      repeat: input.repeat ?? "none",
      area: input.area ?? null,
      createdAt: now,
      updatedAt: now,
      // A task created already done counts as completed now.
      completedAt: input.status === "done" ? now : null,
      deletedAt: null,
    };
    this.tasks.push(task);
    return stripOwner(task);
  }

  async update(userId: number, id: number, input: Partial<TaskInput>): Promise<Task | null> {
    const task = this.tasks.find((t) => t.userId === userId && t.id === id && t.deletedAt === null);
    if (!task) return null;
    const nextDueDate = input.dueDate !== undefined ? input.dueDate : task.dueDate;
    if (input.dueTime && nextDueDate === null) throw new TaskInputError(DUE_TIME_NEEDS_DATE);
    const wasDone = task.status === "done";
    if (input.title !== undefined) task.title = input.title;
    if (input.description !== undefined) task.description = input.description;
    if (input.status !== undefined) task.status = input.status;
    if (input.priority !== undefined) task.priority = input.priority;
    if (input.dueDate !== undefined) task.dueDate = input.dueDate;
    if (input.parentId !== undefined) task.parentId = input.parentId;
    if (input.repeat !== undefined) task.repeat = input.repeat;
    if (input.area !== undefined) task.area = input.area;
    if (input.dueTime !== undefined) task.dueTime = input.dueTime;
    if (task.dueDate === null) task.dueTime = null;
    // completed_at follows the status: set when the task becomes done,
    // cleared when it leaves done, untouched on any other edit.
    if (task.status === "done" && !wasDone) {
      task.completedAt = new Date().toISOString();
    } else if (task.status !== "done" && wasDone) {
      task.completedAt = null;
    }
    task.updatedAt = new Date().toISOString();
    return stripOwner(task);
  }

  async remove(userId: number, id: number): Promise<boolean> {
    const task = this.tasks.find((t) => t.userId === userId && t.id === id && t.deletedAt === null);
    if (!task) return false;
    // Moving a parent to the trash moves its subtasks with it.
    const now = new Date().toISOString();
    for (const t of this.subtree(userId, id)) t.deletedAt = now;
    return true;
  }

  async restore(userId: number, id: number): Promise<boolean> {
    const task = this.tasks.find((t) => t.userId === userId && t.id === id && t.deletedAt !== null);
    if (!task) return false;
    // Restoring a subtask also restores its parent, so it never comes
    // back orphaned; restoring a parent restores its subtasks.
    const ids = new Set(this.subtree(userId, id).map((t) => t.id));
    if (task.parentId !== null) ids.add(task.parentId);
    for (const t of this.tasks) {
      if (t.userId === userId && ids.has(t.id)) t.deletedAt = null;
    }
    return true;
  }

  async purge(userId: number, id: number): Promise<boolean> {
    const task = this.tasks.find((t) => t.userId === userId && t.id === id && t.deletedAt !== null);
    if (!task) return false;
    const ids = new Set(this.subtree(userId, id).map((t) => t.id));
    this.tasks = this.tasks.filter((t) => !(t.userId === userId && ids.has(t.id)));
    return true;
  }

  async listTrash(userId: number): Promise<Task[]> {
    return this.tasks
      .filter((t) => t.userId === userId && t.deletedAt !== null)
      .sort((a, b) => (b.deletedAt as string).localeCompare(a.deletedAt as string))
      .map(stripOwner);
  }

  /** A task plus its subtasks (one level), for trash/restore/purge. */
  private subtree(userId: number, rootId: number): (Task & { userId: number })[] {
    return this.tasks.filter(
      (t) => t.userId === userId && (t.id === rootId || t.parentId === rootId),
    );
  }

  async seedIfEmpty(userId: number, tasks: TaskInput[]): Promise<void> {
    if (this.tasks.filter((t) => t.userId === userId && t.deletedAt === null).length === 0) {
      for (const t of tasks) await this.create(userId, t);
    }
  }

  async stats(
    userId: number,
    days: number,
    options: StatsOptions = {},
  ): Promise<ProductivityStats> {
    const mine = this.tasks.filter(
      (t) => t.userId === userId && t.completedAt !== null && t.deletedAt === null,
    );
    const timeZone =
      options.timeZone && isValidTimeZone(options.timeZone) ? options.timeZone : undefined;
    const counts = new Map<string, number>();
    for (const t of mine) {
      // Bucket by the completion's local date in the client's timezone,
      // not the UTC date of the stored timestamp.
      const date = timeZone
        ? localDateInTimeZone(t.completedAt as string, timeZone)
        : (t.completedAt as string).slice(0, 10);
      counts.set(date, (counts.get(date) ?? 0) + 1);
    }
    const today = options.today ?? new Date().toISOString().slice(0, 10);
    return {
      days: buildDaySeries(counts, days, today),
      streak: computeStreak([...counts.keys()], today),
      totalCompleted: mine.length,
    };
  }
}

function stripOwner(task: Task & { userId: number }): Task {
  const { userId: _userId, ...rest } = task;
  return rest;
}

function rowToTask(row: Record<string, unknown>): Task {
  // pg returns DATE columns as Date objects (midnight UTC); keep only the date part.
  const due = row.due_date as Date | string | null;
  const dueDate = due instanceof Date ? due.toISOString().slice(0, 10) : (due ?? null);
  const completed = row.completed_at as Date | string | null;
  const completedAt = completed instanceof Date ? completed.toISOString() : (completed ?? null);
  const deleted = row.deleted_at as Date | string | null;
  const deletedAt = deleted instanceof Date ? deleted.toISOString() : (deleted ?? null);
  return {
    id: row.id as number,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    status: row.status as TaskStatus,
    priority: row.priority as TaskPriority,
    dueDate,
    dueTime: (row.due_time as string | null) ?? null,
    parentId: (row.parent_id as number | null) ?? null,
    repeat: (row.repeat as RepeatRule) ?? "none",
    area: (row.area as TaskArea | null) ?? null,
    createdAt: (row.created_at as Date).toISOString(),
    updatedAt: (row.updated_at as Date).toISOString(),
    completedAt,
    deletedAt,
  };
}

const TASK_COLUMNS =
  "id, title, description, status, priority, due_date, due_time, parent_id, repeat, area, created_at, updated_at, completed_at, deleted_at";

/** PostgreSQL store. Plain SQL, no ORM. Tables are created by migrations 001 and 002. */
export class PgTaskStore implements TaskStore {
  constructor(private pool: Pool) {}

  async list(userId: number, filters: TaskFilters): Promise<Task[]> {
    const conditions: string[] = ["user_id = $1", "deleted_at IS NULL"];
    const values: unknown[] = [userId];
    if (filters.status) {
      values.push(filters.status);
      conditions.push(`status = $${values.length}`);
    }
    if (filters.priority) {
      values.push(filters.priority);
      conditions.push(`priority = $${values.length}`);
    }
    if (filters.q) {
      values.push(`%${filters.q}%`);
      conditions.push(`(title ILIKE $${values.length} OR description ILIKE $${values.length})`);
    }
    const { rows } = await this.pool.query(
      `SELECT ${TASK_COLUMNS}
       FROM tasks WHERE ${conditions.join(" AND ")} ORDER BY id DESC`,
      values,
    );
    return rows.map(rowToTask);
  }

  async get(userId: number, id: number): Promise<Task | null> {
    const { rows } = await this.pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [id, userId],
    );
    return rows.length ? rowToTask(rows[0]) : null;
  }

  async create(userId: number, input: TaskInput): Promise<Task> {
    const { rows } = await this.pool.query(
      `INSERT INTO tasks (user_id, title, description, status, priority, due_date, parent_id, repeat, area, due_time, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CASE WHEN $4 = 'done' THEN now() ELSE NULL END)
       RETURNING ${TASK_COLUMNS}`,
      [
        userId,
        input.title,
        input.description ?? null,
        input.status ?? "todo",
        input.priority ?? "medium",
        input.dueDate ?? null,
        input.parentId ?? null,
        input.repeat ?? "none",
        input.area ?? null,
        input.dueDate ? (input.dueTime ?? null) : null,
      ],
    );
    return rowToTask(rows[0]);
  }

  async update(userId: number, id: number, input: Partial<TaskInput>): Promise<Task | null> {
    // Read and write in one transaction with the row locked. Otherwise two
    // edits at once can undo each other: a title edit that read the task
    // before "clear the date" would write the old date and time back.
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        `SELECT ${TASK_COLUMNS} FROM tasks
         WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL FOR UPDATE`,
        [id, userId],
      );
      if (locked.rows.length === 0) {
        await client.query("ROLLBACK");
        return null;
      }
      const current = rowToTask(locked.rows[0]);
      const newStatus = input.status ?? current.status;
      // completed_at follows the status transition, same rule as the
      // in-memory store: set on becoming done, cleared on leaving done.
      const completedAt =
        newStatus === "done" && current.status !== "done"
          ? new Date().toISOString()
          : newStatus !== "done" && current.status === "done"
            ? null
            : current.completedAt;
      const dueDate = input.dueDate !== undefined ? input.dueDate : current.dueDate;
      // Checked here, under the row lock, against the date as it is now.
      if (input.dueTime && dueDate === null) throw new TaskInputError(DUE_TIME_NEEDS_DATE);
      const dueTime =
        dueDate === null ? null : input.dueTime !== undefined ? input.dueTime : current.dueTime;
      const { rows } = await client.query(
        `UPDATE tasks
       SET title = $1, description = $2, status = $3, priority = $4, due_date = $5,
           parent_id = $6, repeat = $7, area = $8, completed_at = $9, due_time = $10, updated_at = now()
       WHERE id = $11 AND user_id = $12
       RETURNING ${TASK_COLUMNS}`,
        [
          input.title ?? current.title,
          input.description !== undefined ? input.description : current.description,
          input.status ?? current.status,
          input.priority ?? current.priority,
          dueDate,
          input.parentId !== undefined ? input.parentId : current.parentId,
          input.repeat !== undefined ? input.repeat : current.repeat,
          input.area !== undefined ? input.area : current.area,
          completedAt,
          dueTime,
          id,
          userId,
        ],
      );
      await client.query("COMMIT");
      return rowToTask(rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async remove(userId: number, id: number): Promise<boolean> {
    // Soft delete: stamp the task and its subtasks, keep the rows.
    const { rowCount } = await this.pool.query(
      `UPDATE tasks SET deleted_at = now()
       WHERE user_id = $1 AND (id = $2 OR parent_id = $2) AND deleted_at IS NULL`,
      [userId, id],
    );
    return (rowCount ?? 0) > 0;
  }

  async restore(userId: number, id: number): Promise<boolean> {
    // Restoring a subtask also restores its parent, so it never comes
    // back orphaned; restoring a parent restores its subtasks.
    const { rowCount } = await this.pool.query(
      `UPDATE tasks SET deleted_at = NULL
       WHERE user_id = $1
         AND (id = $2 OR parent_id = $2
              OR id = (SELECT parent_id FROM tasks WHERE id = $2 AND user_id = $1))
         AND deleted_at IS NOT NULL`,
      [userId, id],
    );
    return (rowCount ?? 0) > 0;
  }

  async purge(userId: number, id: number): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      "DELETE FROM tasks WHERE user_id = $1 AND (id = $2 OR parent_id = $2) AND deleted_at IS NOT NULL",
      [userId, id],
    );
    return (rowCount ?? 0) > 0;
  }

  async listTrash(userId: number): Promise<Task[]> {
    const { rows } = await this.pool.query(
      `SELECT ${TASK_COLUMNS} FROM tasks
       WHERE user_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      [userId],
    );
    return rows.map(rowToTask);
  }

  async seedIfEmpty(userId: number, tasks: TaskInput[]): Promise<void> {
    const { rows } = await this.pool.query(
      "SELECT COUNT(*) AS count FROM tasks WHERE user_id = $1 AND deleted_at IS NULL",
      [userId],
    );
    if (Number(rows[0].count) === 0) {
      for (const t of tasks) await this.create(userId, t);
    }
  }

  async stats(
    userId: number,
    days: number,
    options: StatsOptions = {},
  ): Promise<ProductivityStats> {
    const timeZone =
      options.timeZone && isValidTimeZone(options.timeZone) ? options.timeZone : "UTC";
    const today = options.today ?? new Date().toISOString().slice(0, 10);
    // Group by the completion's local date in the client's timezone, and
    // window the series on the client's local "today", not the server's.
    const { rows } = await this.pool.query(
      `SELECT (completed_at AT TIME ZONE $3)::date AS date, COUNT(*) AS completed
       FROM tasks
       WHERE user_id = $1 AND completed_at IS NOT NULL AND deleted_at IS NULL
         AND (completed_at AT TIME ZONE $3)::date >= ($4::date - ($2::int - 1))
       GROUP BY (completed_at AT TIME ZONE $3)::date`,
      [userId, days, timeZone, today],
    );
    const counts = new Map<string, number>();
    for (const row of rows as { date: Date; completed: string }[]) {
      counts.set((row.date as Date).toISOString().slice(0, 10), Number(row.completed));
    }
    const { rows: totalRows } = await this.pool.query(
      "SELECT COUNT(*) AS count FROM tasks WHERE user_id = $1 AND completed_at IS NOT NULL AND deleted_at IS NULL",
      [userId],
    );
    return {
      days: buildDaySeries(counts, days, today),
      streak: computeStreak([...counts.keys()], today),
      totalCompleted: Number(totalRows[0].count),
    };
  }
}

export function createStore(): TaskStore {
  const url = process.env.DATABASE_URL;
  if (!url) return new MemoryTaskStore();
  return new PgTaskStore(sharedPool(url));
}
