# NextUp

A small task manager that tells you what to do next, and why. React, Node and PostgreSQL, in TypeScript.

[![CI](https://github.com/devviniciusfmk-sys/fullstack-tasks/actions/workflows/ci.yml/badge.svg)](https://github.com/devviniciusfmk-sys/fullstack-tasks/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Live demo:** https://nextup.ambern.dev (click "Try the demo", no account needed)

![NextUp, Today view in light mode](docs/screenshots/today-light.png)

A 20 second tour, made with Remotion from real screenshots ([source](video/)):

![NextUp tour](docs/nextup-video.gif)

## The problem

I kept opening my task list and not knowing where to start. A long list shows everything I could do, but not what I should do now. I also wanted a project in the stack that junior fullstack jobs ask for (React, Node, Postgres, tests, CI), built the way a real team would build it.

So NextUp has one opinion: it picks one task for you, with a rule you can read in one sentence (highest priority first, finish what you started, then the oldest), and it tells you the reason in plain words.

## What it does

- **Landing page:** before you sign in, a short page shows the app working (a small animated copy of the real screen), the rule behind Up next and the main features. It respects "reduce motion".
- **Up next:** one suggested task and the reason, with Start, Focus and Done buttons.
- **Views in the sidebar:** All tasks, Today, Next 7 days, Overdue, Completed and Trash, each with a live count.
- **Grouped list:** Overdue, Today, Next 7 days, Later and No date, so the urgent things are always on top.
- **Week grid:** Next 7 days can also show as seven day columns, starting today, with arrows to page a week at a time. The choice is remembered. Only tasks with a date show in the grid; the list still has everything.
- **Areas, suggested and never forced:** a task can have one area (Work, Personal, Health, Home, Money, Learning). While you type, the composer suggests one from the words ("dentist" → Health?), and it is saved only if you tap it. The photo reader suggests an area for each draft too.
- **Quick add:** type a title and press Enter. Priority, Today / Tomorrow, a date and repeat are one click each.
- **Add by voice:** press the mic and say "send the invoice tomorrow, high priority". The draft fills in (title, day, priority, repeat) and you press Enter to save. English and Portuguese. It uses the browser's own speech engine first (Chrome, Edge, Safari), so the words show while you talk and there is no server cost. Where the browser has none (Firefox, some installed PWAs), the app records a short clip and the server turns it into text with Groq's Whisper model, 30 clips a day per account. Without a Groq key on the server, those browsers just do not show the mic.
- **Use it from Claude or Codex (MCP):** NextUp ships an MCP server ([apps/mcp](apps/mcp)). Create a token in the account menu ("Connect an AI agent"), paste the config it shows, and ask your agent "what should I do next?" or "add 'call the bank' for tomorrow". The agent gets four tools: `whats_next`, `list_tasks`, `add_task`, `complete_task`. Tokens can be revoked any time.
- **Tasks from a photo:** take a photo of an appointment card, a bill or a note. A vision model on the server suggests up to 5 tasks (title, date, priority, details). None is ticked at first: you read, edit and pick before anything is saved. The screen says before you pick a photo that it goes to OpenRouter. It runs on the server's OpenRouter key with free models only and a daily limit per account (10 by default). Without a key on the server, the camera button does not show.
- **Command menu (⌘K / Ctrl+K):** search tasks, jump to a view, toggle dark mode, or type a new task and press Enter.
- **Subtasks, due dates and repeating tasks** (daily, weekly, monthly). A repeating task comes back when you finish it.
- **An optional time on the due date:** a dentist at 2:30 PM shows the time in the list and in the week grid. In each day, tasks with a time come first, in clock order, and the rest follow. Voice understands "at 3pm" and "às 14h", and the photo reader picks up a time it sees next to a date.
- **Focus timer** (25/5, 50/10 or custom) that counts sessions per task, with **focus music**: paste a Spotify playlist link once and the Spotify player sits inside the timer. It is Spotify's own embed, so there is no login to NextUp's side; full tracks play when you are logged in to Spotify in the browser, otherwise previews.
- **Progress panel and a 14-day chart** with your completion streak.
- **Safe delete:** delete asks first, then you get 5 seconds to undo, and the Trash keeps it until you empty it.
- **Accounts:** email and password (bcrypt + JWT). Each account only ever sees its own tasks.
- **Dark mode, keyboard shortcuts, and a phone layout** with a slide-in menu.
- **Installable (PWA):** add it to the home screen on Android or iPhone, or install it from Chrome on a computer. The app shell opens from cache; tasks always come from the API.
- **Small icon animations:** an icon grows a little when its button is hovered or focused. It switches off with "reduce motion".

![Landing page](docs/screenshots/landing.png)

| Dark mode | Command menu | Phone |
|---|---|---|
| ![Dark mode](docs/screenshots/today-dark.png) | ![Command menu](docs/screenshots/command-menu.png) | ![Phone layout](docs/screenshots/mobile-light.png) |

| Week grid | Area suggestion |
|---|---|
| ![Next 7 days as a week grid](docs/screenshots/week-grid.png) | ![The composer suggests "Money?" for a bill](docs/screenshots/area-suggestion.png) |

## Stack

- **Web:** React 19, Vite 8, TypeScript, plain CSS with design tokens (no UI library), Geist font, lucide icons, Motion for the landing page animations, vite-plugin-pwa.
- **API:** Node 22, Express 5, plain SQL with `pg` (no ORM), JWT auth, bcrypt, personal access tokens (SHA-256 hashed) for agents.
- **MCP server:** the official MCP TypeScript SDK (v2), zod, bundled with esbuild. The Up next rule lives in `packages/core`, so the app and the MCP server pick the same task.
- **Database:** PostgreSQL 16. Without `DATABASE_URL` the API uses an in-memory store, so you can try it with no database.
- **Quality:** Vitest + Testing Library, Supertest, Playwright end-to-end with an axe accessibility check, Biome for lint and format.
- **CI:** GitHub Actions: lint, typecheck, unit tests, build, API tests on a real Postgres, end-to-end tests, docs check.
- **Hosting:** web and API on Vercel (the API is one function under `/api`), Postgres on Neon (free plans).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React app<br/>Workspace · Sidebar · TaskList · ⌘K"]
        Hook["useTasks hook<br/>state + API calls"]
        UI --> Hook
    end
    Hook -->|"REST + Bearer JWT"| API["Express 5 API<br/>routes/auth · routes/tasks · routes/tokens"]
    Agent["Claude / Codex"] -->|"MCP over stdio"| MCP["nextup-mcp<br/>apps/mcp"]
    MCP -->|"REST + Bearer nxt_ token"| API
    Core["@nextup/core<br/>Up next rule"] -.-> UI
    Core -.-> MCP
    API --> Auth["requireAuth<br/>JWT or access token"]
    API --> Store["TaskStore / UserStore<br/>interfaces"]
    Store -->|"DATABASE_URL set"| PG[("PostgreSQL 16")]
    Store -->|"no DATABASE_URL"| Mem["In-memory store"]
```

The browser loads all of the user's tasks in one request. Views, groups, sorting and the "Up next" pick all run in the browser, so switching views is instant and a subtask always stays under its parent. The API keeps every database call behind one `TaskStore` interface, so the Postgres store and the in-memory store are swappable without touching the routes. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

You need Node 22.

```bash
npm install
npm run dev
```

Then open http://localhost:5173 and click **Try the demo**, or create an account. This runs the API on port 3001 with the in-memory store (data is lost when you stop it).

With Postgres (database + API in Docker, web on your machine):

```bash
docker compose up --build
npm run dev:web
```

Before you deploy, set `JWT_SECRET` to a long random value. See `apps/api/.env.example`.

The web app deploys from CI: when every check is green, the `deploy` job publishes `main` to Vercel and gives each pull request a preview. It needs a `VERCEL_TOKEN` repository secret.

## Usage

Keyboard shortcuts work anywhere outside a text field:

| Key | Action |
|---|---|
| `⌘K` / `Ctrl+K` or `/` | Command menu: search, jump, add |
| `N` | New task |
| `F` | Focus timer on the Up next task |
| `D` | Dark mode |
| `Esc` | Close the menu or cancel an edit |

The API, if you want to use it directly:

```bash
# Register (password: at least 8 characters) and copy the token
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "password123"}'

# Create a task
curl -X POST http://localhost:3001/api/tasks \
  -H "Content-Type: application/json" -H "Authorization: Bearer <token>" \
  -d '{"title": "Send the invoice", "priority": "high", "dueDate": "2026-12-18"}'

# List open high-priority tasks
curl "http://localhost:3001/api/tasks?status=todo&priority=high" -H "Authorization: Bearer <token>"
```

Endpoints: `GET /health` (also `/api/health`), `POST /api/auth/register`, `POST /api/auth/login`, `GET|PATCH /api/auth/me`, `POST /api/auth/demo`, `GET|POST /api/tasks`, `GET /api/tasks/stats`, `GET /api/tasks/trash`, `POST /api/tasks/seed`, `GET|PATCH|DELETE /api/tasks/:id`, `POST /api/tasks/:id/restore`, `DELETE /api/tasks/:id/permanent`. Bad input returns 400, a missing or bad token 401, an unknown id (or another user's task) 404.

## Tests

```bash
npm run lint && npm run typecheck && npm test   # unit and API tests
npm run e2e                                     # Playwright, starts API + web for you
```

- **Core (7 tests):** the Up next rule, shared by the app and the MCP server.
- **API (89 tests):** auth, areas (unknown ones refused, carried to the next repeat), due times (bad formats and a time with no date refused, kept on the next repeat, dropped with the date, never brought back by an edit that runs at the same time, refused when it arrives right after the date was cleared), voice clips (real audio clips, length measured on the server and checked before the limit is used, the daily limit in Postgres across a restart and parallel requests, nothing saved, Groq errors as plain messages), photo import (drafts are never saved, fake images refused before the limit is used, daily limit, free models only, fallback to the next model, cleaning what the model returns), access tokens (hashing, revoke, no token can mint another, none on the demo account), per-user isolation, validation, trash and restore, repeating tasks, the 14-day stats. Ten of them run against a real Postgres (one sends 15 token requests at once and checks the limit of 10 holds) when `TEST_DATABASE_URL` is set (CI does this).
- **MCP (7 tests):** the server talks to a real API on a free port through an MCP client, the same path Claude would use: add, pick next, complete, filter, a wrong id, a revoked token, and plain http refused except to localhost.
- **Web (107 tests):** view grouping and counts, timed tasks first in their day, the week grid (keyboard focus after finishing a task, the week read out on change), area suggestions (saved only on tap), the quick-add composer, voice by recording when the browser has no speech engine (the Groq note before the first tap, nothing sent if the composer closes, the tab hides (also while the permission prompt is open) or the recorder fails), the voice parser (dates, times, weekdays, priority, repeat in English and Portuguese; "study for 1h30" and "John 3:16" stay in the title), the command menu, the "Connect an AI agent" dialog, the photo review, the task list, the chart, the focus timer logic, the Spotify link parser and player, and what happens when the API fails.
- **End-to-end (10 flows × desktop and phone):** sign up, a task with a time listed before an untimed one, a suggested area saved on tap and the week grid, the grid on a new empty account, add and finish a task, the command menu, the demo account, landing page to sign-in, an agent token that adds a task through the API (desktop), a photo whose drafts are reviewed before saving (the model's answer is stubbed), and an axe check for serious accessibility problems on the landing page, the login page and the app.

## How I built it

I build my projects with a small team of AI agents. I plan, decide and check. The agents write most of the code. Here is who did what in the current version (the redesign of December 2026).

| Role | Who | What they did here |
|---|---|---|
| Builder | Claude Code (Claude Opus 5.5) | Upgrades, the new layout, the command menu, tests, CI, these docs |
| Designer | Designer agent on GPT (OpenBot) | A second mockup in parallel, to compare against |
| Reviewer | Grok (OpenBot) | Critique of the mockups against a checklist |
| Me | Vinicius | Asked for a senior-level version, set the rules (a reviewer from another company, real screenshots, nothing invented), reviews and merges |

**What I decided**
- The final word on the design is the checklist in my senior standard, not taste: a separate reviewer model checks hierarchy, contrast, empty states and phone layout.
- No UI kit. Plain CSS with tokens, so the look is my own and the bundle stays small.
- Keep the next-task rule simple and explainable. No machine learning.

**What I fixed or changed**
- The old screen stacked everything in one column (form, stats, chart, list). It now has a sidebar, a grouped list and a side panel.
- `App.tsx` had 750 lines. It is now split into `Workspace`, the `useTasks` and `useShortcuts` hooks, and `views.ts` (pure, tested).

**What I checked myself**
- Ran `npm install && npm run dev` on a clean clone and used the demo account: add, finish, undo a delete, ⌘K, dark mode, phone layout.
- Every screenshot here is the real app, taken by `npm run screenshots` (Playwright) from the running dev server, so they can be redone after any change.

**Landing page and motion (December 16)**
- I asked for a landing page that a junior would not make, animated icons and a real logo. The logo is a check mark whose long stroke turns into an arrow: done, and on to the next one.
- The hero is not a video or a screenshot. It is a small HTML copy of the app that plays the main loop once and stops, with a Replay button, so it stays sharp and follows dark mode.
- A design review by another model (Grok, with measurements from a Codex designer) scored the first landing 8 of 12. The 10 blocking notes are applied: the hero no longer loops, entrances are 400 ms, nothing moves with "reduce motion", animations use only transform and opacity, every tap target on a phone is 44 px, and the title says what the app does instead of a gradient slogan.
- The animation library only loads on the landing page. Signed-in users never download it.
- The tour video is React code too ([video/](video/), Remotion), built from the real screenshots, so it can be redone after any change.

**MCP server (December 16)**
- I wanted my agents (Claude, Codex, the bots on my server) to use the same list I use. MCP is the standard way to give an agent tools, so NextUp got its own server.
- The agent never sees my password. It gets a personal access token that only works on tasks, and the server stores only its hash. A token cannot create more tokens.
- I moved the Up next rule into a small shared package first, so "what's next" in Claude is the same answer as in the app.

**Tasks from a photo (December 16)**
- The AI runs in the API, not in the browser. The key stays on the server, and the daily limit is the same for everyone. If the browser called the model, anyone could copy the key or skip the limit.
- Only free models, and the code refuses a paid one unless I turn it on on purpose. When one free model is busy, it tries the next.
- The model only suggests. Every draft goes through a review screen, unticked, because a model can misread a date and text in a photo could try to steer it.

**Landing page v2 (December 18)**
- I wanted the page to convince, so it now walks through one day with the app (morning by voice, afternoon in focus, evening on the week) and shows every feature with a real screen.
- The photos behind the screens were made with OpenAI's GPT-Image-2.6 by the Codex designer agent. They only set the scene: no faces, no text, no fake app screens. The screens come from `npm run landing-shots`, a Playwright script that captures the running app.
- When the free API server is asleep, the demo used to say "Failed to fetch". It now says what is going on and to try again in a minute.

**What the agents got wrong (and the tests caught)**
- The first color tokens failed WCAG AA contrast. The axe check in the end-to-end tests flagged it, and the muted text got darker.
- On phones, tapping a task right after adding one missed it: the composer folded and the list jumped. The Playwright phone run caught it.
- After the React 19 upgrade, an old lockfile kept a second copy of React and every component test failed. A clean install fixed it.
- The first "Connect an AI agent" dialog showed the config in a `<pre>` that scrolls sideways. axe flagged it as a scroll area a keyboard cannot reach; it is a read-only text box now. It also opened inside the sidebar, so the main column painted over it; it renders at the page root now.
- The first landing page wrapped each "How it picks" step in a `div` inside the `<ol>`. The axe check failed it (list items must be direct children); the steps are `<li>` again.

How agents work in this repo: [AGENTS.md](AGENTS.md). Decisions: [docs/DECISIONS.md](docs/DECISIONS.md).

## Roadmap

- [ ] Publish the MCP server to npm, so it runs with `npx` instead of a clone
- [ ] A remote MCP server (HTTP + OAuth), so it works in claude.ai and ChatGPT
- [ ] Run the web app in Docker too, so `docker compose up` starts everything
- [ ] Drag to reorder tasks inside a group
- [ ] Row actions for subtasks on phones (today they are desktop only)

## License

MIT. See [LICENSE](LICENSE).

I'm Vinicius Fernandes, a Senior AI & Backend Engineer based in Rio Grande, Brazil (UTC-3), actively seeking a full-time remote role and available to start immediately. LinkedIn: https://www.linkedin.com/in/viniciusfmk36/
