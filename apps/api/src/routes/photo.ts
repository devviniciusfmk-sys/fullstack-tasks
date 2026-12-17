import express, { type Request, type Response, Router } from "express";
import type { AuthedRequest } from "../auth.js";
import { isImageDataUrl, type PhotoReader, PhotoReaderError } from "../photo.js";
import { isDueDate } from "../types.js";
import type { DailyLimit } from "../usage.js";

/**
 * POST /api/tasks/from-photo: returns task drafts read from a photo. It
 * never saves a task; the app shows the drafts and the user picks.
 * Mounted with its own 5 MB JSON limit, because the global one is 100 kB.
 */
export function photoRouter(reader: PhotoReader | null, limit: DailyLimit): Router {
  const router = Router();
  router.use(express.json({ limit: "5mb" }));

  router.post("/", async (req: Request, res: Response) => {
    if (!reader) {
      res.status(503).json({ error: "Photo import is not set up on this server." });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!isImageDataUrl(body.image)) {
      res
        .status(400)
        .json({ error: "image must be a real JPEG, PNG or WebP image, as a data URL under 3 MB." });
      return;
    }
    // A real calendar date only: "2026-02-30" would confuse the model.
    const today =
      typeof body.today === "string" && isDueDate(body.today)
        ? body.today
        : new Date().toISOString().slice(0, 10);
    if (!(await limit.take((req as AuthedRequest).userId))) {
      res
        .status(429)
        .json({ error: `You can read up to ${limit.max} photos a day. Try tomorrow.` });
      return;
    }
    try {
      res.json({ drafts: await reader.read(body.image, today) });
    } catch (error) {
      if (error instanceof PhotoReaderError) {
        res.status(502).json({ error: error.message });
        return;
      }
      throw error;
    }
  });

  return router;
}
