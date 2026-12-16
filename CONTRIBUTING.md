# Contributing

Thanks for stopping by. This is a small project I built to learn, so keep it simple.

## How to run it

```bash
npm install
npm run dev       # API on http://localhost:3001, web app on http://localhost:5173
```

No database needed to try it. With Postgres, copy `apps/api/.env.example` to `apps/api/.env`, set `DATABASE_URL`, and run `docker compose up --build` for the database and API.

## Before you push

```bash
npm run lint
npm run typecheck
npm test
npm run e2e        # Playwright; run `npx playwright install chromium` once first
npm run docs:check
```

All must pass (CI runs the same). If you add a feature, add a test for it if you can.

## Issues and pull requests

- Found a bug? Open an issue and say what you did, what you expected, and what happened.
- Want to change something big? Open an issue first so we can agree on it before you write code.
- Keep pull requests small, one change at a time, and say what you changed in plain words.
