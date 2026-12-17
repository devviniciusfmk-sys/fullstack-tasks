import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryUserStore } from "./users.js";

const TEST_SECRET = "test-secret";

/** A fresh app with its own stores, plus a registered user and her token. */
async function authedApp(email = "ana@example.com") {
  const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ email, password: "password123" });
  expect(registered.status).toBe(201);
  return { app, token: registered.body.token as string, email };
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

describe("fullstack-tasks API", () => {
  it("answers the health check", async () => {
    const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("rejects tasks requests without a token", async () => {
    const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Please log in.");
  });

  it("rejects a bad token", async () => {
    const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
    const res = await request(app).get("/api/tasks").set(auth("not-a-real-token"));
    expect(res.status).toBe(401);
  });

  it("creates a task and lists it", async () => {
    const { app, token } = await authedApp();

    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Learn React", priority: "high" });
    expect(created.status).toBe(201);
    expect(created.body.title).toBe("Learn React");
    expect(created.body.status).toBe("todo");
    expect(created.body.priority).toBe("high");
    expect(typeof created.body.id).toBe("number");

    const listed = await request(app).get("/api/tasks").set(auth(token));
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
    expect(listed.body[0].title).toBe("Learn React");
  });

  it("marks a task as done and filters by status", async () => {
    const { app, token } = await authedApp();
    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Ship v1" });
    const id = created.body.id as number;

    const updated = await request(app)
      .patch(`/api/tasks/${id}`)
      .set(auth(token))
      .send({ status: "done" });
    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe("done");

    const done = await request(app).get("/api/tasks?status=done").set(auth(token));
    expect(done.body).toHaveLength(1);
    const open = await request(app).get("/api/tasks?status=todo").set(auth(token));
    expect(open.body).toHaveLength(0);
  });

  it("keeps each user's tasks private from other users", async () => {
    const { app, token: tokenA } = await authedApp("ana@example.com");
    const registeredB = await request(app)
      .post("/api/auth/register")
      .send({ email: "bruno@example.com", password: "password123" });
    const tokenB = registeredB.body.token as string;

    const created = await request(app)
      .post("/api/tasks")
      .set(auth(tokenA))
      .send({ title: "Ana's task" });
    const id = created.body.id as number;

    const listedB = await request(app).get("/api/tasks").set(auth(tokenB));
    expect(listedB.status).toBe(200);
    expect(listedB.body).toHaveLength(0);

    // From Bruno's side the task does not exist at all.
    expect((await request(app).get(`/api/tasks/${id}`).set(auth(tokenB))).status).toBe(404);
    expect(
      (await request(app).patch(`/api/tasks/${id}`).set(auth(tokenB)).send({ status: "done" }))
        .status,
    ).toBe(404);
    expect((await request(app).delete(`/api/tasks/${id}`).set(auth(tokenB))).status).toBe(404);

    // Ana still sees it.
    const listedA = await request(app).get("/api/tasks").set(auth(tokenA));
    expect(listedA.body).toHaveLength(1);
  });

  it("rejects a task without a title", async () => {
    const { app, token } = await authedApp();
    const res = await request(app).post("/api/tasks").set(auth(token)).send({ title: "   " });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("title is required.");
  });

  it("rejects a title over 200 characters and a description over 2000", async () => {
    const { app, token } = await authedApp();
    const longTitle = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "x".repeat(201) });
    expect(longTitle.status).toBe(400);
    expect(longTitle.body.error).toBe("title must be 200 characters or fewer.");

    const longDescription = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Ok title", description: "y".repeat(2001) });
    expect(longDescription.status).toBe(400);
    expect(longDescription.body.error).toBe("description must be 2000 characters or fewer.");

    const patched = await request(app).post("/api/tasks").set(auth(token)).send({ title: "Short" });
    const tooLong = await request(app)
      .patch(`/api/tasks/${patched.body.id as number}`)
      .set(auth(token))
      .send({ title: "z".repeat(201) });
    expect(tooLong.status).toBe(400);
  });

  it("returns 404 for a task that does not exist", async () => {
    const { app, token } = await authedApp();
    const res = await request(app).get("/api/tasks/999").set(auth(token));
    expect(res.status).toBe(404);
  });

  it("stores an optional due date and returns it as YYYY-MM-DD", async () => {
    const { app, token } = await authedApp();
    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Pay the bill", dueDate: "2026-12-31" });
    expect(created.status).toBe(201);
    expect(created.body.dueDate).toBe("2026-12-31");

    // Old tasks without a due date still work: dueDate comes back null.
    const noDue = await request(app).post("/api/tasks").set(auth(token)).send({ title: "No date" });
    expect(noDue.status).toBe(201);
    expect(noDue.body.dueDate).toBeNull();
  });

  it("updates and clears a due date with PATCH", async () => {
    const { app, token } = await authedApp();
    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Dated", dueDate: "2026-12-31" });
    const id = created.body.id as number;

    const updated = await request(app)
      .patch(`/api/tasks/${id}`)
      .set(auth(token))
      .send({ dueDate: "2027-01-15" });
    expect(updated.status).toBe(200);
    expect(updated.body.dueDate).toBe("2027-01-15");

    const cleared = await request(app)
      .patch(`/api/tasks/${id}`)
      .set(auth(token))
      .send({ dueDate: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.dueDate).toBeNull();
  });

  it("rejects an invalid due date", async () => {
    const { app, token } = await authedApp();
    const badFormat = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Bad", dueDate: "31/12/2026" });
    expect(badFormat.status).toBe(400);
    const badDay = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Bad", dueDate: "2026-02-30" });
    expect(badDay.status).toBe(400);
  });

  it("loads the starter tasks into an empty account, and only once", async () => {
    const { app, token } = await authedApp();
    const first = await request(app).post("/api/tasks/seed").set(auth(token));
    expect(first.status).toBe(201);
    expect(first.body).toHaveLength(3);

    // The list is no longer empty, so a second seed changes nothing.
    const second = await request(app).post("/api/tasks/seed").set(auth(token));
    expect(second.status).toBe(201);
    expect(second.body).toHaveLength(3);
  });

  it("creates subtasks under a top-level task and deletes them with it", async () => {
    const { app, token } = await authedApp();
    const parent = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Big task" });
    const parentId = parent.body.id as number;

    const child = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Small step", parentId });
    expect(child.status).toBe(201);
    expect(child.body.parentId).toBe(parentId);

    const listed = await request(app).get("/api/tasks").set(auth(token));
    expect(listed.body).toHaveLength(2);

    // Deleting the parent deletes the subtask too.
    const removed = await request(app).delete(`/api/tasks/${parentId}`).set(auth(token));
    expect(removed.status).toBe(204);
    const after = await request(app).get("/api/tasks").set(auth(token));
    expect(after.body).toHaveLength(0);
  });

  it("rejects a subtask under another subtask or under someone else's task", async () => {
    const { app, token } = await authedApp();
    const parent = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Big task" });
    const parentId = parent.body.id as number;
    const child = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Step", parentId });
    const childId = child.body.id as number;

    const grandchild = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Too deep", parentId: childId });
    expect(grandchild.status).toBe(400);

    const missing = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Orphan", parentId: 9999 });
    expect(missing.status).toBe(400);
  });

  it("creates the next occurrence when a repeating task is marked done", async () => {
    const { app, token } = await authedApp();
    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Water the plants", dueDate: "2026-12-10", repeat: "daily" });
    const id = created.body.id as number;

    const done = await request(app)
      .patch(`/api/tasks/${id}`)
      .set(auth(token))
      .send({ status: "done" });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe("done");

    const listed = await request(app).get("/api/tasks").set(auth(token));
    expect(listed.body).toHaveLength(2);
    const next = (listed.body as { status: string; dueDate: string; repeat: string }[]).find(
      (t) => t.status === "todo",
    );
    expect(next?.dueDate).toBe("2026-12-11");
    expect(next?.repeat).toBe("daily");
  });

  it("does not repeat a task without a due date or with repeat none", async () => {
    const { app, token } = await authedApp();
    const noDate = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Daily, no date", repeat: "daily" });
    await request(app)
      .patch(`/api/tasks/${noDate.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });

    const plain = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Plain", dueDate: "2026-12-10" });
    await request(app)
      .patch(`/api/tasks/${plain.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });

    const listed = await request(app).get("/api/tasks").set(auth(token));
    expect(listed.body).toHaveLength(2);
  });

  it("rejects an invalid repeat rule", async () => {
    const { app, token } = await authedApp();
    const res = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Bad repeat", repeat: "hourly" });
    expect(res.status).toBe(400);
  });

  it("records completedAt when a task is marked done and clears it when undone", async () => {
    const { app, token } = await authedApp();
    const created = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Finish me" });
    expect(created.body.completedAt).toBeNull();

    const done = await request(app)
      .patch(`/api/tasks/${created.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });
    expect(done.body.status).toBe("done");
    expect(typeof done.body.completedAt).toBe("string");

    const undone = await request(app)
      .patch(`/api/tasks/${created.body.id as number}`)
      .set(auth(token))
      .send({ status: "todo" });
    expect(undone.body.status).toBe("todo");
    expect(undone.body.completedAt).toBeNull();
  });

  it("returns per-day completions and the streak from /api/tasks/stats", async () => {
    const { app, token } = await authedApp();
    const one = await request(app).post("/api/tasks").set(auth(token)).send({ title: "One" });
    const two = await request(app).post("/api/tasks").set(auth(token)).send({ title: "Two" });
    await request(app)
      .patch(`/api/tasks/${one.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });
    await request(app)
      .patch(`/api/tasks/${two.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });

    const stats = await request(app).get("/api/tasks/stats").set(auth(token));
    expect(stats.status).toBe(200);
    expect(stats.body.days).toHaveLength(14);
    const today = new Date().toISOString().slice(0, 10);
    expect(stats.body.days.find((d: { date: string }) => d.date === today)?.completed).toBe(2);
    expect(stats.body.streak).toBe(1);
    expect(stats.body.totalCompleted).toBe(2);

    // ?days is clamped to 1..90.
    const short = await request(app).get("/api/tasks/stats?days=3").set(auth(token));
    expect(short.body.days).toHaveLength(3);
  });

  it("ends the stats series on the client's local today, not the server's UTC day", async () => {
    const { app, token } = await authedApp();
    const one = await request(app).post("/api/tasks").set(auth(token)).send({ title: "One" });
    await request(app)
      .patch(`/api/tasks/${one.body.id as number}`)
      .set(auth(token))
      .send({ status: "done" });

    // A client in Sao Paulo whose local date is 2026-12-10 while the
    // server is already on 2026-12-11 UTC gets a series ending Dec 10.
    const stats = await request(app)
      .get("/api/tasks/stats?days=3&today=2026-12-10&tz=America/Sao_Paulo")
      .set(auth(token));
    expect(stats.status).toBe(200);
    expect(stats.body.days.map((d: { date: string }) => d.date)).toEqual([
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
  });

  it("rejects a bad today or timezone on /api/tasks/stats", async () => {
    const { app, token } = await authedApp();
    const badToday = await request(app).get("/api/tasks/stats?today=10-12-2026").set(auth(token));
    expect(badToday.status).toBe(400);
    const badTz = await request(app).get("/api/tasks/stats?tz=Not/AZone").set(auth(token));
    expect(badTz.status).toBe(400);
  });

  it("moves a deleted task to the trash, restores it, then deletes it forever", async () => {
    const { app, token } = await authedApp();
    const parent = await request(app).post("/api/tasks").set(auth(token)).send({ title: "Parent" });
    const parentId = parent.body.id as number;
    await request(app).post("/api/tasks").set(auth(token)).send({ title: "Child", parentId });

    const deleted = await request(app).delete(`/api/tasks/${parentId}`).set(auth(token));
    expect(deleted.status).toBe(204);

    // Gone from the list and from direct reads, but present in the trash.
    const listed = await request(app).get("/api/tasks").set(auth(token));
    expect(listed.body).toHaveLength(0);
    expect((await request(app).get(`/api/tasks/${parentId}`).set(auth(token))).status).toBe(404);
    const trash = await request(app).get("/api/tasks/trash").set(auth(token));
    expect(trash.status).toBe(200);
    expect(trash.body).toHaveLength(2);
    expect(trash.body[0].deletedAt).not.toBeNull();

    // Restore brings the parent and its subtask back, with the same ids.
    const restored = await request(app).post(`/api/tasks/${parentId}/restore`).set(auth(token));
    expect(restored.status).toBe(200);
    expect(restored.body.id).toBe(parentId);
    const back = await request(app).get("/api/tasks").set(auth(token));
    expect(back.body).toHaveLength(2);
    expect((await request(app).get("/api/tasks/trash").set(auth(token))).body).toHaveLength(0);

    // Delete again, then delete forever: nothing comes back.
    await request(app).delete(`/api/tasks/${parentId}`).set(auth(token));
    const purged = await request(app).delete(`/api/tasks/${parentId}/permanent`).set(auth(token));
    expect(purged.status).toBe(204);
    expect((await request(app).get("/api/tasks/trash").set(auth(token))).body).toHaveLength(0);
    expect(
      (await request(app).post(`/api/tasks/${parentId}/restore`).set(auth(token))).status,
    ).toBe(404);
  });

  it("returns 404 when restoring or purging a task that is not in the trash", async () => {
    const { app, token } = await authedApp();
    const created = await request(app).post("/api/tasks").set(auth(token)).send({ title: "Live" });
    const id = created.body.id as number;
    expect((await request(app).post(`/api/tasks/${id}/restore`).set(auth(token))).status).toBe(404);
    expect((await request(app).delete(`/api/tasks/${id}/permanent`).set(auth(token))).status).toBe(
      404,
    );
  });

  it("keeps an optional area, refuses unknown ones and carries it to the next repeat", async () => {
    const { app, token } = await authedApp();
    const plain = await request(app).post("/api/tasks").set(auth(token)).send({ title: "Plain" });
    expect(plain.body.area).toBeNull();
    const bad = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Taxes", area: "taxes" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/area must be one of work/);
    const gym = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Gym", area: "health", repeat: "daily", dueDate: "2026-12-17" });
    expect(gym.body.area).toBe("health");
    const badPatch = await request(app)
      .patch(`/api/tasks/${gym.body.id}`)
      .set(auth(token))
      .send({ area: 3 });
    expect(badPatch.status).toBe(400);
    await request(app).patch(`/api/tasks/${gym.body.id}`).set(auth(token)).send({ status: "done" });
    const list = await request(app).get("/api/tasks").set(auth(token));
    const next = list.body.find(
      (t: { title: string; status: string }) => t.title === "Gym" && t.status === "todo",
    );
    expect(next.area).toBe("health");
  });

  it("keeps an optional time on the due date and refuses a time with no date", async () => {
    const { app, token } = await authedApp();
    const plain = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Plain", dueDate: "2026-12-18" });
    expect(plain.body.dueTime).toBeNull();
    for (const dueTime of ["9:30", "24:00", "12:60", "noon", 930]) {
      const bad = await request(app)
        .post("/api/tasks")
        .set(auth(token))
        .send({ title: "Bad", dueDate: "2026-12-18", dueTime });
      expect(bad.status).toBe(400);
      expect(bad.body.error).toMatch(/dueTime must be a time/);
    }
    const noDate = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "No date", dueTime: "10:00" });
    expect(noDate.status).toBe(400);
    expect(noDate.body.error).toBe("dueTime needs a dueDate.");
    const noDatePatch = await request(app)
      .patch(
        `/api/tasks/${(await request(app).post("/api/tasks").set(auth(token)).send({ title: "Undated" })).body.id}`,
      )
      .set(auth(token))
      .send({ dueTime: "10:00" });
    expect(noDatePatch.status).toBe(400);

    const dentist = await request(app)
      .post("/api/tasks")
      .set(auth(token))
      .send({ title: "Dentist", dueDate: "2026-12-18", dueTime: "14:30", repeat: "monthly" });
    expect(dentist.status).toBe(201);
    expect(dentist.body.dueTime).toBe("14:30");
    const moved = await request(app)
      .patch(`/api/tasks/${dentist.body.id}`)
      .set(auth(token))
      .send({ dueTime: "08:05" });
    expect(moved.body.dueTime).toBe("08:05");
    await request(app)
      .patch(`/api/tasks/${dentist.body.id}`)
      .set(auth(token))
      .send({ status: "done" });
    const list = await request(app).get("/api/tasks").set(auth(token));
    const next = list.body.find(
      (t: { title: string; status: string }) => t.title === "Dentist" && t.status === "todo",
    );
    expect(next).toMatchObject({ dueDate: "2027-01-18", dueTime: "08:05" });
    const undated = await request(app)
      .patch(`/api/tasks/${next.id}`)
      .set(auth(token))
      .send({ dueDate: null });
    expect(undated.body.dueTime).toBeNull();
  });
});
