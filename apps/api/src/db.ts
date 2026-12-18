import { Pool } from "pg";

const pools = new Map<string, Pool>();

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
      max: Number(process.env.PG_POOL_MAX ?? 10),
      // Close idle connections soon: a sleeping serverless instance keeps nothing open.
      idleTimeoutMillis: 5000,
    });
    pools.set(url, pool);
  }
  return pool;
}
