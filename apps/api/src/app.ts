import cors from "cors";
import express, { type Express } from "express";
import { getJwtSecret, requireAuth } from "./auth.js";
import { authRouter } from "./routes/auth.js";
import { demoRouter } from "./routes/demo.js";
import { tasksRouter } from "./routes/tasks.js";
import { createStore, type TaskStore } from "./store.js";
import { createUserStore, type UserStore } from "./users.js";

export function createApp(
  store: TaskStore = createStore(),
  userStore: UserStore = createUserStore(),
  jwtSecret: string = getJwtSecret(),
): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api/auth", authRouter(userStore, jwtSecret));
  // One-click demo: creates/seeds the shared demo account and returns a token.
  app.use("/api/auth/demo", demoRouter(userStore, store, jwtSecret));
  // Tasks are private: every /api/tasks route requires a Bearer token,
  // and the store only ever returns the logged-in user's tasks.
  app.use("/api/tasks", requireAuth(jwtSecret), tasksRouter(store));
  return app;
}
