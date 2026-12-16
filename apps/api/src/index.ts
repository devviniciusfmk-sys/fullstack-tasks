import { Pool } from "pg";
import { createApp } from "./app.js";
import { getJwtSecret } from "./auth.js";
import { applyMigrations } from "./migration.js";
import { createStore } from "./store.js";

const port = Number(process.env.PORT ?? 3001);

async function main(): Promise<void> {
  if (process.env.DATABASE_URL) {
    // Make `docker compose up` just work: create the tables first.
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await applyMigrations(pool);
    } finally {
      await pool.end();
    }
  }
  // No auto-seed: tasks belong to an account now, so a new account starts
  // with an empty list. Use `npm run seed` with SEED_USER_EMAIL to load
  // the starter tasks into an existing account.
  getJwtSecret();
  const store = createStore();
  const app = createApp(store);
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
