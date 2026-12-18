import type { Pool } from "pg";
import { sharedPool } from "./db.js";

/**
 * A daily cap per account for features that spend a shared free quota
 * (photo reads, voice clips). The day is the UTC date.
 */
export interface DailyLimit {
  readonly max: number;
  /** Uses one unit for this user. Resolves to false when today's units are gone. */
  take(userId: number): Promise<boolean>;
}

function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** In memory: for tests and for running without a database. A restart resets it. */
export class MemoryDailyLimit implements DailyLimit {
  private counts = new Map<string, number>();

  constructor(
    readonly max: number,
    private now: () => Date = () => new Date(),
  ) {}

  async take(userId: number): Promise<boolean> {
    const day = utcDay(this.now());
    const key = `${userId}:${day}`;
    const used = this.counts.get(key) ?? 0;
    if (used >= this.max) return false;
    // Drop yesterday's keys so the map does not grow forever.
    for (const k of this.counts.keys()) if (!k.endsWith(day)) this.counts.delete(k);
    this.counts.set(key, used + 1);
    return true;
  }
}

/**
 * In Postgres (table usage_counts, migration 010), so a restart or a
 * second instance does not reset the count. One statement adds one unit
 * only while the count is under the cap, so two requests at the same time
 * cannot both take the last unit.
 */
export class PgDailyLimit implements DailyLimit {
  constructor(
    private pool: Pool,
    private kind: string,
    readonly max: number,
    private now: () => Date = () => new Date(),
  ) {}

  async take(userId: number): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      `INSERT INTO usage_counts (user_id, kind, day, count)
       VALUES ($1, $2, $3, 1)
       ON CONFLICT (user_id, kind, day)
       DO UPDATE SET count = usage_counts.count + 1
       WHERE usage_counts.count < $4
       RETURNING count`,
      [userId, this.kind, utcDay(this.now()), this.max],
    );
    return rowCount === 1;
  }
}

export function createDailyLimit(kind: string, max: number): DailyLimit {
  const url = process.env.DATABASE_URL;
  if (!url) return new MemoryDailyLimit(max);
  return new PgDailyLimit(sharedPool(url), kind, max);
}
