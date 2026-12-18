import { createHash, randomBytes } from "node:crypto";
import type { Pool } from "pg";
import { sharedPool } from "./db.js";

/**
 * Personal access tokens. They let a script or an AI agent (the NextUp MCP
 * server) call the API as one user, without that user's password.
 *
 * The plain token ("nxt_" + 32 random bytes) is returned once, when it is
 * created. The database keeps only its SHA-256 hash and a short prefix to
 * show in the list. A random 256-bit token does not need a slow hash like
 * bcrypt: nobody can guess it, so a fast hash is enough and keeps the
 * lookup on every request cheap.
 */
export const TOKEN_PREFIX = "nxt_";
export const MAX_TOKENS_PER_USER = 10;

export interface AccessToken {
  id: number;
  userId: number;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface TokenStore {
  /**
   * Saves a token unless the user already has `max`. Returns null when the
   * user is at the limit. The count and the insert happen together, so two
   * requests at the same time cannot both take the last slot.
   */
  create(
    userId: number,
    name: string,
    tokenHash: string,
    prefix: string,
    max: number,
  ): Promise<AccessToken | null>;
  listByUser(userId: number): Promise<AccessToken[]>;
  /** Finds the owner of a token by its hash and stamps last_used_at. */
  useToken(tokenHash: string): Promise<number | null>;
  delete(userId: number, id: number): Promise<boolean>;
}

export function newToken(): { token: string; hash: string; prefix: string } {
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token), prefix: token.slice(0, TOKEN_PREFIX.length + 4) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** In-memory store for local dev and tests. */
export class MemoryTokenStore implements TokenStore {
  private rows: (AccessToken & { tokenHash: string })[] = [];
  private nextId = 1;

  // Node runs this method without awaiting in between, so the count and
  // the push cannot interleave with another request.
  async create(userId: number, name: string, tokenHash: string, prefix: string, max: number) {
    if (this.rows.filter((r) => r.userId === userId).length >= max) return null;
    const row = {
      id: this.nextId++,
      userId,
      name,
      prefix,
      tokenHash,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    this.rows.push(row);
    return publicToken(row);
  }

  async listByUser(userId: number) {
    return this.rows.filter((r) => r.userId === userId).map(publicToken);
  }

  async useToken(tokenHash: string) {
    const row = this.rows.find((r) => r.tokenHash === tokenHash);
    if (!row) return null;
    row.lastUsedAt = new Date().toISOString();
    return row.userId;
  }

  async delete(userId: number, id: number) {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => !(r.id === id && r.userId === userId));
    return this.rows.length < before;
  }
}

function publicToken(row: AccessToken & { tokenHash: string }): AccessToken {
  const { tokenHash: _hash, ...rest } = row;
  return rest;
}

/** PostgreSQL store. Table created by migrations/009_add_access_tokens.sql. */
export class PgTokenStore implements TokenStore {
  constructor(private pool: Pool) {}

  async create(userId: number, name: string, tokenHash: string, prefix: string, max: number) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Lock the user's row: a second create for the same user waits here
      // until this one commits, then counts again.
      await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId]);
      const { rows: count } = await client.query(
        "SELECT count(*)::int AS n FROM access_tokens WHERE user_id = $1",
        [userId],
      );
      if (count[0].n >= max) {
        await client.query("ROLLBACK");
        return null;
      }
      const { rows } = await client.query(
        `INSERT INTO access_tokens (user_id, name, token_hash, prefix)
         VALUES ($1, $2, $3, $4)
         RETURNING id, user_id, name, prefix, created_at, last_used_at`,
        [userId, name, tokenHash, prefix],
      );
      await client.query("COMMIT");
      return rowToToken(rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async listByUser(userId: number) {
    const { rows } = await this.pool.query(
      `SELECT id, user_id, name, prefix, created_at, last_used_at
       FROM access_tokens WHERE user_id = $1 ORDER BY id`,
      [userId],
    );
    return rows.map(rowToToken);
  }

  async useToken(tokenHash: string) {
    const { rows } = await this.pool.query(
      `UPDATE access_tokens SET last_used_at = now() WHERE token_hash = $1 RETURNING user_id`,
      [tokenHash],
    );
    return rows.length ? (rows[0].user_id as number) : null;
  }

  async delete(userId: number, id: number) {
    const { rowCount } = await this.pool.query(
      "DELETE FROM access_tokens WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    return (rowCount ?? 0) > 0;
  }
}

function rowToToken(row: Record<string, unknown>): AccessToken {
  return {
    id: row.id as number,
    userId: row.user_id as number,
    name: row.name as string,
    prefix: row.prefix as string,
    createdAt: (row.created_at as Date).toISOString(),
    lastUsedAt: row.last_used_at ? (row.last_used_at as Date).toISOString() : null,
  };
}

export function createTokenStore(): TokenStore {
  const url = process.env.DATABASE_URL;
  if (!url) return new MemoryTokenStore();
  return new PgTokenStore(sharedPool(url));
}
