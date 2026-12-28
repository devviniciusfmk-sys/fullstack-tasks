# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

### Changed
- The API runs on Vercel next to the app, under `/api` on the same domain, instead of on Render's free plan. The MCP server now defaults to `https://nextup.ambern.dev`.
- One shared Postgres pool for all stores, and migrations that take a lock so several instances can start at once.

### Added
- Landing page v2: "A day with NextUp" (three scenes, each with a real screen from the app), every feature with a real capture, and a "Built by" section. Mood photos are generated and never show the app.
- `npm run landing-shots`: takes the landing's product shots from the running app at 2x.
- Due time: an optional time on a task's date. Each day lists timed tasks first, by the clock, in the list and the week grid. Voice ("at 3pm", "às 14h"), the photo reader and the MCP `add_task` tool can set it.
- Areas: one optional area per task, suggested from the title or the photo and saved only when tapped.
- Week grid: Next 7 days as seven day columns, a week per page.
- Voice in browsers without a speech engine (Firefox, some installed PWAs): the app records a short clip and the server turns it into text with Groq's Whisper model. Off without a Groq key.
- Focus music: paste a Spotify playlist link and its player shows inside the focus timer.
- Tasks from a photo: a vision model on the server suggests up to 5 tasks from a photo, and you review them before saving. Free models only, 10 photos a day per account.
- MCP server (`apps/mcp`): Claude, Codex or any MCP client can ask what's next, list, add and complete tasks.
- Personal access tokens for agents: create, list and revoke them from "Connect an AI agent" in the account menu.
- `packages/core`: the Up next rule, shared by the app and the MCP server.
- Add a task by voice: a mic in the quick add fills the title, day, priority and repeat from one sentence (English and Portuguese).
- Landing page before sign-in, with an animated copy of the app, the Up next rule and the features. Login moved to `#signin`.
- New logo and favicon: a check mark that turns into an arrow.
- Small icon animations on hover and keyboard focus, off with "reduce motion".
- Installable PWA: manifest, app icons and a service worker for the app shell.
- End-to-end test for landing → sign-in; the axe check now covers the landing page.
- `npm run screenshots` retakes every README screenshot from the running app.
- A 20 second tour video made with Remotion (`video/`), shown as a GIF in the README.

### Changed
- The live database moved from Render to Neon before the Render free plan ends. `render.yaml` no longer sets `DATABASE_URL`.

### Fixed
- With Chrome's "Translate this page" on, the sign-in screen no longer goes blank when you switch to "Create one", and changing labels and counts (sign-in, sound on/off, copy config, "Add 2 tasks" in the photo dialog, "1 of 2 subtasks done", streak, overdue) no longer stay stale. Text that changes now sits in its own element; `e2e/translate.spec.ts` runs the app under a stand-in translator.

## [0.2.0] - 2026-12-16

### Added
- Sidebar with views (All tasks, Today, Next 7 days, Overdue, Completed, Trash) and live counts.
- Task list grouped by urgency: Overdue, Today, Next 7 days, Later, No date.
- One-line quick add with priority, date and repeat chips.
- Command menu on ⌘K / Ctrl+K: search tasks, jump to views, add a task.
- Insights rail: Up next, progress and the 14-day chart side by side with the list.
- Phone layout with a slide-in menu.
- New login page with a product preview.
- Playwright end-to-end tests on desktop and phone, with an axe accessibility check.
- API tests against a real Postgres in CI.
- Biome for lint and format.
- Deploy to Vercel from CI, only after every check passes; each pull request gets a preview.
- Empty views say what to do next and offer a button for it.

### Changed
- React 19, Vite 8, Vitest 5, Express 5.
- New visual identity: warm grays, one jade accent, Geist font. Text colors meet WCAG AA.
- Checkbox and status changes show at once (optimistic) and resync if the API fails.
- `App.tsx` split into `Workspace`, `useTasks`, `useShortcuts` and `views.ts`.
- Quick add stays folded to one line until first used. Text fields and priority rings meet 3:1 contrast. Touch targets are 44px on phones.

### Fixed
- A refused create no longer clears what you typed, and the error stays visible.
- A failed status change rolls back instead of showing a task as done.
- Completed view, its count and "Clear completed" now use the same list.
- Emptying a trash that holds a parent and its subtasks no longer fails.
- The command menu keeps Tab inside, closes on Escape anywhere and returns focus.
- Picking a finished task in the command menu scrolls to it.
- The Overdue heading and counts were hidden by some content blockers (`.alert` class).

## [0.1.0] - 2026-12-10

### Added
- Accounts (bcrypt + JWT), per-user tasks, subtasks, due dates, repeating tasks.
- "What should I do next?" card, 14-day chart with streak, Completed history, Trash with undo.
- Focus timer, dark mode, keyboard shortcuts, one-click demo account.
- Express API with Postgres or in-memory store, Vitest tests, GitHub Actions CI.
