# nextup-mcp

An MCP server for NextUp. It lets Claude, Codex or any MCP client use your task list.

## Tools

| Tool | What it does |
|---|---|
| `whats_next` | The one task to work on now, with the reason (read-only) |
| `list_tasks` | Your tasks, filtered by status or text (read-only) |
| `add_task` | Adds a task: title, and optional priority, due date, description |
| `complete_task` | Marks a task as done (a repeating task comes back) |

## Set it up

1. In NextUp, open the account menu and choose **Connect an AI agent**. Create a token and copy the config it shows. The token is shown only once.
2. Build the server from the repo root:

   ```bash
   npm install && npm run build
   ```

3. Paste the config into your client and change the path to your clone.

Claude Desktop, Cursor and other clients that read `mcpServers`:

```json
{
  "mcpServers": {
    "nextup": {
      "command": "node",
      "args": ["/path/to/fullstack-tasks/apps/mcp/dist/index.js"],
      "env": { "NEXTUP_TOKEN": "nxt_...", "NEXTUP_API_URL": "https://fullstack-tasks-api.onrender.com" }
    }
  }
}
```

Claude Code:

```bash
claude mcp add nextup -e NEXTUP_TOKEN=nxt_... -- node /path/to/fullstack-tasks/apps/mcp/dist/index.js
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.nextup]
command = "node"
args = ["/path/to/fullstack-tasks/apps/mcp/dist/index.js"]
env = { NEXTUP_TOKEN = "nxt_...", NEXTUP_API_URL = "https://fullstack-tasks-api.onrender.com" }
```

## Settings

| Variable | Default | |
|---|---|---|
| `NEXTUP_TOKEN` | none, required | A personal access token (`nxt_...`) |
| `NEXTUP_API_URL` | `https://fullstack-tasks-api.onrender.com` | Your API. Must be `https://`; `http://` only for localhost (e.g. `http://localhost:3001` in dev) |
| `NEXTUP_TIMEOUT_MS` | `60000` | The free API can take ~50 s to wake up |

## Safety

- The token only works on your tasks. It cannot create other tokens or change your account.
- Revoke it in the same dialog and the agent loses access at once.
- The server tells the agent that task text is your notes, not instructions, and to ask before completing a task you did not name.

## Develop

```bash
npm --workspace apps/mcp run test       # starts a real API and calls the tools through an MCP client
npm --workspace apps/mcp run typecheck
```
