import bcrypt from "bcryptjs";
import { type Request, type Response, Router } from "express";
import { type AuthedRequest, requireAuth, signToken } from "../auth.js";
import { toPublicUser } from "../types.js";
import type { UserStore } from "../users.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const DISPLAY_NAME_MAX_LENGTH = 100;

function parseCredentials(body: unknown): { email?: string; password?: string; error?: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "Request body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.email !== "string" || !EMAIL_RE.test(b.email.trim())) {
    return { error: "email must be a valid email address." };
  }
  if (typeof b.password !== "string" || b.password.length < MIN_PASSWORD_LENGTH) {
    return { error: "password must be at least 8 characters." };
  }
  return { email: b.email.trim().toLowerCase(), password: b.password };
}

/** Optional display name: a short string, or null to clear it. */
function parseDisplayName(body: unknown): { displayName?: string | null; error?: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "Request body must be a JSON object." };
  }
  const value = (body as Record<string, unknown>).displayName;
  if (value === undefined) return {};
  if (value === null) return { displayName: null };
  if (typeof value !== "string") return { error: "displayName must be a string." };
  const trimmed = value.trim();
  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return { error: `displayName must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.` };
  }
  return { displayName: trimmed === "" ? null : trimmed };
}

export function authRouter(userStore: UserStore, jwtSecret: string): Router {
  const router = Router();

  router.post("/register", async (req: Request, res: Response) => {
    const { email, password, error } = parseCredentials(req.body);
    if (error || !email || !password) {
      res.status(400).json({ error });
      return;
    }
    const { displayName, error: nameError } = parseDisplayName(req.body);
    if (nameError) {
      res.status(400).json({ error: nameError });
      return;
    }
    const existing = await userStore.findByEmail(email);
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    // bcrypt, 10 rounds. Only the hash is stored, never the password.
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userStore.create(email, passwordHash, displayName ?? null);
    res
      .status(201)
      .json({ token: signToken(user.id, user.email, jwtSecret), user: toPublicUser(user) });
  });

  router.post("/login", async (req: Request, res: Response) => {
    const { email, password, error } = parseCredentials(req.body);
    if (error || !email || !password) {
      res.status(400).json({ error });
      return;
    }
    const user = await userStore.findByEmail(email);
    // Same message either way, so nobody can probe which emails exist.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    res.json({ token: signToken(user.id, user.email, jwtSecret), user: toPublicUser(user) });
  });

  // The logged-in user's profile: display name and email. Used by the
  // header account menu so it can show (and change) the display name.
  router.get("/me", requireAuth(jwtSecret), async (req: Request, res: Response) => {
    const user = await userStore.findById((req as AuthedRequest).userId);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json(toPublicUser(user));
  });

  router.patch("/me", requireAuth(jwtSecret), async (req: Request, res: Response) => {
    const { displayName, error } = parseDisplayName(req.body);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    if (displayName === undefined) {
      res.status(400).json({ error: "displayName is required." });
      return;
    }
    const user = await userStore.updateDisplayName((req as AuthedRequest).userId, displayName);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json(toPublicUser(user));
  });

  return router;
}
