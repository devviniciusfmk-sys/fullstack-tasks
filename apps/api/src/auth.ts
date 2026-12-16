import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

/** A request that passed requireAuth. The user id comes from the JWT. */
export interface AuthedRequest extends Request {
  userId: number;
}

const DEV_SECRET = "dev-only-secret-change-me";
let warned = false;

/**
 * The JWT signing secret. In production set JWT_SECRET to a long random
 * value. Without it the API still runs for local dev, but it logs a warning
 * and uses an insecure, publicly known default — never deploy like that.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (!warned) {
    console.warn(
      "WARNING: JWT_SECRET is not set. Using an insecure dev-only default. Set JWT_SECRET before deploying.",
    );
    warned = true;
  }
  return DEV_SECRET;
}

/** Signed token, valid for 7 days. The user id is the token subject. */
export function signToken(userId: number, email: string, secret: string): string {
  return jwt.sign({ sub: userId, email }, secret, { expiresIn: "7d" });
}

/** Rejects requests without a valid Bearer token with 401. */
export function requireAuth(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Please log in." });
      return;
    }
    try {
      const payload = jwt.verify(header.slice("Bearer ".length), secret) as { sub: unknown };
      const userId = Number(payload.sub);
      if (!Number.isInteger(userId) || userId <= 0) throw new Error("Invalid token subject.");
      (req as AuthedRequest).userId = userId;
      next();
    } catch {
      res.status(401).json({ error: "Please log in again." });
    }
  };
}
