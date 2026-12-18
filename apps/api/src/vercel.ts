import { attachDatabasePool } from "@vercel/functions";
import type { Request, Response } from "express";
import { createApp } from "./app.js";
import { sharedPool } from "./db.js";
import { applyMigrations } from "./migration.js";

// On Vercel the whole API runs as one function (api/index.js points here).
// A new instance runs the migrations once before its first request: they are
// idempotent and take a lock, so instances starting together take turns.
const url = process.env.DATABASE_URL;
if (url) attachDatabasePool(sharedPool(url));
const ready = url ? applyMigrations(sharedPool(url)) : Promise.resolve();
const app = createApp();

export default async function handler(req: Request, res: Response): Promise<void> {
  await ready;
  app(req, res);
}
