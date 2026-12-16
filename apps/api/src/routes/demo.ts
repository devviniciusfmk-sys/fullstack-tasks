import bcrypt from "bcryptjs";
import { type Request, type Response, Router } from "express";
import { signToken } from "../auth.js";
import { DEMO_EMAIL, demoTasks } from "../seed-data.js";
import type { TaskStore } from "../store.js";
import { toPublicUser } from "../types.js";
import type { UserStore } from "../users.js";

/**
 * Password of the shared demo account. Configurable with DEMO_PASSWORD; the
 * default only exists so the demo works out of the box in dev. The demo
 * account is public by design — anyone can open it from the login screen —
 * so nothing private should ever go in it, and it must never be used as a
 * real account.
 */
export function getDemoPassword(): string {
  return process.env.DEMO_PASSWORD ?? "demo-password-123";
}

export function demoRouter(userStore: UserStore, taskStore: TaskStore, jwtSecret: string): Router {
  const router = Router();

  // One click, no password typed anywhere: creates the demo account on
  // first use, seeds its 5 example tasks when the list is empty, and
  // returns a token, exactly like a login. The client may send its local
  // `today` so the seeded due dates land on the user's days, not the
  // server's UTC day.
  router.post("/", async (req: Request, res: Response) => {
    let user = await userStore.findByEmail(DEMO_EMAIL);
    if (!user) {
      const passwordHash = await bcrypt.hash(getDemoPassword(), 10);
      user = await userStore.create(DEMO_EMAIL, passwordHash);
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const today =
      typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : undefined;
    await taskStore.seedIfEmpty(user.id, demoTasks(today));
    // Show off subtasks: the README task gets two checklist steps.
    const tasks = await taskStore.list(user.id, {});
    const parent = tasks.find((t) => t.title === "Finish the portfolio README");
    if (parent && tasks.filter((t) => t.parentId === parent.id).length === 0) {
      await taskStore.create(user.id, {
        title: "Add the live demo link",
        status: "done",
        priority: "low",
        parentId: parent.id,
      });
      await taskStore.create(user.id, {
        title: "Take a fresh screenshot of the app",
        status: "todo",
        priority: "low",
        parentId: parent.id,
      });
    }
    res.json({
      token: signToken(user.id, user.email, jwtSecret),
      user: toPublicUser(user),
      demo: true,
    });
  });

  return router;
}
