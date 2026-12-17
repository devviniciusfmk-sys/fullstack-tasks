import express, { type Request, type Response, Router } from "express";
import type { AuthedRequest } from "../auth.js";
import type { DailyLimit } from "../usage.js";
import {
  audioType,
  inspectAudio,
  isAudio,
  MAX_AUDIO_BYTES,
  type Transcriber,
  TranscriberError,
  whisperLanguage,
} from "../voice.js";

/**
 * POST /api/tasks/from-voice: the body is the raw audio clip, the
 * Content-Type says its format, and `?lang=pt` is a hint. Returns
 * `{ text }`. Nothing is saved.
 */
export function voiceRouter(transcriber: Transcriber | null, limit: DailyLimit): Router {
  const router = Router();
  router.use(express.raw({ type: () => true, limit: MAX_AUDIO_BYTES }));

  router.post("/", async (req: Request, res: Response) => {
    if (!transcriber) {
      res.status(503).json({ error: "Voice on the server is not set up." });
      return;
    }
    const type = audioType(req.headers["content-type"]);
    const audio = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!type || !isAudio(type, audio)) {
      res.status(400).json({ error: "Send a short WebM, Ogg, MP4 or WAV audio clip." });
      return;
    }
    // Before the daily limit: a clip that cannot be read or is too long
    // never uses one of the user's clips.
    const check = await inspectAudio(type, audio);
    if (!check.ok) {
      res.status(400).json({
        error:
          check.reason === "too-long"
            ? "Voice clips can be up to 15 seconds."
            : "This audio clip could not be read. Try again.",
      });
      return;
    }
    if (!(await limit.take((req as AuthedRequest).userId))) {
      res
        .status(429)
        .json({ error: `You can send up to ${limit.max} voice clips a day. Try tomorrow.` });
      return;
    }
    try {
      res.json({
        text: await transcriber.transcribe(audio, type, whisperLanguage(req.query.lang)),
      });
    } catch (error) {
      if (error instanceof TranscriberError) {
        res.status(502).json({ error: error.message });
        return;
      }
      throw error;
    }
  });

  return router;
}
