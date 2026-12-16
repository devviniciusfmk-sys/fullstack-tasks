import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { DEMO_EMAIL } from "./seed-data.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryUserStore } from "./users.js";

const TEST_SECRET = "test-secret-for-vitest-only";

function freshApp() {
  return createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
}

describe("demo account", () => {
  it("creates the demo account and seeds 5 example tasks on first use", async () => {
    const app = freshApp();
    const res = await request(app).post("/api/auth/demo").send({});
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user.email).toBe(DEMO_EMAIL);
    expect(res.body.demo).toBe(true);

    const tasks = await request(app)
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${res.body.token as string}` });
    expect(tasks.status).toBe(200);
    // 5 demo tasks plus 2 subtasks under the README task.
    expect(tasks.body).toHaveLength(7);
    // One in progress, one done, and the rest to do.
    const statuses = (tasks.body as { status: string }[]).map((t) => t.status).sort();
    expect(statuses).toEqual(["done", "done", "in_progress", "todo", "todo", "todo", "todo"]);
    // Every demo task has a due date in YYYY-MM-DD form (subtasks have none).
    for (const task of tasks.body as { dueDate: string | null; parentId: number | null }[]) {
      if (task.parentId === null) expect(task.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const subtasks = (tasks.body as { parentId: number | null }[]).filter(
      (t) => t.parentId !== null,
    );
    expect(subtasks).toHaveLength(2);
  });

  it("does not duplicate the demo tasks on a second demo login", async () => {
    const app = freshApp();
    const first = await request(app).post("/api/auth/demo").send({});
    const second = await request(app).post("/api/auth/demo").send({});
    expect(second.status).toBe(200);
    expect(second.body.user.email).toBe(DEMO_EMAIL);

    const tasks = await request(app)
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${first.body.token as string}` });
    expect(tasks.body).toHaveLength(7);
  });

  it("keeps demo tasks private from other accounts", async () => {
    const app = freshApp();
    const demo = await request(app).post("/api/auth/demo").send({});
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });
    const mine = await request(app)
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${registered.body.token as string}` });
    expect(mine.body).toHaveLength(0);

    const demoTasks = await request(app)
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${demo.body.token as string}` });
    expect(demoTasks.body).toHaveLength(7);
  });
});
