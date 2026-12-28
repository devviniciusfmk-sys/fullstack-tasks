# AGENTS.md

Rules for every AI agent working in this repository (Claude, Codex, Grok or others).
Read this before you change anything.

## Project

- What it is: NextUp, a task manager that picks your next task. React 19 + Vite (`apps/web`), Express 5 + Postgres (`apps/api`).
- Run: `npm install && npm run dev` (API on 3001 with the in-memory store, web on 5173)
- Test: `npm test` (unit + API), `npm run e2e` (Playwright)
- Lint/format: `npm run lint` / `npm run format` (Biome)
- Docs check: `npm run docs:check`

## How we work

1. Work from an issue. One issue → one branch → one small pull request.
2. The model that writes the code never reviews it. Review comes from a model of another company.
3. A PR merges only with CI green and approval from Vinicius.
4. Commits: small, plain English, real time ("add job filters", "fix pagination bug"). Never fake dates. Never one giant commit.

## Code map

- `apps/web/src/components/Workspace.tsx`: the signed-in screen. `hooks/useTasks.ts`: all data and API calls. `views.ts`: pure grouping, keep it pure and tested.
- Text that changes (a label that flips, a count) goes in its own element, never next to other children: `<span>{on ? "Sound off" : "Sound on"}</span>`. Chrome's page translator breaks loose text nodes; `e2e/translate.spec.ts` checks it.
- `apps/web/src/styles/tokens.css`: colors and fonts. Use the tokens; do not add hex colors in components. Text must keep 4.5:1 contrast (the e2e axe check fails otherwise).
- `apps/api/src/store.ts` / `users.ts`: the only code that talks to the database. Change the Postgres and the in-memory store together.
- SQL migrations live twice: `apps/api/src/migrations/*.sql` and `migration.ts`. Change both, keep them idempotent.

## Documentation rules (always)

- Keep README, docs/ARCHITECTURE.md and docs/DECISIONS.md true to the code. If you change behavior, update the doc in the same PR.
- Write like a person: first person, short sentences, no marketing words.
- No number you cannot prove from this repo (users, leads, events per day, % coverage).
- Screenshots: only real ones from the running app, in docs/screenshots/. Never generated images.
- Every new decision goes to docs/DECISIONS.md with context, decision and cost.
- The "How I built it" section lists only what really happened.
- Roadmap lists only things that do not exist yet.

## Before you say "done"

- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run e2e` pass
- [ ] `npm run docs:check` passes
- [ ] Clean clone runs with the README command
- [ ] Screenshots match the current app
