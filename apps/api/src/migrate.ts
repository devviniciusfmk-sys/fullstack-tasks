import { Pool } from "pg";
import { applyMigrations, MIGRATIONS } from "./migration.js";

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("DATABASE_URL is not set. Nothing to migrate (in-memory store is used).");
    return;
  }
  const pool = new Pool({ connectionString: url });
  try {
    await applyMigrations(pool);
    console.log(`Migrations applied: ${MIGRATIONS.map((m) => m.name).join(", ")}.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
