# NextUp

[![CI](https://github.com/devviniciusfmk-sys/fullstack-tasks/actions/workflows/ci.yml/badge.svg)](https://github.com/devviniciusfmk-sys/fullstack-tasks/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node](https://img.shields.io/badge/node-22-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)

A small task manager in TypeScript, React and Node — organize your tasks and know what to do next.

![Screenshot](docs/screenshot.png)

## Why I built this

I work with Python APIs and data every day, and I wanted the same kind of project in the stack junior fullstack jobs ask for. So I built this one from scratch: React on the front, Node and Postgres on the back, and tests that run in CI.

## What should I do next?

I kept opening my task list and not knowing where to start, so I added a small card that answers that question. It picks one task with a simple rule: highest priority first, oldest first, and finish what you already started. It also says why it picked that task, in plain words. No machine learning here, just a rule I can explain in one sentence.

## Features

- Log in with email and password — your tasks are yours only (bcrypt-hashed passwords, JWT, 7-day sessions)
- Your name and initials in the header — set a display name from the account menu
- Add a task in seconds, with a title, notes and priority
- Tells you what to do next, with the reason in plain words
- Check a task off, or move it back to todo
- Find a task fast with search, status and priority filters
- Change status and priority from the list, no extra page
- Due dates, subtasks and repeating tasks, with date views (Today, Next 7 days, Overdue)
- A "Last 14 days" chart and a completion streak, plus a Completed history grouped by day
- Deleting a task asks first, and you can undo it for 5 seconds — or find it in the Trash
- Try it with one click: the demo account comes with generic example tasks
- Dark mode, keyboard shortcuts, works with Postgres, or with no database at all for a quick try

## Quick start

```bash
git clone https://github.com/devviniciusfmk-sys/fullstack-tasks.git
cd fullstack-tasks
npm install
npm run dev:api
npm run dev:web
```

Run the last two commands in two terminals. Then open http://localhost:5173 and create your account on the login form — a new account starts with an empty list. No database needed: without `DATABASE_URL` the API keeps users and tasks in memory (lost when the server restarts).

Set `JWT_SECRET` to a long random value before deploying. Without it the API logs a warning and uses an insecure dev-only default. See `apps/api/.env.example`.

With Docker (Postgres + API):

```bash
docker compose up --build
npm run dev:web
```

The web app still runs on your machine for now, not in Docker.

## API

First, create an account and log in. Every `/api/tasks` call needs the token as a `Bearer` header — without it the API answers 401.

```bash
# Register (passwords need at least 8 characters)
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "password123"}'

# Log in, copy the token from the response
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "password123"}'

# Create a task
curl -X POST http://localhost:3001/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"title": "Buy milk", "priority": "high"}'

# List tasks, filtered
curl "http://localhost:3001/api/tasks?status=todo&priority=high" \
  -H "Authorization: Bearer <token>"
```

Endpoints: `GET /health`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`. Filters are `status` (`todo`, `in_progress`, `done`), `priority` (`low`, `medium`, `high`) and `q` for search. Titles are limited to 200 characters and descriptions to 2000. Bad input returns 400, unknown id returns 404, missing or bad token returns 401.

## Live demo

The app is live at https://fullstack-tasks-lilac.vercel.app/ — create an account, log in, and your tasks are saved per user. The frontend runs on Vercel and the API plus Postgres run on Render (https://fullstack-tasks-api.onrender.com, `/health` returns `{"status":"ok"}`). Note: the Render free plan sleeps after inactivity, so the first request after a while can take up to a minute to wake up. No account needed to look around: the login screen has a "Try the demo" button that opens a shared demo account with example tasks (due dates, subtasks, repeating tasks, dark mode, keyboard shortcuts). Don't put anything private in the demo account — everyone sees it.

## Architecture

```mermaid
flowchart LR
    Browser["Browser"] --> Web["React + Vite<br/>apps/web"]
    Web -->|"fetch /api/tasks<br/>with Bearer token"| API["Express API<br/>apps/api"]
    API --> Store["TaskStore + UserStore"]
    Store -->|"DATABASE_URL set"| PG[("PostgreSQL 16")]
    Store -->|"no DATABASE_URL"| Mem["In-memory store"]
```

The frontend talks to the API over HTTP and nothing else. Every tasks request carries the login token as a Bearer header. The API keeps all task logic behind one `TaskStore` interface, so the Postgres store and the in-memory store can be swapped without touching the routes. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full request flow.

## Project structure

```
.
├── .github/workflows/ci.yml
├── apps
│   ├── api/                  # Express API, plain SQL, tests
│   │   ├── src
│   │   │   ├── migrations/001_create_tasks.sql
│   │   │   ├── migrations/002_add_users.sql
│   │   │   ├── migrations/003_add_due_date.sql
│   │   │   ├── migrations/004_add_parent_id.sql
│   │   │   ├── migrations/005_add_repeat.sql
│   │   │   ├── migrations/006_add_display_name.sql
│   │   │   ├── migrations/007_add_completed_at.sql
│   │   │   ├── migrations/008_add_deleted_at.sql
│   │   │   ├── routes/auth.ts
│   │   │   ├── routes/demo.ts
│   │   │   ├── routes/tasks.ts
│   │   │   ├── app.ts
│   │   │   ├── auth.ts
│   │   │   ├── auth.test.ts
│   │   │   ├── demo.test.ts
│   │   │   ├── index.ts
│   │   │   ├── migrate.ts
│   │   │   ├── migration.ts
│   │   │   ├── productivity.ts
│   │   │   ├── productivity.test.ts
│   │   │   ├── repeat.ts
│   │   │   ├── repeat.test.ts
│   │   │   ├── seed.ts
│   │   │   ├── seed-data.ts
│   │   │   ├── store.ts
│   │   │   ├── tasks.test.ts
│   │   │   ├── types.ts
│   │   │   └── users.ts
│   │   ├── .env.example
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── vitest.config.ts
│   └── web/                  # React + Vite frontend
│       ├── src
│       │   ├── components/AccountMenu.tsx
│       │   ├── components/AuthForm.tsx
│       │   ├── components/CompletedView.tsx
│       │   ├── components/DeleteButton.tsx
│       │   ├── components/DueDateChips.tsx
│       │   ├── components/FocusTimer.tsx
│       │   ├── components/NextTaskCard.tsx
│       │   ├── components/ProductivityChart.tsx
│       │   ├── components/StatsBar.tsx
│       │   ├── components/TaskForm.tsx
│       │   ├── components/TaskList.tsx
│       │   ├── components/TrashView.tsx
│       │   ├── App.tsx
│       │   ├── App.test.tsx
│       │   ├── api.ts
│       │   ├── avatar.ts
│       │   ├── dueDates.ts
│       │   ├── focusTimer.ts
│       │   ├── index.css
│       │   ├── main.tsx
│       │   ├── nextTask.ts
│       │   ├── nextTask.test.ts
│       │   ├── sortTasks.ts
│       │   ├── stats.ts
│       │   ├── test-setup.ts
│       │   ├── theme.ts
│       │   ├── types.ts
│       │   └── vite-env.d.ts
│       ├── .env.example
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       └── vitest.config.ts
├── docs
│   ├── ARCHITECTURE.md
│   ├── GAP-RESEARCH.md
│   └── screenshot.png
├── CONTRIBUTING.md
├── docker-compose.yml
├── LICENSE
└── README.md
```

## Roadmap

Done: login and per-user tasks (JWT, bcrypt, 7-day sessions), live demo (frontend on Vercel, API + Postgres on Render), due dates, subtasks and repeating tasks, the "What should I do next?" card, the "Last 14 days" chart with streak, Completed history, Trash with undo, focus timer, dark mode, and the one-click demo account.

Next:
- Run the web app in Docker too, with `docker compose up` starting everything
- Task ordering (drag to reorder) and due-date ordering in the list

## Contributing

```bash
npm run typecheck
npm test
```

Run both before you push. Found a bug or want a feature? Open an issue first and say what you want to change. Details in [CONTRIBUTING.md](CONTRIBUTING.md).

## About me

I am Vinicius Fernandes, a developer from Rio Grande, RS, Brazil. I am looking for junior fullstack roles, remote, and I am building projects in public to show how I work. If you want to talk about this project or a role, write to me at viniciusfmk36@gmail.com or find me on LinkedIn at https://www.linkedin.com/in/viniciusfmk36/.

## License

MIT. See [LICENSE](LICENSE).
