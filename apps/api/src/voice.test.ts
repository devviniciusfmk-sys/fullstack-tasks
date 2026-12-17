import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { MemoryTaskStore } from "./store.js";
import { MemoryTokenStore } from "./tokens.js";
import { MemoryUserStore } from "./users.js";
import {
  audioType,
  createTranscriber,
  GroqTranscriber,
  isAudio,
  type Transcriber,
  TranscriberError,
  whisperLanguage,
} from "./voice.js";

// A clip that starts like a real WebM file (EBML header) followed by padding.
const WEBM = Buffer.concat([Buffer.from("1a45dfa3", "hex"), Buffer.alloc(60)]);

async function setup(transcriber: Transcriber | null) {
  const app = createApp(
    new MemoryTaskStore(),
    new MemoryUserStore(),
    "test-secret",
    new MemoryTokenStore(),
    null,
    transcriber,
  );
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: "ana@example.com", password: "password123" });
  return { app, auth: { Authorization: `Bearer ${res.body.token}` } };
}

describe("POST /api/tasks/from-voice", () => {
  it("returns the text and saves nothing", async () => {
    const transcribe = vi.fn().mockResolvedValue("call the bank tomorrow");
    const { app, auth } = await setup({ transcribe });
    const res = await request(app)
      .post("/api/tasks/from-voice?lang=pt-BR")
      .set(auth)
      .set("Content-Type", "audio/webm;codecs=opus")
      .send(WEBM);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ text: "call the bank tomorrow" });
    expect(transcribe).toHaveBeenCalledWith(WEBM, "audio/webm", "pt");
    expect((await request(app).get("/api/tasks").set(auth)).body).toHaveLength(0);
  });

  it("needs a login and real audio, and checks it before using the limit", async () => {
    const transcribe = vi.fn();
    const { app, auth } = await setup({ transcribe });
    const anon = await request(app)
      .post("/api/tasks/from-voice")
      .set("Content-Type", "audio/webm")
      .send(WEBM);
    expect(anon.status).toBe(401);
    const fake = await request(app)
      .post("/api/tasks/from-voice")
      .set(auth)
      .set("Content-Type", "audio/webm")
      .send(Buffer.from("not audio at all, just some text"));
    expect(fake.status).toBe(400);
    const wrongType = await request(app)
      .post("/api/tasks/from-voice")
      .set(auth)
      .set("Content-Type", "text/plain")
      .send("hello");
    expect(wrongType.status).toBe(400);
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("says when the server has no key, and the features route tells the app", async () => {
    const { app, auth } = await setup(null);
    const res = await request(app)
      .post("/api/tasks/from-voice")
      .set(auth)
      .set("Content-Type", "audio/webm")
      .send(WEBM);
    expect(res.status).toBe(503);
    expect((await request(app).get("/api/features")).body.voiceTranscribe).toBe(false);
  });

  it("stops at the daily limit", async () => {
    vi.stubEnv("VOICE_DAILY_LIMIT", "2");
    try {
      const { app, auth } = await setup({ transcribe: vi.fn().mockResolvedValue("ok") });
      const send = () =>
        request(app)
          .post("/api/tasks/from-voice")
          .set(auth)
          .set("Content-Type", "audio/webm")
          .send(WEBM);
      expect((await send()).status).toBe(200);
      expect((await send()).status).toBe(200);
      expect((await send()).status).toBe(429);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("turns a speech service failure into a 502 with a plain message", async () => {
    const transcribe = vi.fn().mockRejectedValue(new TranscriberError("busy"));
    const { app, auth } = await setup({ transcribe });
    const res = await request(app)
      .post("/api/tasks/from-voice")
      .set(auth)
      .set("Content-Type", "audio/webm")
      .send(WEBM);
    expect(res.status).toBe(502);
    expect(res.body.error).toBe("busy");
  });
});

describe("audio checks", () => {
  it("knows each format by its first bytes", () => {
    expect(isAudio("audio/webm", WEBM)).toBe(true);
    expect(isAudio("audio/ogg", Buffer.concat([Buffer.from("OggS"), Buffer.alloc(20)]))).toBe(true);
    const mp4 = Buffer.concat([Buffer.alloc(4), Buffer.from("ftypM4A "), Buffer.alloc(20)]);
    expect(isAudio("audio/mp4", mp4)).toBe(true);
    const wav = Buffer.concat([Buffer.from("RIFF\0\0\0\0WAVE"), Buffer.alloc(20)]);
    expect(isAudio("audio/wav", wav)).toBe(true);
    expect(isAudio("audio/ogg", WEBM)).toBe(false);
    expect(isAudio("audio/webm", Buffer.from("1a45dfa3", "hex"))).toBe(false);
  });

  it("reads the type and the language hint", () => {
    expect(audioType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(audioType("video/webm")).toBeNull();
    expect(whisperLanguage("pt-BR")).toBe("pt");
    expect(whisperLanguage("x")).toBeNull();
    expect(whisperLanguage(undefined)).toBeNull();
  });

  it("is off without a key", () => {
    expect(createTranscriber({})).toBeNull();
    expect(createTranscriber({ GROQ_API_KEY: "k" })).toBeInstanceOf(GroqTranscriber);
  });
});

describe("GroqTranscriber", () => {
  it("sends the clip as a form and returns the trimmed text", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ text: "  hi  " })));
    const t = new GroqTranscriber("key", "whisper-large-v3-turbo", fetchFn);
    expect(await t.transcribe(WEBM, "audio/webm", "en")).toBe("hi");
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect(init.headers).toEqual({ Authorization: "Bearer key" });
    const form = init.body as FormData;
    expect(form.get("model")).toBe("whisper-large-v3-turbo");
    expect(form.get("language")).toBe("en");
    expect((form.get("file") as File).name).toBe("voice.webm");
  });

  it("turns errors into a TranscriberError", async () => {
    const busy = new GroqTranscriber(
      "k",
      "m",
      vi.fn().mockResolvedValue(new Response("", { status: 429 })),
    );
    await expect(busy.transcribe(WEBM, "audio/webm", null)).rejects.toThrow(/busy/);
    const down = new GroqTranscriber("k", "m", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(down.transcribe(WEBM, "audio/webm", null)).rejects.toBeInstanceOf(
      TranscriberError,
    );
  });
});
