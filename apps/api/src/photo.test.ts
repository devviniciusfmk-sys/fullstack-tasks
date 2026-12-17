import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import {
  cleanDrafts,
  createPhotoReader,
  isImageDataUrl,
  OpenRouterPhotoReader,
  type PhotoReader,
  parseDailyLimit,
  parseModelJson,
} from "./photo.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryTokenStore } from "./tokens.js";
import { MemoryDailyLimit } from "./usage.js";
import { MemoryUserStore } from "./users.js";

// Small but real-looking images: the right first bytes, valid Base64.
const jpegBytes = Buffer.concat([Buffer.from("ffd8ffe000104a464946", "hex"), Buffer.alloc(8)]);
const IMAGE = `data:image/jpeg;base64,${jpegBytes.toString("base64")}`;
const PNG = `data:image/png;base64,${Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(8)]).toString("base64")}`;
const WEBP = `data:image/webp;base64,${Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "latin1").toString("base64")}`;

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
    expect((await request(app).get("/api/features")).body).toMatchObject({ photoImport: false });
    const res = await request(app).post("/api/tasks/from-photo").set(auth).send({ image: IMAGE });
    expect(res.status).toBe(503);
  });

  it("rejects fake images before using the limit or calling the model", async () => {
    const read = vi.fn().mockResolvedValue([]);
    const { app, auth } = await setup({ read });
    const fakes = [
      PNG.replace("data:image/png", "data:image/jpeg"), // PNG bytes labelled as JPEG
      "data:image/jpeg;base64,not*base64",
      "data:image/jpeg;base64,/9j/4AAQ", // too short to be an image
      `data:image/jpeg;base64,${Buffer.from("hello, this is text").toString("base64")}`,
    ];
    for (const image of fakes) {
      const res = await request(app).post("/api/tasks/from-photo").set(auth).send({ image });
      expect(res.status).toBe(400);
    }
    expect(read).not.toHaveBeenCalled();
    // The limit was not touched: 10 real reads still work.
    for (let i = 0; i < 10; i++) {
      const ok = await request(app).post("/api/tasks/from-photo").set(auth).send({ image: IMAGE });
      expect(ok.status).toBe(200);
    }
  });

  it("sends the server's date when the client's date is not a real day", async () => {
    const read = vi.fn().mockResolvedValue([]);
    const { app, auth } = await setup({ read });
    await request(app)
      .post("/api/tasks/from-photo")
      .set(auth)
      .send({ image: IMAGE, today: "2026-02-30" });
    expect(read.mock.calls[0][1]).not.toBe("2026-02-30");
    await request(app)
      .post("/api/tasks/from-photo")
      .set(auth)
      .send({ image: IMAGE, today: "2028-02-29" });
    expect(read.mock.calls[1][1]).toBe("2028-02-29");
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
        {
          title: "  Pay the water bill ",
          dueDate: "2026-02-30",
          dueTime: "10:00",
          priority: "urgent",
          notes: " ",
          area: "money",
        },
        { title: "", dueDate: null, priority: "low", notes: null },
        "not an object",
        {
          title: "Call Ana",
          dueDate: "2026-12-20",
          dueTime: "16:00",
          priority: "low",
          notes: "about the lease",
          area: "taxes",
        },
        { title: "Gym", dueDate: "2026-12-21", dueTime: "7am", priority: "low", notes: null },
      ],
    });
    expect(drafts).toEqual([
      {
        title: "Pay the water bill",
        // No real date, so the time has nowhere to go either.
        dueDate: null,
        dueTime: null,
        priority: "medium",
        notes: null,
        area: "money",
      },
      // An area outside the list becomes null, not an error.
      {
        title: "Call Ana",
        dueDate: "2026-12-20",
        dueTime: "16:00",
        priority: "low",
        notes: "about the lease",
        area: null,
      },
      {
        title: "Gym",
        dueDate: "2026-12-21",
        dueTime: null,
        priority: "low",
        notes: null,
        area: null,
      },
    ]);
    expect(cleanDrafts(null)).toEqual([]);
  });

  it("accepts the three image formats by their bytes", () => {
    expect(isImageDataUrl(IMAGE)).toBe(true);
    expect(isImageDataUrl(PNG)).toBe(true);
    expect(isImageDataUrl(WEBP)).toBe(true);
    expect(isImageDataUrl(WEBP.replace("image/webp", "image/png"))).toBe(false);
  });

  it("reads PHOTO_DAILY_LIMIT strictly", () => {
    expect(parseDailyLimit(undefined)).toBe(10);
    expect(parseDailyLimit("25")).toBe(25);
    for (const bad of ["0", "-3", "2.5", "Infinity", "lots", "1e9"]) {
      expect(() => parseDailyLimit(bad)).toThrow(/PHOTO_DAILY_LIMIT/);
    }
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

  it("resets the daily limit on a new day", async () => {
    let now = new Date("2026-12-16T10:00:00Z");
    const limit = new MemoryDailyLimit(1, () => now);
    expect(await limit.take(1)).toBe(true);
    expect(await limit.take(1)).toBe(false);
    expect(await limit.take(2)).toBe(true);
    now = new Date("2026-12-17T00:01:00Z");
    expect(await limit.take(1)).toBe(true);
  });
});
