import { seedTasks } from "./seed-data.js";
import { createStore } from "./store.js";
import { createUserStore } from "./users.js";

/**
 * Loads the starter tasks into one existing account:
 *   SEED_USER_EMAIL=you@example.com npm run seed
 * The account must already exist (register first). Nothing is seeded when
 * the list for that account is not empty.
 */
async function main(): Promise<void> {
  const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
  if (!email) {
    console.log("Set SEED_USER_EMAIL to the account that should get the starter tasks.");
    return;
  }
  const userStore = createUserStore();
  const user = await userStore.findByEmail(email);
  if (!user) {
    console.error(`No account with email ${email}. Register first, then run the seed.`);
    process.exit(1);
  }
  const store = createStore();
  await store.seedIfEmpty(user.id, seedTasks);
  console.log(`Seed data inserted for ${email} (only if the task list was empty).`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
