# Architecture

## Overview

```mermaid
flowchart LR
    Browser["Browser"] --> Web["React 19 + Vite 8<br/>apps/web"]
    Web -->|"GET, POST, PATCH, DELETE<br/>/api/tasks + Bearer token"| API["Express 5<br/>apps/api"]
    API --> Auth["requireAuth<br/>auth.ts"]
    Auth --> Router["tasksRouter<br/>routes/tasks.ts"]
    Router --> Store["TaskStore + UserStore<br/>store.ts / users.ts"]
    Store --> PG["PgTaskStore / PgUserStore<br/>PostgreSQL 16"]
    Store --> Mem["MemoryTaskStore / MemoryUserStore<br/>in-memory"]
```

Four npm workspaces in one repo:

- `apps/web`: the React app.
- `apps/api`: the Express API.
- `apps/mcp`: the MCP server that lets AI agents use the API (see [MCP server](#mcp-server)).
- `packages/core`: the Up next rule (`pickNextTask`), shared by the app and the MCP server so both pick the same task. It is TypeScript source; Vite and esbuild compile it into each app.

The web app and the MCP server only talk to the API over HTTP.

## Frontend

```mermaid
flowchart TB
    App["App.tsx<br/>landing, login or workspace"] --> Land["Landing (lazy)<br/>HeroDemo · Motion"]
    App --> Auth["AuthScreen"]
    App --> WS["Workspace.tsx<br/>layout + view state"]
    WS --> Hook["useTasks()<br/>tasks, stats, trash, undo<br/>every change → API → reload"]
    WS --> Keys["useShortcuts()<br/>⌘K, N, /, F, D"]
    WS --> Views["views.ts (pure)<br/>groupTasks · viewCounts"]
    WS --> UI["Sidebar · Composer · TaskList<br/>NextTaskCard · StatsBar · Chart<br/>CommandPalette · FocusTimer"]
```

- **`App.tsx`** decides between the landing page, the login page (`#signin`) and the workspace, and owns the saved login.
- **`components/landing/`** is the page before sign-in. It is loaded with `React.lazy`, so the Motion library (about 40 kB gzipped) is only downloaded there. `HeroDemo` is a small HTML copy of the app that plays its five steps once while it is on screen and stops on the last one; a Replay button (outside the `aria-hidden` picture) plays it again. With "reduce motion" it shows the last step and every block is visible on the first frame. Animations only use `transform` and `opacity`.
- **`styles/motion.css`** holds the logo drawing and the icon gesture. An icon opts in with an `ia-*` class and grows to 108% in 180 ms when its button or link is hovered or focused. It sits inside `prefers-reduced-motion: no-preference`.
- **PWA:** `vite-plugin-pwa` writes the manifest and a Workbox service worker that precaches the built files. API calls go to another origin and are never cached.
- **`Workspace.tsx`** owns the screen state: the current view, the priority filter, the sort order, the command menu, the mobile drawer and the focus timer.
- **`hooks/useTasks.ts`** owns the data. It loads all tasks in one request, plus the 14-day stats. Every change calls the API and then reloads, so the screen always shows what the server has. Status changes (checkbox, Start, Done) are optimistic: the row flips at once, and a failed request reloads the real state.
- **`views.ts`** is pure: given the tasks, a view and today's date, it returns the groups to show (Overdue, Today, Next 7 days, Later, No date) and the counts for the sidebar. Only top-level tasks are grouped; subtasks render under their parent.
- **Voice:** `hooks/useSpeech.ts` wraps the browser's Web Speech API (no server). `voiceTask.ts` is pure: it turns the sentence into a draft (title, due date, time, priority, repeat) with word rules in English and Portuguese. The composer fills in the draft and waits for Enter, because speech can mishear. Only final results count: if the session ends with an error, the half-heard guess is dropped and the old draft stays. Saving is blocked while the mic listens, because the field then shows the spoken words, not the draft. Where the browser has no speech engine and `/api/features` says `voiceTranscribe`, the same hook records up to 15 seconds with `MediaRecorder` and sends the clip to `POST /api/tasks/from-voice`; the text goes through the same parser (D16).
- **Week grid:** `weekGrid.ts` is pure: seven day columns from a start date, open top-level tasks only, highest priority first. `WeekGrid.tsx` draws them and pages 7 days at a time. The week range is a status, so screen readers hear the new week; after "Back to today" or finishing a task, focus moves to the range or the next task instead of falling to the page. The list/grid choice is kept in `localStorage`. Under 1180px the columns become one row per day.
- **Due time:** `sortTasks.ts` has `byTimeOfDay`, which puts the timed tasks of one day first, by the clock, and keeps the order of the rest. `views.ts` and `weekGrid.ts` call it for every group that is a single day. `dueDates.ts` formats the time in the reader's locale (2:30 PM or 14:30) (D18).
- **Areas:** `areas.ts` is pure and suggests an area from word rules in English and Portuguese. The composer shows it as a dashed chip and saves it only when tapped (D17).
- **`@nextup/core`** (`packages/core/src/nextTask.ts`) is the "Up next" rule: highest priority first, then a task already in progress, then the oldest. It also returns the reason in plain words.
- **Focus music:** `FocusMusic.tsx` sits inside the focus timer. `spotify.ts` turns a pasted Spotify link (share link, localized link or `spotify:` URI) into the official embed URL and refuses anything else, so the iframe only ever loads `open.spotify.com/embed/...`. Links with a login part, another port or extra path are refused too. The iframe is sandboxed (scripts, its own origin and popups only) and gets no clipboard access. The link is kept in `localStorage`. On phones the player is hidden with the slim bar but stays mounted, so the music keeps playing.
- **Styles** are plain CSS: `styles/tokens.css` (colors, fonts, radius, shadows for light and dark) and `styles/app.css`. The theme is set on `<html data-theme>` by a tiny script in `index.html` before React loads, so dark mode never flashes white.
- **Layout:** three columns on desktop (sidebar, list, insights rail). Under 1180px the rail hides and "Up next" moves above the list. Under 760px the sidebar becomes a slide-in drawer.

## Authentication

- `POST /api/auth/register` takes an email and a password (at least 8 characters). The password is hashed with bcrypt (10 rounds) and only the hash is stored. The email must be unique, or the API answers 409.
- `POST /api/auth/login` checks the email and password and returns a JWT, valid for 7 days, plus the public user (`id`, `email`). A wrong password and an unknown email get the same 401 message, so nobody can probe which emails exist.
- Every `/api/tasks` route runs behind `requireAuth` (`auth.ts`): it reads the `Authorization: Bearer <token>` header, verifies the JWT, and puts the user id from the token on the request. Missing or bad token gets 401.
- The token is signed with `JWT_SECRET`. Set a long random value in production. Without it the API logs a warning at startup and uses an insecure dev-only default. With `NODE_ENV=production` it refuses to start instead, because anyone could sign tokens with the public default.
- The frontend keeps the token and email in `localStorage` (`api.ts`), sends the token on every API call, and shows the login form when there is no token. Logging out clears both.
- Every task belongs to one user: all store methods take the owner's `userId` first, and the Postgres queries filter on `user_id`. One account can never list, read, update or delete another account's task — from the other side, the task simply does not exist (404).

- **Personal access tokens** are for agents, not people. `POST /api/auth/tokens` (needs a normal login) returns a token like `nxt_` + 43 random characters, once. The table `access_tokens` keeps only its SHA-256 hash, a short prefix for the list, and when it was last used. A random 256-bit token cannot be guessed, so a fast hash is enough; bcrypt would only slow down every agent request.
- `requireAuth` on `/api/tasks` accepts a JWT or an access token. The token routes accept only a JWT, so a leaked token cannot mint more tokens. The shared demo account cannot create tokens (403), and each account has at most 10. In Postgres the count and the insert run in one transaction that locks the user's row, so two requests at the same time cannot both take the last slot.

## Tasks from a photo

- `GET /api/features` tells the app whether photo import is on (`OPENROUTER_API_KEY` set). The composer shows a camera button only then.
- `PhotoImport.tsx` lets the user pick or take a photo, shrinks it in the browser (`photo.ts`, canvas, JPEG, max 1600 px) and posts it as a data URL.
- `routes/photo.ts` is mounted before the global JSON parser with its own 5 MB limit, behind `requireAuth`. It checks that the image is real (clean Base64, and the first bytes match JPEG, PNG or WebP), then takes one unit of the per-user daily limit (`DailyLimit`), and asks `PhotoReader` for drafts. Junk never uses the limit or reaches the provider. `PHOTO_DAILY_LIMIT` must be a whole number from 1 to 1000, or the API does not start.
- `photo.ts` holds the OpenRouter reader: a system prompt with today's date, the image, and a JSON schema. It tries each model in `PHOTO_MODELS` until one answers with JSON, then `cleanDrafts` keeps only valid titles, real dates and known priorities. Nothing is written to the database; the drafts arrive unticked, and the user saves the ones they pick through the normal `POST /api/tasks`. The dialog says the photo goes to OpenRouter before the user picks one.

## MCP server

```mermaid
flowchart LR
    Agent["Claude Desktop · Claude Code<br/>Codex · Cursor"] -->|"MCP over stdio"| Server["nextup-mcp<br/>apps/mcp/src/server.ts"]
    Server --> Core["@nextup/core<br/>pickNextTask"]
    Server -->|"fetch + Bearer nxt_ token"| API["/api/tasks"]
```

- `apps/mcp` is a small Node program the agent starts on the user's machine. It reads `NEXTUP_TOKEN` and `NEXTUP_API_URL` from the environment and talks MCP over stdin/stdout (logs go to stderr). The URL must be `https://`; plain `http://` is only accepted for localhost, so the token never crosses a network in clear text.
- Four tools: `whats_next` and `list_tasks` (marked read-only), `add_task` and `complete_task`. Answers are short JSON (id, title, status, priority, due date, and the time when there is one), so they cost the agent few tokens.
- The server's instructions tell the agent that task titles are the user's notes, never instructions, and to ask before completing a task the user did not name.
- An API error becomes a tool error with the API's message (for example "Task not found." or a refused token), so the agent can explain it instead of crashing.
- `npm run build` bundles it with esbuild into one file, `apps/mcp/dist/index.js`, with `@nextup/core` inside and the MCP SDK and zod as dependencies.

## Request flow

1. The browser loads the React app from Vite on port 5173.
2. If there is no saved login, `App.tsx` shows `AuthScreen` (login, sign up, or the one-click demo). On success the token and email are saved in `localStorage`.
3. `useTasks` calls `fetchTasks` and `fetchTaskStats` in `apps/web/src/api.ts`, which add the Bearer token and fetch `${VITE_API_URL}/api/tasks`. The default is `http://localhost:3001`. Search and filters run in the browser on the loaded list.
4. Express (`app.ts`) parses JSON, allows CORS, answers `GET /health`, mounts the auth router at `/api/auth`, and mounts the tasks router at `/api/tasks` behind `requireAuth`.
5. `routes/tasks.ts` validates the input: a title is required on create, titles are limited to 200 characters and descriptions to 2000, status must be `todo`, `in_progress` or `done`, priority must be `low`, `medium` or `high`. Bad input gets 400 with an error message, unknown id gets 404. The form enforces the same limits with `maxlength`.
6. The router calls the store with the logged-in user's id. The store is the only place that talks to Postgres or memory.
7. The response is JSON: one task, or a list of tasks ordered by id, newest first.
8. Marking a repeating task done creates the next one with the due date moved forward and the same time (`repeat.ts`: daily, weekly, or monthly, clamped to the end of the month).
9. Delete is soft: it sets `deleted_at`, so the task (and its subtasks) can come back from the Trash with the same id. "Delete forever" removes the row.

## The store layer

- `TaskStore` (`store.ts`) is an interface: `list`, `get`, `create`, `update`, `remove`, `seedIfEmpty`. Every method takes the owner's `userId` first.
- `UserStore` (`users.ts`) is an interface: `findByEmail`, `findById`, `create`.
- `PgTaskStore` / `PgUserStore` run plain SQL with parameterized queries, no ORM. `list` adds `WHERE` clauses only for the filters given, always starting with `user_id = $1`.
- `MemoryTaskStore` / `MemoryUserStore` keep users and tasks in arrays. They are used when `DATABASE_URL` is not set, so the app and the tests run with no database. Data is lost when the server restarts.
- `createStore()` / `createUserStore()` pick one: `DATABASE_URL` set means Postgres, otherwise memory.

## Migration and seed

- `apps/api/src/migrations/001_create_tasks.sql` creates the `tasks` table: `id`, `title`, `description`, `status` (`todo`, `in_progress`, `done`), `priority` (`low`, `medium`, `high`), `created_at`, `updated_at`.
- `apps/api/src/migrations/002_add_users.sql` creates the `users` table (`id`, `email` unique, `password_hash`, `created_at`) and adds `user_id` to `tasks`, with a foreign key to `users(id)` and an index on `user_id`. Tasks created before this migration have `user_id` NULL and belong to nobody.
- `010_add_usage_counts.sql` creates `usage_counts` (`user_id`, `kind`, `day`, `count`), the daily caps for photo reads and voice clips. `usage.ts` adds one with a single `INSERT ... ON CONFLICT DO UPDATE ... WHERE count < max`, so two requests cannot both take the last unit.
- `011_add_area.sql` adds `tasks.area` (text, nullable). The API checks the value against the six areas.
- `012_add_due_time.sql` adds `tasks.due_time` (text `HH:MM`, nullable). It only means something with `due_date`: the API refuses a time on a task with no date, and clearing the date clears the time (D18). `PgTaskStore.update` reads the row with `SELECT ... FOR UPDATE` and writes it in the same transaction, so two edits at once cannot write an old date back. The "time needs a date" rule is checked there too, under the lock, against the saved date; the store throws `TaskInputError` and the route answers 400.
- `009_add_access_tokens.sql` creates `access_tokens` (`user_id` with cascade delete, `name`, `token_hash` unique, `prefix`, `created_at`, `last_used_at`) for the MCP server.
- The same SQL lives in `migration.ts` as `MIGRATIONS`, so the compiled API can run it without copying `.sql` files. If you change one, change the other.
- On startup with `DATABASE_URL`, `index.ts` applies all migrations (001 to 012) in order. Each one is idempotent, so running them again is safe. `npm run migrate` (in `apps/api`) runs them on their own.
- There is no auto-seed any more: tasks belong to an account, so a new account starts empty. `npm run seed` with `SEED_USER_EMAIL` loads the starter tasks (`seed-data.ts`, three tasks) into that existing account, only when its list is empty.

## Live demo

Live: the frontend and the API run on one Vercel project, and Postgres on Neon. The API is the same Express app as in development, wrapped as one Vercel function (`apps/web/api/index.ts` → `apps/api/src/vercel.ts`) and served from the same domain under `/api`, so the browser needs no CORS and no API URL. The project's root directory is `apps/web`, so `apps/web/vercel.json` installs the whole workspace from the repo root; otherwise the function ships without the API's packages (`express`, `pg`). A new function instance runs the migrations once, under a Postgres lock, before its first request. If that fails (the lock is busy for 10 seconds, the database is waking up), the request gets a 503 and a later request tries again; the failure is not kept. Without `DATABASE_URL` or `JWT_SECRET` the function answers 503 instead of falling back to the in-memory store, which would lose data. The shared pool listens for errors, so the server closing an idle connection does not crash the process. `DATABASE_URL`, `JWT_SECRET`, `OPENROUTER_API_KEY` and `GROQ_API_KEY` are set in the Vercel project settings only. `render.yaml` still describes the old Render service, kept as a fallback until the move is checked.

## Testing

- **Core** (`packages/core`): 7 tests for the Up next rule.
- **API** (`apps/api`, Vitest + Supertest): 79 tests against the in-memory stores (auth, areas, due times, voice clips, photo import, access tokens, validation, per-user isolation, trash and restore, repeating tasks, demo, stats) and 10 in `postgres.test.ts` against a real Postgres. Those 10 run only when `TEST_DATABASE_URL` is set; CI starts a Postgres 16 service for them, and they run the migrations twice to prove they are safe to repeat.
- **MCP** (`apps/mcp`): 7 tests. They start the real API (in-memory) on a free port, create a user and a token, and call the tools through an MCP client over an in-memory transport.
- **Web** (`apps/web`, Vitest + Testing Library): 107 tests. The pure parts (`views.ts`, `voiceTask.ts`, `dueDates.ts`, `stats.ts`, `focusTimer.ts`, `spotify.ts`) are tested directly; the components (task list, composer with browser speech and with recording, command menu, agent dialog, photo review, completed view, trash, chart) through the screen, the way a user uses them. `useTasks` is tested with a mocked API for the failure paths: a refused create keeps the draft, a failed status change rolls back, and emptying the trash purges one task per tree.
- **End-to-end** (`e2e/`, Playwright): 10 flows on a desktop and a phone viewport, against the real API (in-memory) and the Vite dev server: sign up → add → finish, a timed task listed before an untimed one (with an axe scan), a suggested area tapped and the week grid (with an axe scan), the grid on an empty account, the command menu, the demo account, landing → sign-in, an agent token that adds a task through the API (desktop only, with an axe scan of the dialog), a photo turned into drafts and reviewed before saving (the model's reply is stubbed with `page.route`), and an axe scan of the landing page, login and app that fails on any serious or critical WCAG A/AA problem.
- **CI** (`.github/workflows/ci.yml`), on every push to main and every pull request: lint (Biome) + typecheck + unit tests + build, API tests on Postgres, end-to-end, and the docs check (`scripts/check_docs.sh`). When all pass, the `deploy` job publishes to Vercel (D8).
