import type { Pool } from "pg";

/**
 * The same SQL as migrations/001_create_tasks.sql, kept in code so the
 * compiled API (dist/) can run it without copying .sql files around.
 * If you change one, change the other.
 */
const MIGRATION_001 = `
CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) > 0),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

/**
 * The same SQL as migrations/002_add_users.sql. Adds the users table and
 * gives every task an owner (user_id). Tasks created before this migration
 * have user_id NULL and belong to nobody, so no account lists them.
 */
const MIGRATION_002 = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (char_length(btrim(email)) > 0),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS tasks_user_id_idx ON tasks (user_id);
`;

/**
 * The same SQL as migrations/003_add_due_date.sql. Adds an optional due
 * date (calendar date, no time) to tasks. Old tasks have due_date NULL.
 */
const MIGRATION_003 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_date DATE;
`;

/**
 * The same SQL as migrations/004_add_parent_id.sql. Lets a task be a
 * subtask of another task (one level only). Deleting a parent deletes its
 * subtasks.
 */
const MIGRATION_004 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS tasks_parent_id_idx ON tasks (parent_id);
`;

/**
 * The same SQL as migrations/005_add_repeat.sql. How a task repeats after
 * it is marked done: none, daily, weekly or monthly. Default none.
 */
const MIGRATION_005 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS repeat TEXT NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'daily', 'weekly', 'monthly'));
`;

/**
 * The same SQL as migrations/006_add_display_name.sql. A display name is
 * shown next to the avatar in the header; it is optional and defaults to
 * null (the frontend falls back to the email prefix).
 */
const MIGRATION_006 = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT;
`;

/**
 * The same SQL as migrations/007_add_completed_at.sql. Records when a task
 * was finished, so the productivity chart and the Completed view can group
 * by completion day. Set when a task becomes done, cleared when it leaves
 * done. Already-done tasks are backfilled from updated_at.
 */
const MIGRATION_007 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
UPDATE tasks SET completed_at = updated_at WHERE status = 'done' AND completed_at IS NULL;
`;

/**
 * The same SQL as migrations/008_add_deleted_at.sql. Soft delete: deleting
 * a task stamps deleted_at instead of removing the row, so the Trash view
 * can list it and Restore can bring it back. List queries ignore trashed
 * rows; only "Delete forever" removes a row for good.
 */
const MIGRATION_008 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
`;

/**
 * The same SQL as migrations/009_add_access_tokens.sql. Personal access
 * tokens let an AI agent (through the MCP server) use the API without the
 * user's password. Only a SHA-256 hash of each token is stored; the plain
 * token is shown once, when it is created.
 */
const MIGRATION_009 = `
CREATE TABLE IF NOT EXISTS access_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  prefix TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS access_tokens_user_id_idx ON access_tokens (user_id);
`;

/**
 * The same SQL as migrations/010_add_usage_counts.sql. Daily caps for photo
 * reads and voice clips, kept in the database so a restart does not reset
 * them. One row per account, kind and UTC day.
 */
const MIGRATION_010 = `
CREATE TABLE IF NOT EXISTS usage_counts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  day DATE NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, day)
);
`;

/**
 * The same SQL as migrations/011_add_area.sql. An optional life area per
 * task (work, health, ...). The API checks the value; the column stays
 * plain text so adding an area later needs no migration.
 */
const MIGRATION_011 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS area TEXT;
`;

/**
 * The same SQL as migrations/012_add_due_time.sql. An optional time on the
 * due date, "HH:MM" in the user's own clock. Text, not TIME, so it comes back
 * exactly as it was sent, with no time zone math.
 */
const MIGRATION_012 = `
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_time TEXT;
`;

export const MIGRATIONS: { name: string; sql: string }[] = [
  { name: "001_create_tasks", sql: MIGRATION_001 },
  { name: "002_add_users", sql: MIGRATION_002 },
  { name: "003_add_due_date", sql: MIGRATION_003 },
  { name: "004_add_parent_id", sql: MIGRATION_004 },
  { name: "005_add_repeat", sql: MIGRATION_005 },
  { name: "006_add_display_name", sql: MIGRATION_006 },
  { name: "007_add_completed_at", sql: MIGRATION_007 },
  { name: "008_add_deleted_at", sql: MIGRATION_008 },
  { name: "009_add_access_tokens", sql: MIGRATION_009 },
  { name: "010_add_usage_counts", sql: MIGRATION_010 },
  { name: "011_add_area", sql: MIGRATION_011 },
  { name: "012_add_due_time", sql: MIGRATION_012 },
];

/** Any fixed number works: it only has to be the same for every instance. */
const MIGRATION_LOCK = 4_217_001;

/**
 * Runs every migration in order, in one transaction. Safe to run twice: each
 * one is idempotent. On Vercel several instances can start at the same time,
 * so a transaction lock makes them take turns instead of racing on the same
 * CREATE TABLE. (A transaction lock, not a session lock, so it also works
 * through a connection pooler.)
 */
export async function applyMigrations(
  pool: Pool,
  { lockTimeout = "10s" }: { lockTimeout?: string } = {},
): Promise<void> {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    // Give up instead of hanging: the caller answers 503 and tries again later.
    await client.query("SELECT set_config('lock_timeout', $1, true)", [lockTimeout]);
    await client.query("SET LOCAL statement_timeout = '30s'");
    await client.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
    for (const migration of MIGRATIONS) {
      await client.query(migration.sql);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
      broken = true;
    });
    throw error;
  } finally {
    // A client whose ROLLBACK failed may still sit in a transaction: drop it.
    client.release(broken);
  }
}
