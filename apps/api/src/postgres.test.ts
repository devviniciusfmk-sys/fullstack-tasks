import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { sharedPool } from "./db.js";
import { applyMigrations } from "./migration.js";
import { PgTaskStore } from "./store.js";
import { hashToken, MAX_TOKENS_PER_USER, PgTokenStore } from "./tokens.js";
import { PgDailyLimit } from "./usage.js";
import { PgUserStore } from "./users.js";
import { createHandler } from "./vercel.js";

// The other API tests use the in-memory stores. This file runs the same
// main flow against a real Postgres, so the SQL is tested too. It only runs
// when TEST_DATABASE_URL is set (CI starts a Postgres service for it).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("API on Postgres", () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url });
    await applyMigrations(pool);
    // Running the migrations twice must be safe (the API runs them on every start).
    await applyMigrations(pool);
    app = createApp(
      new PgTaskStore(pool),
      new PgUserStore(pool),
      "test-secret",
      new PgTokenStore(pool),
    );
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function newUser(): Promise<string> {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: `${randomUUID()}@example.com`, password: "password123" });
    expect(res.status).toBe(201);
    return res.body.token as string;
  }

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("creates, completes, trashes and restores a task with its subtask", async () => {
    const token = await newUser();

    const parent = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Ship the redesign", priority: "high", dueDate: "2026-12-20" });
    expect(parent.status).toBe(201);
    expect(parent.body.dueDate).toBe("2026-12-20");

    const child = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Take screenshots", parentId: parent.body.id });
    expect(child.status).toBe(201);

    const done = await request(app)
      .patch(`/api/tasks/${parent.body.id}`)
      .set(bearer(token))
      .send({ status: "done" });
    expect(done.status).toBe(200);
    expect(done.body.completedAt).not.toBeNull();

    const deleted = await request(app).delete(`/api/tasks/${parent.body.id}`).set(bearer(token));
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app).get("/api/tasks").set(bearer(token));
    expect(afterDelete.body).toHaveLength(0);

    const trash = await request(app).get("/api/tasks/trash").set(bearer(token));
    expect(trash.body.map((t: { title: string }) => t.title)).toContain("Ship the redesign");

    const restored = await request(app)
      .post(`/api/tasks/${parent.body.id}/restore`)
      .set(bearer(token));
    expect(restored.status).toBe(200);

    const afterRestore = await request(app).get("/api/tasks").set(bearer(token));
    expect(afterRestore.body).toHaveLength(2);
  });

  it("saves, changes and clears the area", async () => {
    const token = await newUser();
    const created = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Dentist", area: "health" });
    expect(created.body.area).toBe("health");
    const changed = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .set(bearer(token))
      .send({ area: "personal" });
    expect(changed.body.area).toBe("personal");
    const cleared = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .set(bearer(token))
      .send({ area: null });
    expect(cleared.body.area).toBeNull();
  });

  it("saves a due time, keeps it on other edits and drops it with the date", async () => {
    const token = await newUser();
    const created = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Dentist", dueDate: "2026-12-18", dueTime: "14:30" });
    expect(created.body.dueTime).toBe("14:30");
    const renamed = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .set(bearer(token))
      .send({ title: "Dentist checkup" });
    expect(renamed.body.dueTime).toBe("14:30");
    const undated = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .set(bearer(token))
      .send({ dueDate: null });
    expect(undated.body).toMatchObject({ dueDate: null, dueTime: null });
  });

  it("never brings a cleared date back when another edit runs at the same time", async () => {
    const token = await newUser();
    const created = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Dentist", dueDate: "2026-12-18", dueTime: "14:00" });
    const url = `/api/tasks/${created.body.id}`;
    for (let round = 0; round < 10; round++) {
      await request(app)
        .patch(url)
        .set(bearer(token))
        .send({ dueDate: "2026-12-18", dueTime: "14:00" });
      await Promise.all([
        request(app)
          .patch(url)
          .set(bearer(token))
          .send({ title: `Dentist ${round}` }),
        request(app).patch(url).set(bearer(token)).send({ dueDate: null }),
      ]);
      const after = await request(app).get("/api/tasks").set(bearer(token));
      const task = after.body.find((t: { id: number }) => t.id === created.body.id);
      expect(task).toMatchObject({ title: `Dentist ${round}`, dueDate: null, dueTime: null });
    }
  });

  it("refuses a time sent right after the date was cleared", async () => {
    const token = await newUser();
    const created = await request(app)
      .post("/api/tasks")
      .set(bearer(token))
      .send({ title: "Dentist", dueDate: "2026-12-18", dueTime: "14:00" });
    const url = `/api/tasks/${created.body.id}`;
    const cleared = await request(app).patch(url).set(bearer(token)).send({ dueDate: null });
    expect(cleared.status).toBe(200);
    const late = await request(app).patch(url).set(bearer(token)).send({ dueTime: "09:30" });
    expect(late.status).toBe(400);
    expect(late.body.error).toBe("dueTime needs a dueDate.");
  });

  it("keeps the daily limit across a restart and under parallel requests", async () => {
    const email = `${randomUUID()}@example.com`;
    await request(app).post("/api/auth/register").send({ email, password: "password123" });
    const { rows } = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    const userId = rows[0].id as number;
    const limit = new PgDailyLimit(pool, "voice", 3);
    const results = await Promise.all(Array.from({ length: 6 }, () => limit.take(userId)));
    expect(results.filter(Boolean)).toHaveLength(3);
    // A new instance is what a restart (or a second server) sees.
    expect(await new PgDailyLimit(pool, "voice", 3).take(userId)).toBe(false);
    // Each kind and each day has its own count.
    expect(await new PgDailyLimit(pool, "photo", 3).take(userId)).toBe(true);
    const tomorrow = new PgDailyLimit(pool, "voice", 3, () => new Date(Date.now() + 86_400_000));
    expect(await tomorrow.take(userId)).toBe(true);
  });

  it("filters by status and search in SQL", async () => {
    const token = await newUser();
    for (const title of ["Write tests", "Write docs", "Deploy"]) {
      await request(app).post("/api/tasks").set(bearer(token)).send({ title });
    }
    const res = await request(app).get("/api/tasks?q=write&status=todo").set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.map((t: { title: string }) => t.title).sort()).toEqual([
      "Write docs",
      "Write tests",
    ]);
  });

  it("never shows one user's tasks to another", async () => {
    const owner = await newUser();
    const stranger = await newUser();
    const created = await request(app)
      .post("/api/tasks")
      .set(bearer(owner))
      .send({ title: "Private task" });

    const list = await request(app).get("/api/tasks").set(bearer(stranger));
    expect(list.body).toHaveLength(0);
    const read = await request(app).get(`/api/tasks/${created.body.id}`).set(bearer(stranger));
    expect(read.status).toBe(404);
  });

  it("stores access tokens as hashes and revokes them", async () => {
    const jwt = await newUser();
    const created = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(jwt))
      .send({ name: "Claude Desktop" });
    expect(created.status).toBe(201);

    const { rows } = await pool.query("SELECT token_hash FROM access_tokens WHERE id = $1", [
      created.body.id,
    ]);
    expect(rows[0].token_hash).toBe(hashToken(created.body.token));

    const viaToken = await request(app).get("/api/tasks").set(bearer(created.body.token));
    expect(viaToken.status).toBe(200);

    await request(app).delete(`/api/auth/tokens/${created.body.id}`).set(bearer(jwt));
    const revoked = await request(app).get("/api/tasks").set(bearer(created.body.token));
    expect(revoked.status).toBe(401);
  });

  it("keeps the token limit when many creates arrive at once", async () => {
    const jwt = await newUser();
    const results = await Promise.all(
      Array.from({ length: MAX_TOKENS_PER_USER + 5 }, (_, i) =>
        request(app)
          .post("/api/auth/tokens")
          .set(bearer(jwt))
          .send({ name: `t${i}` }),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(MAX_TOKENS_PER_USER);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    const list = await request(app).get("/api/auth/tokens").set(bearer(jwt));
    expect(list.body).toHaveLength(MAX_TOKENS_PER_USER);
  });
});

