#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { ConfigError, loadConfig } from "./config.js";
import { buildServer, SERVER_NAME, SERVER_VERSION } from "./server.js";

try {
  const config = loadConfig();
  await buildServer(config).connect(new StdioServerTransport());
  // stdout carries the MCP protocol, so logs go to stderr.
  process.stderr.write(`${SERVER_NAME} ${SERVER_VERSION} ready, API ${config.apiUrl}\n`);
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
