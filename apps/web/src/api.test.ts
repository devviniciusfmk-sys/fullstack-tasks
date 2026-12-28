import { afterEach, describe, expect, it, vi } from "vitest";
import { enterDemo, SERVER_UNREACHABLE } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API errors", () => {
  it("turns a network failure into advice instead of 'Failed to fetch'", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(enterDemo()).rejects.toThrow(SERVER_UNREACHABLE);
  });

  it("gives the same advice when the host answers 502", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })));
    await expect(enterDemo()).rejects.toThrow(SERVER_UNREACHABLE);
  });

  it("keeps the API's own message for other errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "Demo is off." }, { status: 403 })),
    );
    await expect(enterDemo()).rejects.toThrow("Demo is off.");
  });
});
