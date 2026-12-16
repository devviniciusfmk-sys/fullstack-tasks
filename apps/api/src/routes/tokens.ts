import { type Request, type Response, Router } from "express";
import { type AuthedRequest, requireAuth } from "../auth.js";
import { DEMO_EMAIL } from "../seed-data.js";
import { MAX_TOKENS_PER_USER, newToken, type TokenStore } from "../tokens.js";
import type { UserStore } from "../users.js";

const NAME_MAX_LENGTH = 60;

/**
 * Personal access tokens for AI agents (the NextUp MCP server). Every route
 * needs a normal login (JWT). An access token cannot reach these routes,
 * so a leaked token cannot create more tokens.
 */
export function tokensRouter(userStore: UserStore, tokens: TokenStore, jwtSecret: string): Router {
  const router = Router();
  router.use(requireAuth(jwtSecret));

  router.get("/", async (req: Request, res: Response) => {
    res.json(await tokens.listByUser((req as AuthedRequest).userId));
  });

  router.post("/", async (req: Request, res: Response) => {
    const userId = (req as AuthedRequest).userId;
    const user = await userStore.findById(userId);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    // The demo account is shared by everyone who clicks "Try the demo".
    // A token there would give strangers a key to the same list.
    if (user.email === DEMO_EMAIL) {
      res.status(403).json({ error: "Create your own account to connect an AI agent." });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name === "" || name.length > NAME_MAX_LENGTH) {
      res.status(400).json({ error: `name must be 1 to ${NAME_MAX_LENGTH} characters.` });
      return;
    }
    if ((await tokens.listByUser(userId)).length >= MAX_TOKENS_PER_USER) {
      res.status(409).json({ error: `You can have up to ${MAX_TOKENS_PER_USER} tokens.` });
      return;
    }
    const { token, hash, prefix } = newToken();
    const saved = await tokens.create(userId, name, hash, prefix);
    // The only time the plain token leaves the server.
    res.status(201).json({ ...saved, token });
  });

  router.delete("/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const deleted =
      Number.isInteger(id) && (await tokens.delete((req as AuthedRequest).userId, id));
    if (!deleted) {
      res.status(404).json({ error: "Token not found." });
      return;
    }
    res.status(204).end();
  });

  return router;
}
