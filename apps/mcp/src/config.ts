/** Settings come from the environment, so an MCP client config can set them. */
export interface Config {
  /** Base URL of the NextUp API, without a trailing slash. */
  apiUrl: string;
  /** A personal access token ("nxt_..."), created in the app under Account → AI agents. */
  token: string;
  requestTimeoutMs: number;
}

export const DEFAULT_API_URL = "https://fullstack-tasks-api.onrender.com";

export class ConfigError extends Error {}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const token = env.NEXTUP_TOKEN?.trim() ?? "";
  if (!token.startsWith("nxt_")) {
    throw new ConfigError(
      "NEXTUP_TOKEN is missing. Create one in NextUp (account menu → Connect an AI agent) and set it in your MCP client config.",
    );
  }
  const apiUrl = (env.NEXTUP_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, "");
  if (!/^https?:\/\//.test(apiUrl)) {
    throw new ConfigError("NEXTUP_API_URL must start with http:// or https://.");
  }
  // The free Render API sleeps when idle and can take ~50 s to wake up.
  const requestTimeoutMs = Number(env.NEXTUP_TIMEOUT_MS) || 60_000;
  return { apiUrl, token, requestTimeoutMs };
}
