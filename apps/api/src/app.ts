import cors from "cors";
import express, { type Express } from "express";
import { getJwtSecret, requireAuth } from "./auth.js";
import { createPhotoReader, type PhotoReader, parseDailyLimit } from "./photo.js";
import { authRouter } from "./routes/auth.js";
import { demoRouter } from "./routes/demo.js";
import { photoRouter } from "./routes/photo.js";
import { tasksRouter } from "./routes/tasks.js";
import { tokensRouter } from "./routes/tokens.js";
import { voiceRouter } from "./routes/voice.js";
import { createStore, type TaskStore } from "./store.js";
import { createTokenStore, type TokenStore } from "./tokens.js";
import { createDailyLimit, type DailyLimit } from "./usage.js";
import { createUserStore, type UserStore } from "./users.js";
import { createTranscriber, type Transcriber } from "./voice.js";

export function createApp(
  store: TaskStore = createStore(),
  userStore: UserStore = createUserStore(),
  jwtSecret: string = getJwtSecret(),
  tokenStore: TokenStore = createTokenStore(),
  photoReader: PhotoReader | null = createPhotoReader(),
  transcriber: Transcriber | null = createTranscriber(),
  limits: { photo: DailyLimit; voice: DailyLimit } = {
    photo: createDailyLimit("photo", parseDailyLimit(process.env.PHOTO_DAILY_LIMIT)),
    voice: createDailyLimit(
      "voice",
      parseDailyLimit(process.env.VOICE_DAILY_LIMIT, "VOICE_DAILY_LIMIT", 30),
    ),
  },
): Express {
  const app = express();
  app.use(cors());
  // Before the global JSON parser: photos and audio need a bigger body limit.
  app.use(
    "/api/tasks/from-photo",
    requireAuth(jwtSecret, tokenStore),
    photoRouter(photoReader, limits.photo),
  );
  app.use(
    "/api/tasks/from-voice",
    requireAuth(jwtSecret, tokenStore),
    voiceRouter(transcriber, limits.voice),
  );
  app.use(express.json());
  // /api/health is the same check under /api, the only path routed to the API on Vercel.
  app.get(["/health", "/api/health"], (_req, res) => {
    res.json({ status: "ok" });
  });
  // Which optional features this server has, so the app can hide a button.
  app.get("/api/features", (_req, res) => {
    res.json({ photoImport: photoReader !== null, voiceTranscribe: transcriber !== null });
  });
  app.use("/api/auth/tokens", tokensRouter(userStore, tokenStore, jwtSecret));
  app.use("/api/auth", authRouter(userStore, jwtSecret));
  // One-click demo: creates/seeds the shared demo account and returns a token.
  app.use("/api/auth/demo", demoRouter(userStore, store, jwtSecret));
  // Tasks are private: every /api/tasks route requires a Bearer token,
  // and the store only ever returns the logged-in user's tasks. Personal
  // access tokens (for the MCP server) work here too.
  app.use("/api/tasks", requireAuth(jwtSecret, tokenStore), tasksRouter(store));
  return app;
}
