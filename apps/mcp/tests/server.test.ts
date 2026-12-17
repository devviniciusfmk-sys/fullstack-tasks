import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../api/src/app.js";
import { MemoryTaskStore } from "../../api/src/store.js";
import { MemoryTokenStore } from "../../api/src/tokens.js";
import { MemoryUserStore } from "../../api/src/users.js";
import { loadConfig } from "../src/config.js";
import { buildServer } from "../src/server.js";

// These tests run the real NextUp API (in-memory stores) on a free port and
// talk to it through the MCP server, the same path Claude or Codex would use.

let api: Server;
let apiUrl: string;
let jwt: string;
let client: Client;
let closeMcp: () => Promise<void>;

async function call(path: string, init: RequestInit & { token?: string } = {}) {
  const res = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
  });
  return res.json();
}

function textOf(result: unknown): string {
  return (result as { content: { text: string }[] }).content.map((c) => c.text).join("\n");
}

function jsonOf<T>(result: unknown): T {
  return JSON.parse(textOf(result)) as T;
}

async function connect(token: string) {
  const server = buildServer(loadConfig({ NEXTUP_TOKEN: token, NEXTUP_API_URL: apiUrl }));
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test-client", version: "1.0.0" });
  await server.connect(serverSide);
  await client.connect(clientSide);
  closeMcp = async () => {
    await client.close();
    await server.close();
  };
}

beforeEach(async () => {
  const app = createApp(new MemoryTaskStore(), new MemoryUserStore(), "test", new MemoryTokenStore());
  api = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => api.once("listening", resolve));
  apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  const user = await call("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: "ana@example.com", password: "password123" }),
  });
  jwt = user.token;
  const created = await call("/api/auth/tokens", {
    method: "POST",
    token: jwt,
    body: JSON.stringify({ name: "test" }),
  });
  await connect(created.token);
});

afterEach(async () => {
  await closeMcp?.();
  await new Promise((resolve) => api.close(resolve));
});

describe("nextup-mcp", () => {
  it("lists four tools, two of them read-only", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_task",
      "complete_task",
      "list_tasks",
      "whats_next",
    ]);
    const readOnly = tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name);
    expect(readOnly.sort()).toEqual(["list_tasks", "whats_next"]);
  });

  it("adds tasks and picks the next one with the same rule as the app", async () => {
    await client.callTool({ name: "add_task", arguments: { title: "Reply to emails" } });
    await client.callTool({
      name: "add_task",
      arguments: { title: "Send the invoice", priority: "high", dueDate: "2026-12-18" },
    });

    const next = jsonOf<{ task: { title: string }; reason: string }>(
      await client.callTool({ name: "whats_next", arguments: {} }),
    );
    expect(next.task.title).toBe("Send the invoice");
    expect(next.reason).toBe("Highest priority unfinished task");

    // The task really is in the user's list, as seen by the web app.
    const tasks = await call("/api/tasks", { token: jwt });
    expect(tasks.map((t: { title: string }) => t.title).sort()).toEqual([
      "Reply to emails",
      "Send the invoice",
    ]);
  });

  it("completes a task and filters the list", async () => {
    const added = jsonOf<{ id: number }>(
      await client.callTool({ name: "add_task", arguments: { title: "Water the plants" } }),
    );
    const done = jsonOf<{ status: string }>(
      await client.callTool({ name: "complete_task", arguments: { id: added.id } }),
    );
    expect(done.status).toBe("done");

    const todo = jsonOf<unknown[]>(
      await client.callTool({ name: "list_tasks", arguments: { status: "todo" } }),
    );
    expect(todo).toHaveLength(0);
    expect(textOf(await client.callTool({ name: "whats_next", arguments: {} }))).toMatch(
      /Nothing left/,
    );
  });

  it("returns a readable error instead of crashing", async () => {
    const missing = await client.callTool({ name: "complete_task", arguments: { id: 999 } });
    expect(missing.isError).toBe(true);
    expect(textOf(missing)).toMatch(/not found/i);
  });

  it("explains a revoked token", async () => {
    await closeMcp();
    await connect("nxt_revoked-or-wrong");
    const result = await client.callTool({ name: "whats_next", arguments: {} });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/refused the token/);
  });
});

describe("config", () => {
  it("needs an nxt_ token and trims the API URL", () => {
    expect(() => loadConfig({})).toThrow(/NEXTUP_TOKEN is missing/);
    const config = loadConfig({ NEXTUP_TOKEN: "nxt_abc", NEXTUP_API_URL: "https://x.test/" });
    expect(config.apiUrl).toBe("https://x.test");
  });

  it("refuses plain http except to this machine, so the token never crosses the network in clear", () => {
    const token = { NEXTUP_TOKEN: "nxt_abc" };
    expect(() => loadConfig({ ...token, NEXTUP_API_URL: "http://api.example.com" })).toThrow(
      /https/,
    );
    expect(() => loadConfig({ ...token, NEXTUP_API_URL: "ftp://x.test" })).toThrow(/https/);
    expect(() => loadConfig({ ...token, NEXTUP_API_URL: "not a url" })).toThrow(/valid URL/);
    for (const local of ["http://localhost:3001", "http://127.0.0.1:3001", "http://[::1]:3001"]) {
      expect(loadConfig({ ...token, NEXTUP_API_URL: local }).apiUrl).toBe(local);
    }
  });
});
