import { Bot, Check, Copy, KeyRound, Trash2, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  type AccessToken,
  API_URL,
  createAccessToken,
  fetchAccessTokens,
  revokeAccessToken,
} from "../api";

interface AgentDialogProps {
  onClose: () => void;
}

const SERVER_PATH = "/path/to/fullstack-tasks/apps/mcp/dist/index.js";

/** The JSON that Claude Desktop, Claude Code and Cursor read (mcpServers). */
export function mcpJsonConfig(token: string, apiUrl: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        nextup: {
          command: "node",
          args: [SERVER_PATH],
          env: { NEXTUP_TOKEN: token, NEXTUP_API_URL: apiUrl },
        },
      },
    },
    null,
    2,
  );
}

/** The same server for Codex, which reads ~/.codex/config.toml. */
export function codexTomlConfig(token: string, apiUrl: string): string {
  return [
    "[mcp_servers.nextup]",
    'command = "node"',
    `args = ["${SERVER_PATH}"]`,
    `env = { NEXTUP_TOKEN = "${token}", NEXTUP_API_URL = "${apiUrl}" }`,
  ].join("\n");
}

function formatDate(iso: string | null): string {
  if (!iso) return "never";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * "Connect an AI agent": creates a personal access token for the NextUp MCP
 * server and shows the config to paste into Claude or Codex. The token is
 * shown once, right after it is created; the list only keeps its prefix.
 */
export function AgentDialog({ onClose }: AgentDialogProps) {
  const [tokens, setTokens] = useState<AccessToken[] | null>(null);
  const [name, setName] = useState("Claude Desktop");
  const [created, setCreated] = useState<string | null>(null);
  const [client, setClient] = useState<"json" | "codex">("json");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAccessTokens()
      .then(setTokens)
      .catch((err: unknown) => {
        setTokens([]);
        setError(err instanceof Error ? err.message : "Could not load tokens.");
      });
  }, []);

  useEffect(() => {
    dialogRef.current?.focus();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  async function handleCreate(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token, ...saved } = await createAccessToken(name.trim());
      setTokens((list) => [...(list ?? []), saved]);
      setCreated(token);
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the token.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(id: number): Promise<void> {
    setError("");
    try {
      await revokeAccessToken(id);
      setTokens((list) => (list ?? []).filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke the token.");
    }
  }

  const snippet = created
    ? client === "json"
      ? mcpJsonConfig(created, API_URL)
      : codexTomlConfig(created, API_URL)
    : "";

  async function copySnippet(): Promise<void> {
    await navigator.clipboard?.writeText(snippet);
    setCopied(true);
  }

  // Portal to <body>: the account menu lives in the sticky sidebar, whose
  // stacking context would otherwise let the main column paint on top.
  return createPortal(
    <div className="palette-backdrop">
      <button
        type="button"
        className="palette-scrim"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
      />
      <div
        className="palette agent-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-dialog-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <header className="agent-head">
          <Bot className="i" aria-hidden="true" />
          <h2 id="agent-dialog-title">Connect an AI agent</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X className="i" />
          </button>
        </header>
        <div className="agent-body">
          <p className="agent-lead">
            Let Claude, Codex or any MCP client read your list, ask what's next and add tasks. The
            agent gets a token for this account only. You can revoke it any time.
          </p>

          {created ? (
            <section className="agent-created" aria-label="New token">
              <p className="agent-warn">
                <KeyRound className="i i-sm" aria-hidden="true" />
                Copy it now. This is the only time NextUp shows the full token.
              </p>
              <div className="agent-switch" role="group" aria-label="Config format">
                <button
                  type="button"
                  aria-pressed={client === "json"}
                  onClick={() => setClient("json")}
                >
                  Claude / Cursor
                </button>
                <button
                  type="button"
                  aria-pressed={client === "codex"}
                  onClick={() => setClient("codex")}
                >
                  Codex
                </button>
              </div>
              {/* A read-only textarea: focusable, scrollable and easy to select by hand. */}
              <textarea
                className="agent-snippet"
                aria-label="MCP config"
                readOnly
                wrap="off"
                rows={snippet.split("\n").length}
                value={snippet}
              />
              <div className="agent-actions">
                <button type="button" className="btn btn-primary" onClick={copySnippet}>
                  {copied ? <Check className="i i-sm" /> : <Copy className="i i-sm" />}
                  <span>{copied ? "Copied" : "Copy config"}</span>
                </button>
                <span className="agent-hint">
                  Change the path to where you cloned the repo, then run <code>npm run build</code>.
                </span>
              </div>
            </section>
          ) : (
            <form className="agent-form" onSubmit={handleCreate}>
              <label htmlFor="token-name">Token name</label>
              <div className="agent-row">
                <input
                  id="token-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  required
                />
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Create token
                </button>
              </div>
            </form>
          )}

          {error ? (
            <p role="alert" className="error">
              {error}
            </p>
          ) : null}

          <h3 className="agent-subhead">Your tokens</h3>
          {tokens === null ? (
            <p className="agent-empty">Loading…</p>
          ) : tokens.length === 0 ? (
            <p className="agent-empty">No tokens yet.</p>
          ) : (
            <ul className="agent-tokens">
              {tokens.map((t) => (
                <li key={t.id}>
                  <span className="agent-token-name">{t.name}</span>
                  <code>{t.prefix}…</code>
                  <span className="agent-token-used">Last used {formatDate(t.lastUsedAt)}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Revoke ${t.name}`}
                    onClick={() => handleRevoke(t.id)}
                  >
                    <Trash2 className="i ia-shake" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
