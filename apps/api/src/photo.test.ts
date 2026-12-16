import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import {
  cleanDrafts,
  createPhotoReader,
  DailyLimit,
  OpenRouterPhotoReader,
  type PhotoReader,
  parseModelJson,
} from "./photo.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryTokenStore } from "./tokens.js";
import { MemoryUserStore } from "./users.js";

const IMAGE = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

async function setup(reader: PhotoReader | null) {
  const app = createApp(
    new MemoryTaskStore(),
    new MemoryUserStore(),
    "test-secret",
    new MemoryTokenStore(),
    reader,
  );
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: "ana@example.com", password: "password123" });
  return { app, auth: { Authorization: `Bearer ${res.body.token}` } };
}

describe("POST /api/tasks/from-photo", () => {
  it("returns drafts and saves nothing", async () => {
    const read = vi
      .fn()
      .mockResolvedValue([
        { title: "Dentist appointment", dueDate: "2026-12-18", priority: "high", notes: "14:30" },
      ]);
    const { app, auth } = await setup({ read });
    const res = await request(app)
      .post("/api/tasks/from-photo")
      .set(auth)
      .send({ image: IMAGE, today: "2026-12-16" });
    expect(res.status).toBe(200);
    expect(res.body.drafts[0].title).toBe("Dentist appointment");
    expect(read).toHaveBeenCalledWith(IMAGE, "2026-12-16");
    const tasks = await request(app).get("/api/tasks").set(auth);
    expect(tasks.body).toHaveLength(0);
  });

  it("needs a login and a real image", async () => {
    const { app, auth } = await setup({ read: vi.fn() });
    expect((await request(app).post("/api/tasks/from-photo").send({ image: IMAGE })).status).toBe(
      401,
    );
    const bad = await request(app)
      .post("/api/tasks/from-photo")
      .set(auth)
      .send({ image: "data:text/html;base64,PGgxPg==" });
    expect(bad.status).toBe(400);
  });

  it("answers 503 when the server has no key, and says so in /api/features", async () => {
    const { app, auth } = await setup(null);
    expect((await request(app).get("/api/features")).body).toEqual({ photoImport: false });
    const res = await request(app).post("/api/tasks/from-photo").set(auth).send({ image: IMAGE });
    expect(res.status).toBe(503);
  });

  it("stops after the daily limit", async () => {
    const { app, auth } = await setup({ read: vi.fn().mockResolvedValue([]) });
    for (let i = 0; i < 10; i++) {
      await request(app).post("/api/tasks/from-photo").set(auth).send({ image: IMAGE });
    }
    const res = await request(app).post("/api/tasks/from-photo").set(auth).send({ image: IMAGE });
    expect(res.status).toBe(429);
  });
});

describe("photo helpers", () => {
  it("cleans what the model returns", () => {
    const drafts = cleanDrafts({
      tasks: [
        { title: "  Pay the water bill ", dueDate: "2026-02-30", priority: "urgent", notes: " " },
        { title: "", dueDate: null, priority: "low", notes: null },
        "not an object",
        { title: "Call Ana", dueDate: "2026-12-20", priority: "low", notes: "about the lease" },
      ],
    });
    expect(drafts).toEqual([
      { title: "Pay the water bill", dueDate: null, priority: "medium", notes: null },
      { title: "Call Ana", dueDate: "2026-12-20", priority: "low", notes: "about the lease" },
    ]);
    expect(cleanDrafts(null)).toEqual([]);
  });

  it("reads JSON even inside a code fence", () => {
    expect(parseModelJson('```json\n{"tasks": []}\n```')).toEqual({ tasks: [] });
    expect(parseModelJson("no json here")).toBeNull();
  });

  it("only allows free models unless paid ones are allowed", () => {
    expect(createPhotoReader({})).toBeNull();
    expect(createPhotoReader({ OPENROUTER_API_KEY: "k", PHOTO_MODELS: "openai/gpt-5" })).toBeNull();
    expect(createPhotoReader({ OPENROUTER_API_KEY: "k" })).not.toBeNull();
    expect(
      createPhotoReader({
        OPENROUTER_API_KEY: "k",
        PHOTO_MODELS: "openai/gpt-5",
        ALLOW_PAID_MODELS: "1",
      }),
    ).not.toBeNull();
  });

  it("falls back to the next model when one fails", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({
          choices: [
            {
              message: {
                content:
                  '{"tasks":[{"title":"Renew passport","dueDate":null,"priority":"medium","notes":null}]}',
              },
            },
          ],
        }),
      );
    const reader = new OpenRouterPhotoReader("k", ["a:free", "b:free"], fetchImpl);
    const drafts = await reader.read(IMAGE, "2026-12-16");
    expect(drafts.map((d) => d.title)).toEqual(["Renew passport"]);
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body).model).toBe("b:free");
  });

  it("resets the daily limit on a new day", () => {
    let now = new Date("2026-12-16T10:00:00Z");
    const limit = new DailyLimit(1, () => now);
    expect(limit.take(1)).toBe(true);
    expect(limit.take(1)).toBe(false);
    expect(limit.take(2)).toBe(true);
    now = new Date("2026-12-17T00:01:00Z");
    expect(limit.take(1)).toBe(true);
  });
});
