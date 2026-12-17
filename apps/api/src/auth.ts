import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { hashToken, TOKEN_PREFIX, type TokenStore } from "./tokens.js";

/** A request that passed requireAuth. The user id comes from the JWT. */
export interface AuthedRequest extends Request {
  userId: number;
}

const DEV_SECRET = "dev-only-secret-change-me";
let warned = false;

/**
 * The JWT signing secret. In production set JWT_SECRET to a long random
 * value. With NODE_ENV=production and no JWT_SECRET the API refuses to
 * start: the dev default is public, so anyone could sign a token as any
 * user. Locally it still runs, with a warning.
 */
export function getJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET;
  if (secret) return secret;
  if (env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is not set. Refusing to start in production without it.");
  }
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

/**
 * Rejects requests without a valid Bearer token with 401. With a token
 * store it also accepts personal access tokens ("nxt_..."), which is how
 * the MCP server calls the API. Routes that manage tokens leave the store
 * out on purpose: an access token can use tasks, but it cannot mint more
 * tokens.
 */
export function requireAuth(secret: string, tokens?: TokenStore) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Please log in." });
      return;
    }
    const raw = header.slice("Bearer ".length);
    if (tokens && raw.startsWith(TOKEN_PREFIX)) {
      const userId = await tokens.useToken(hashToken(raw));
      if (userId === null) {
        res.status(401).json({ error: "This access token is not valid. Create a new one." });
        return;
      }
      (req as AuthedRequest).userId = userId;
      next();
      return;
    }
    try {
      const payload = jwt.verify(raw, secret) as { sub: unknown };
      const userId = Number(payload.sub);
      if (!Number.isInteger(userId) || userId <= 0) throw new Error("Invalid token subject.");
      (req as AuthedRequest).userId = userId;
      next();
    } catch {
      res.status(401).json({ error: "Please log in again." });
    }
  };
}