describe.skipIf(!url)("migrations on Postgres", () => {
  it("lets several instances start at once on an empty database", async () => {
    // A fresh schema stands in for a new database; four pools act like four
    // serverless instances that all run the migrations on their first request.
    const schema = `mig_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString: url });
    await admin.query(`CREATE SCHEMA ${schema}`);
    const instances = Array.from(
      { length: 4 },
      () => new Pool({ connectionString: url, options: `-c search_path=${schema}` }),
    );
    try {
      await Promise.all(instances.map((p) => applyMigrations(p)));
      const tables = await admin.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY 1",
        [schema],
      );
      expect(tables.rows.map((r) => r.table_name)).toEqual([
        "access_tokens",
        "tasks",
        "usage_counts",
        "users",
      ]);
      // A column from the last migration, so a half-run list would fail here.
      const dueTime = await admin.query(
        "SELECT 1 FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'tasks' AND column_name = 'due_time'",
        [schema],
      );
      expect(dueTime.rowCount).toBe(1);
    } finally {
      await Promise.all(instances.map((p) => p.end()));
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });
});

describe.skipIf(!url)("the Vercel start on Postgres", () => {
  it("answers 503 while another instance holds the lock, then serves once it is free", async () => {
    const schema = `mig_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString: url });
    await admin.query(`CREATE SCHEMA ${schema}`);
    const instance = new Pool({ connectionString: url, options: `-c search_path=${schema}` });
    const holder = await admin.connect();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await holder.query("BEGIN");
      await holder.query("SELECT pg_advisory_xact_lock(4217001)");
      const handler = createHandler({
        env: { DATABASE_URL: "set", JWT_SECRET: "set" },
        migrate: () => applyMigrations(instance, { lockTimeout: "200ms" }),
        makeApp: () => (_req, res) => res.end("ok"),
        retryAfterMs: 0,
      });
      const res = {
        statusCode: 200,
        body: "",
        setHeader() {},
        end(b?: string) {
          res.body = b ?? "";
        },
      };
      // biome-ignore lint/suspicious/noExplicitAny: a minimal stand-in for ServerResponse
      await handler({} as any, res as any);
      expect(res.statusCode).toBe(503);

      await holder.query("COMMIT");
      res.statusCode = 200;
      // biome-ignore lint/suspicious/noExplicitAny: a minimal stand-in for ServerResponse
      await handler({} as any, res as any);
      expect(res.body).toBe("ok");
    } finally {
      errors.mockRestore();
      holder.release();
      await instance.end();
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });

  it("survives the server closing an idle pooled connection", async () => {
    const pool = sharedPool(`${url}?idle_test=1`);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const pid = (await pool.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
      const admin = new Pool({ connectionString: url });
      await admin.query("SELECT pg_terminate_backend($1)", [pid]);
      await admin.end();
      await vi.waitFor(() => expect(errors).toHaveBeenCalled());
      expect(errors.mock.calls[0][0]).toContain("57P01");
      // The next query opens a new connection.
      expect((await pool.query("SELECT 1 AS one")).rows[0].one).toBe(1);
    } finally {
      errors.mockRestore();
      await pool.end();
    }
  });
});
