# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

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

### Changed
- React 19, Vite 8, Vitest 5, Express 5.
- New visual identity: warm grays, one jade accent, Geist font. Text colors meet WCAG AA.
- Checkbox and status changes show at once (optimistic) and resync if the API fails.
- `App.tsx` split into `Workspace`, `useTasks`, `useShortcuts` and `views.ts`.

## [0.1.0] - 2026-12-10

### Added
- Accounts (bcrypt + JWT), per-user tasks, subtasks, due dates, repeating tasks.
- "What should I do next?" card, 14-day chart with streak, Completed history, Trash with undo.
- Focus timer, dark mode, keyboard shortcuts, one-click demo account.
- Express API with Postgres or in-memory store, Vitest tests, GitHub Actions CI.
