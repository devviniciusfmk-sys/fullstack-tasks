import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AgentDialog, codexTomlConfig, mcpJsonConfig } from "./AgentDialog";

const api = vi.hoisted(() => ({
  fetchAccessTokens: vi.fn(),
  createAccessToken: vi.fn(),
  revokeAccessToken: vi.fn(),
}));

vi.mock("../api", () => ({ ...api, API_URL: "https://api.example.test" }));

const saved = {
  id: 7,
  name: "Claude Desktop",
  prefix: "nxt_abcd",
  createdAt: "2026-12-16T10:00:00.000Z",
  lastUsedAt: null,
};

function configText(): string {
  return (screen.getByLabelText("MCP config") as HTMLTextAreaElement).value;
}

beforeEach(() => {
  vi.resetAllMocks();
  api.fetchAccessTokens.mockResolvedValue([]);
});

describe("AgentDialog", () => {
  it("creates a token and shows the config once, with the token in it", async () => {
    api.createAccessToken.mockResolvedValue({ ...saved, token: "nxt_abcdSECRET" });
    render(<AgentDialog onClose={vi.fn()} />);
    expect(await screen.findByText("No tokens yet.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create token" }));
    expect(await screen.findByText(/only time NextUp shows the full token/)).toBeInTheDocument();
    expect(api.createAccessToken).toHaveBeenCalledWith("Claude Desktop");
    expect(configText()).toContain('"NEXTUP_TOKEN": "nxt_abcdSECRET"');
    // The list only shows the prefix.
    expect(screen.getByText("nxt_abcd…")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Codex" }));
    expect(configText()).toContain("[mcp_servers.nextup]");
  });

  it("revokes a token from the list", async () => {
    api.fetchAccessTokens.mockResolvedValue([saved]);
    api.revokeAccessToken.mockResolvedValue(undefined);
    render(<AgentDialog onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Revoke Claude Desktop" }));
    expect(await screen.findByText("No tokens yet.")).toBeInTheDocument();
    expect(api.revokeAccessToken).toHaveBeenCalledWith(7);
  });

  it("shows the API error, for example on the demo account", async () => {
    api.createAccessToken.mockRejectedValue(
      new Error("Create your own account to connect an AI agent."),
    );
    render(<AgentDialog onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create token" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Create your own account/);
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    render(<AgentDialog onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    await screen.findByText("No tokens yet.");
  });
});

describe("config snippets", () => {
  it("builds valid JSON and TOML for the MCP server", () => {
    const json = JSON.parse(mcpJsonConfig("nxt_x", "https://api.test"));
    expect(json.mcpServers.nextup.env).toEqual({
      NEXTUP_TOKEN: "nxt_x",
      NEXTUP_API_URL: "https://api.test",
    });
    expect(codexTomlConfig("nxt_x", "https://api.test")).toContain(
      'env = { NEXTUP_TOKEN = "nxt_x", NEXTUP_API_URL = "https://api.test" }',
    );
  });
});
