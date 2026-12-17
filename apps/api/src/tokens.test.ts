import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { MemoryTaskStore } from "./store.js";
import { MAX_TOKENS_PER_USER, MemoryTokenStore } from "./tokens.js";
import { MemoryUserStore } from "./users.js";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function setup() {
  const tokens = new MemoryTokenStore();
  const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), "test-secret", tokens);
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: "ana@example.com", password: "password123" });
  return { app, tokens, jwt: res.body.token as string };
}

describe("personal access tokens", () => {
  it("creates a token that works on the tasks API and shows it only once", async () => {
    const { app, jwt } = await setup();
    const created = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(jwt))
      .send({ name: "Claude Desktop" });
    expect(created.status).toBe(201);
    expect(created.body.token).toMatch(/^nxt_[\w-]{43}$/);
    expect(created.body.prefix).toBe(created.body.token.slice(0, 8));

    const add = await request(app)
      .post("/api/tasks")
      .set(bearer(created.body.token))
      .send({ title: "Added by an agent" });
    expect(add.status).toBe(201);

    const list = await request(app).get("/api/auth/tokens").set(bearer(jwt));
    expect(list.body).toHaveLength(1);
    expect(list.body[0].name).toBe("Claude Desktop");
    expect(list.body[0].token).toBeUndefined();
    expect(list.body[0].tokenHash).toBeUndefined();
    expect(list.body[0].lastUsedAt).not.toBeNull();
  });

  it("rejects an unknown token and a revoked token", async () => {
    const { app, jwt } = await setup();
    const bad = await request(app).get("/api/tasks").set(bearer("nxt_not-a-real-token"));
    expect(bad.status).toBe(401);

    const created = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(jwt))
      .send({ name: "Codex" });
    const del = await request(app).delete(`/api/auth/tokens/${created.body.id}`).set(bearer(jwt));
    expect(del.status).toBe(204);
    const after = await request(app).get("/api/tasks").set(bearer(created.body.token));
    expect(after.status).toBe(401);
  });

  it("does not let an access token manage tokens", async () => {
    const { app, jwt } = await setup();
    const created = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(jwt))
      .send({ name: "Codex" });
    const res = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(created.body.token))
      .send({ name: "Another" });
    expect(res.status).toBe(401);
  });

  it("validates the name and caps the number of tokens", async () => {
    const { app, jwt } = await setup();
    const empty = await request(app).post("/api/auth/tokens").set(bearer(jwt)).send({ name: " " });
    expect(empty.status).toBe(400);
    for (let i = 0; i < MAX_TOKENS_PER_USER; i++) {
      await request(app)
        .post("/api/auth/tokens")
        .set(bearer(jwt))
        .send({ name: `t${i}` });
    }
    const extra = await request(app).post("/api/auth/tokens").set(bearer(jwt)).send({ name: "x" });
    expect(extra.status).toBe(409);
  });

  it("refuses tokens on the shared demo account", async () => {
    const { app } = await setup();
    const demo = await request(app).post("/api/auth/demo").send({});
    const res = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(demo.body.token))
      .send({ name: "Claude" });
    expect(res.status).toBe(403);
  });

  it("only deletes the caller's own tokens", async () => {
    const { app, jwt } = await setup();
    const created = await request(app)
      .post("/api/auth/tokens")
      .set(bearer(jwt))
      .send({ name: "Mine" });
    const other = await request(app)
      .post("/api/auth/register")
      .send({ email: "bia@example.com", password: "password123" });
    const res = await request(app)
      .delete(`/api/auth/tokens/${created.body.id}`)
      .set(bearer(other.body.token));
    expect(res.status).toBe(404);
  });
});
