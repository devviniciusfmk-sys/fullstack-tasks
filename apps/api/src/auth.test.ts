import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { getJwtSecret } from "./auth.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryUserStore } from "./users.js";

const TEST_SECRET = "test-secret";

function freshApp() {
  return createApp(new MemoryTaskStore(), new MemoryUserStore(), TEST_SECRET);
}

describe("auth", () => {
  it("registers a user and returns a token, without the password hash", async () => {
    const app = freshApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).toEqual({ id: 1, email: "ana@example.com", displayName: null });
    expect(res.body.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
  });

  it("rejects a duplicate email", async () => {
    const app = freshApp();
    await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });
    expect(res.status).toBe(409);
  });

  it("rejects a bad email and a short password", async () => {
    const app = freshApp();
    const badEmail = await request(app)
      .post("/api/auth/register")
      .send({ email: "not-an-email", password: "password123" });
    expect(badEmail.status).toBe(400);
    const shortPassword = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "short" });
    expect(shortPassword.status).toBe(400);
  });

  it("logs in with the right password and rejects the wrong one", async () => {
    const app = freshApp();
    await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });

    const ok = await request(app)
      .post("/api/auth/login")
      .send({ email: "ana@example.com", password: "password123" });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe("string");

    // The token works for tasks.
    const tasks = await request(app)
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${ok.body.token as string}` });
    expect(tasks.status).toBe(200);

    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: "ana@example.com", password: "wrong-password" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toBe("Email or password is incorrect.");

    // Same message for an email that does not exist.
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "password123" });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toBe("Email or password is incorrect.");
  });

  it("saves an optional display name on register and returns it on login", async () => {
    const app = freshApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123", displayName: "Ana" });
    expect(res.status).toBe(201);
    expect(res.body.user.displayName).toBe("Ana");

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "ana@example.com", password: "password123" });
    expect(login.body.user.displayName).toBe("Ana");
  });

  it("rejects a display name over 100 characters", async () => {
    const app = freshApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123", displayName: "A".repeat(101) });
    expect(res.status).toBe(400);
  });

  it("lets the logged-in user read and change their display name", async () => {
    const app = freshApp();
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ email: "ana@example.com", password: "password123" });
    const token = registered.body.token as string;

    const me = await request(app)
      .get("/api/auth/me")
      .set({ Authorization: `Bearer ${token}` });
    expect(me.status).toBe(200);
    expect(me.body).toEqual({ id: 1, email: "ana@example.com", displayName: null });

    const updated = await request(app)
      .patch("/api/auth/me")
      .set({ Authorization: `Bearer ${token}` })
      .send({ displayName: "  Ana Souza  " });
    expect(updated.status).toBe(200);
    expect(updated.body.displayName).toBe("Ana Souza");

    const cleared = await request(app)
      .patch("/api/auth/me")
      .set({ Authorization: `Bearer ${token}` })
      .send({ displayName: "" });
    expect(cleared.status).toBe(200);
    expect(cleared.body.displayName).toBeNull();
  });

  it("rejects profile reads and updates without a token", async () => {
    const app = freshApp();
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).patch("/api/auth/me").send({ displayName: "Ana" })).status).toBe(
      401,
    );
  });

  it("refuses to start in production without JWT_SECRET", () => {
    expect(() => getJwtSecret({ NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
    expect(getJwtSecret({ NODE_ENV: "production", JWT_SECRET: "long-secret" })).toBe("long-secret");
  });
});
