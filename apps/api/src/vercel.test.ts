import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { poolSize } from "./db.js";
import { createHandler, missingEnv } from "./vercel.js";

const env = { DATABASE_URL: "postgres://db", JWT_SECRET: "secret" };

/** A tiny stand-in for Node's response, enough to read what the handler sent. */
function fakeRes() {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: "",
    setHeader(name: string, value: string) {
      res.headers[name.toLowerCase()] = value;
    },
    end(body?: string) {
      res.body = body ?? "";
    },
  };
  return res;
}
const call = async (handler: ReturnType<typeof createHandler>) => {
  const res = fakeRes();
  await handler({} as IncomingMessage, res as unknown as ServerResponse);
  return res;
};
const okApp = () => (_req: IncomingMessage, res: ServerResponse) => {
  res.end("ok");
};

describe("vercel handler", () => {
  it("refuses to run without DATABASE_URL or JWT_SECRET, and names only what is missing", async () => {
    expect(missingEnv({ JWT_SECRET: "x" })).toEqual(["DATABASE_URL"]);
    expect(missingEnv({ DATABASE_URL: "postgres://db", JWT_SECRET: "  " })).toEqual(["JWT_SECRET"]);
    const migrate = vi.fn(async () => {});
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call(createHandler({ env: {}, migrate, makeApp: okApp }));
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body)).toEqual({ error: "The server is not configured yet." });
    expect(migrate).not.toHaveBeenCalled();
    expect(errors.mock.calls[0][0]).toBe("NextUp API: missing DATABASE_URL, JWT_SECRET.");
    errors.mockRestore();
  });

  it("answers 503 when the first start fails and recovers on a later request", async () => {
    let clock = 0;
    const migrate = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(Object.assign(new Error("lock timeout"), { code: "55P03" }))
      .mockResolvedValue(undefined);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = createHandler({
      env,
      migrate,
      makeApp: okApp,
      retryAfterMs: 1000,
      now: () => clock,
    });

    const first = await call(handler);
    expect(first.statusCode).toBe(503);
    expect(first.headers["retry-after"]).toBe("2");
    expect(first.body).not.toContain("55P03");

    // Too soon: no new attempt yet.
    expect((await call(handler)).statusCode).toBe(503);
    expect(migrate).toHaveBeenCalledTimes(1);

    clock = 1500;
    const later = await call(handler);
    expect(later.body).toBe("ok");
    expect(migrate).toHaveBeenCalledTimes(2);
    errors.mockRestore();
  });

  it("retries when building the app fails after the migration", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = true;
    const makeApp = () => {
      if (fail) throw new Error("bad config");
      return okApp();
    };
    const handler = createHandler({ env, migrate: async () => {}, makeApp, retryAfterMs: 0 });
    expect((await call(handler)).statusCode).toBe(503);
    fail = false;
    expect((await call(handler)).body).toBe("ok");
    errors.mockRestore();
  });

  it("runs one start for requests that arrive together, and none after that", async () => {
    let finish = () => {};
    const migrate = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const handler = createHandler({ env, migrate, makeApp: okApp });
    const pending = [call(handler), call(handler), call(handler)];
    finish();
    const results = await Promise.all(pending);
    expect(results.map((r) => r.body)).toEqual(["ok", "ok", "ok"]);
    await call(handler);
    expect(migrate).toHaveBeenCalledTimes(1);
  });
});

describe("poolSize", () => {
  it("accepts 1 to 20 and falls back to 10 otherwise", () => {
    expect(poolSize(undefined)).toBe(10);
    expect(poolSize("4")).toBe(4);
    expect(poolSize("500")).toBe(20);
    for (const bad of ["-1", "0", "abc", "2.5", ""]) expect(poolSize(bad)).toBe(10);
  });
});
