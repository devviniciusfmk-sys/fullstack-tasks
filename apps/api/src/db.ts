import { Pool } from "pg";

const pools = new Map<string, Pool>();

/** Hard ceiling per instance: Neon's free plan allows about 100 connections in total. */
const MAX_POOL = 20;

/** PG_POOL_MAX as a whole number from 1 to 20; anything else falls back to 10. */
export function poolSize(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 10;
  return Math.min(n, MAX_POOL);
}

/**
 * One connection pool per database URL, shared by every store. Before this,
 * each store opened its own pool, so one server held up to 40 connections.
 * On Vercel many small instances run at once, so a small shared pool matters.
 */
export function sharedPool(url: string): Pool {
  let pool = pools.get(url);
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: poolSize(process.env.PG_POOL_MAX),
      // Close idle connections soon: a sleeping serverless instance keeps nothing open.
      idleTimeoutMillis: 5000,
      // Don't wait forever for a connection, or for a slot in a full pool.
      connectionTimeoutMillis: 5000,
    });
    // An idle connection can be closed by the server (a restart, Neon scaling
    // to zero). Without a listener that error would crash the process. The pool
    // drops the broken client by itself; the next query opens a new one.
    pool.on("error", (error: Error & { code?: string }) => {
      console.error(`Postgres pool: idle connection closed (${error.code ?? "no code"}).`);
    });
    pools.set(url, pool);
  }
  return pool;
}
