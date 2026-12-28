import type { IncomingMessage, ServerResponse } from "node:http";
import { attachDatabasePool } from "@vercel/functions";
import { createApp } from "./app.js";
import { sharedPool } from "./db.js";
import { applyMigrations } from "./migration.js";

// On Vercel the whole API runs as one function (apps/web/api/index.ts points here).

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

/** The settings the function cannot run without. In memory mode data would be lost. */
export const REQUIRED_ENV = ["DATABASE_URL", "JWT_SECRET"] as const;

export function missingEnv(env: NodeJS.ProcessEnv): string[] {
  return REQUIRED_ENV.filter((name) => !env[name]?.trim());
}

function unavailable(res: ServerResponse, error: string, retryAfter?: number): void {
  res.statusCode = 503;
  res.setHeader("Content-Type", "application/json");
  if (retryAfter) res.setHeader("Retry-After", String(retryAfter));
  res.end(JSON.stringify({ error }));
}

interface Options {
  env: NodeJS.ProcessEnv;
  /** Runs the migrations; a new instance calls it before its first request. */
  migrate: () => Promise<void>;
  makeApp: () => Handler;
  /** Wait this long after a failed start before trying again. */
  retryAfterMs?: number;
  now?: () => number;
}

/**
 * Builds the function handler. A new instance migrates once before serving.
 * If that fails (the database is waking up, another instance holds the lock),
 * the request gets a 503 and a later request tries again: a failed start is
 * never kept for the life of the instance. Requests that arrive together share
 * one attempt.
 */
export function createHandler({
  env,
  migrate,
  makeApp,
  retryAfterMs = 2000,
  now = Date.now,
}: Options): Handler {
  const missing = missingEnv(env);
  let app: Handler | null = null;
  let starting: Promise<void> | null = null;
  let failedAt = Number.NEGATIVE_INFINITY;

  function start(): Promise<void> {
    if (app) return Promise.resolve();
    if (!starting) {
      if (now() - failedAt < retryAfterMs) return Promise.reject(new Error("cooling down"));
      starting = migrate()
        .then(() => {
          app = makeApp();
        })
        // One catch for both steps: a failing makeApp() is retried like a failing migration.
        .catch((error: unknown) => {
          failedAt = now();
          starting = null;
          const code = (error as { code?: string }).code ?? "no code";
          console.error(`NextUp API: start failed (${code}), will retry.`);
          throw error;
        });
    }
    return starting;
  }

  return async (req, res) => {
    if (missing.length > 0) {
      // Names only, never values.
      console.error(`NextUp API: missing ${missing.join(", ")}.`);
      unavailable(res, "The server is not configured yet.");
      return;
    }
    try {
      await start();
    } catch {
      unavailable(res, "The server is starting. Try again in a moment.", 2);
      return;
    }
    (app as Handler)(req, res);
  };
}

const url = process.env.DATABASE_URL?.trim();
if (url) attachDatabasePool(sharedPool(url));

export default createHandler({
  env: process.env,
  migrate: () => applyMigrations(sharedPool(url as string)),
  makeApp: () => createApp(),
});
