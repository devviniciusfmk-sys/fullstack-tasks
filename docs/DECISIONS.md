# Decisions

Short records of the choices that shaped this project. Newest at the bottom.
Format: context → decision → cost.

## D1 · One rule picks the next task, no machine learning (2026-12-10)

- **Context:** The point of the app is "what do I do now?". A model could guess, but I could not explain its answer.
- **Decision:** A fixed rule: highest priority, then a task already in progress, then the oldest. The card shows the reason in words.
- **Cost:** It does not learn from habits. A due date does not change the pick on its own (the Today view covers that).
- **Decided by:** Vinicius

## D2 · Plain SQL behind a store interface, plus an in-memory store (2026-12-10)

- **Context:** I wanted the SQL visible, and the app and tests runnable with no database.
- **Decision:** `TaskStore` / `UserStore` interfaces with a Postgres version (`pg`, parameterized queries) and an in-memory version, picked by `DATABASE_URL`.
- **Cost:** Two implementations to keep in sync. The Postgres CI job exists to catch drift between them.
- **Decided by:** Vinicius

## D3 · Sidebar, grouped list and an insights rail (2026-12-16)

- **Context:** The first version stacked the form, stats, chart and list in one column. It worked, but it looked like a tutorial, and the list (the main thing) was below the fold.
- **Decision:** A three-column layout like the task apps people already know (Linear, Things, Todoist): views in a sidebar, the list grouped by urgency in the middle, "Up next", progress and the chart on the right. Quick add is one line with chips instead of a five-field form.
- **Cost:** More layout code and a separate phone layout (drawer, folded composer).
- **Decided by:** Claude Code proposed it with a mockup; a reviewer from another model checked it against the senior checklist; Vinicius asked for this level.

## D4 · Plain CSS with design tokens, no UI library (2026-12-16)

- **Context:** Component kits are fast but make apps look alike, and this app has few components.
- **Decision:** `tokens.css` (warm grays, one jade accent, priority only as the checkbox ring color) and one stylesheet. Geist font, self-hosted through Fontsource, so there is no call to a font CDN.
- **Cost:** I write focus states, dialogs and the command menu myself, and must test them (the axe check in e2e does part of that).
- **Decided by:** Claude Code, approved by Vinicius

## D5 · Command menu written by hand on the ARIA combobox pattern (2026-12-16)

- **Context:** ⌘K menus are expected in modern tools. Libraries exist (cmdk), but the needs here are small: one input and one list.
- **Decision:** ~150 lines in `CommandPalette.tsx`, with `role="combobox"` + `aria-activedescendant`, arrow keys, Enter and Escape, and tests.
- **Cost:** No fuzzy matching (plain "contains" search).
- **Decided by:** Claude Code

## D6 · Biome instead of ESLint + Prettier (2026-12-16)

- **Context:** The repo had no linter. ESLint + Prettier means two tools, several plugins and config files.
- **Decision:** Biome: one fast tool for lint and format, with its accessibility rules on.
- **Cost:** Fewer plugins than ESLint (no React Compiler lint yet).
- **Decided by:** Claude Code

## D7 · Optimistic status changes (2026-12-16)

- **Context:** The free API host can be slow. Waiting for it after every checkbox click felt broken, and the e2e test caught a checkbox that did not change state on click.
- **Decision:** Status changes update the screen first, then call the API. If the call fails, the error shows and the list reloads from the server.
- **Cost:** For a moment the screen can show a state the server rejected.
- **Decided by:** Claude Code

## D8 · Deploy the web app from CI (2026-12-16)

- **Context:** The repo moved to a new GitHub account. The Vercel Git link only sees repos of the old account, so pushes stopped deploying.
- **Decision:** A `deploy` job in CI runs the Vercel CLI after lint, tests, e2e and the docs check pass. `main` goes to production, pull requests get a preview. It needs one secret, `VERCEL_TOKEN`.
- **Cost:** One more secret to rotate, and the deploy waits for the whole CI (about 3 minutes).
- **Decided by:** Claude Code, approved by Vinicius

## D9 · Move the database from Render to Neon (2026-12-16)

- **Context:** The free Render Postgres expires on 2027-01-09. When it ends, the live demo loses its data and stops working.
- **Decision:** A free Neon Postgres 18 in the same region as the API (Oregon). I copied the data once with `pg_dump` / `pg_restore` in a GitHub Actions run, so the passwords stayed in GitHub secrets. Row counts matched (2 users, 8 tasks). `render.yaml` now marks `DATABASE_URL` as `sync: false`, so a Blueprint sync never points it back to the old database.
- **Cost:** One more provider account. The Neon free plan pauses the database when idle, so the first request after a pause is a bit slower. The connection string lives only in the Render dashboard.
- **Decided by:** Claude Code, approved by Vinicius

## D10 · A landing page with motion, loaded only before sign-in (2026-12-16)

- **Context:** The first screen was a login form with a static preview. It did not show what the app does, and the icons felt flat.
- **Decision:** A landing page with a live HTML copy of the app (`HeroDemo`), scroll reveals and small icon gestures. Motion (the library) runs the landing animations and is lazy-loaded with the page; icon gestures are plain CSS classes. Everything respects `prefers-reduced-motion`. The new logo (a check that becomes an arrow) replaces the plain check.
- **Cost:** About 40 kB gzipped more for visitors who are not signed in. One more thing to keep accessible (axe now scans the landing page too).
- **Review (M-020):** the first version scored 8 of 12 with a reviewer from another company. The hero looped forever, some entrances took 900 ms, a few things still moved with reduced motion, and some phone tap targets were under 44 px. All 16 notes are applied; the per-icon gestures became one small scale.
- **Decided by:** Claude Code, asked for by Vinicius; design reviewed by a model of another company

## D11 · Installable as a PWA (2026-12-16)

- **Context:** Vinicius wants to use NextUp on his phone every day before anyone else does, without an app store.
- **Decision:** `vite-plugin-pwa` with a generated service worker that precaches the app shell and updates itself. API responses are not cached, so tasks are never stale.
- **Cost:** No offline editing yet. A new deploy shows up on the next visit, not instantly. The build pulls `workbox-build`, which has moderate `npm audit` warnings in its own dev dependencies (build time only, not shipped).
- **Decided by:** Vinicius

## D12 · Voice input with the browser's speech engine, reviewed before saving (2026-12-16)

- **Context:** Typing a task on the phone is slow. Todoist and others now let you speak a task. Vinicius asked for a mic in the quick add.
- **Decision:** The Web Speech API in the browser turns speech into text, and a small rule-based parser (`voiceTask.ts`) pulls out the day, priority and repeat. The draft fills the composer; the user presses Enter. No AI model and no server.
- **Cost:** Firefox has no speech recognition, so the mic is hidden there. In Chrome the audio goes to the browser maker's speech service. The parser only knows the phrases in its rules; anything else stays in the title.
- **Decided by:** Claude Code, asked for by Vinicius

## D13 · An MCP server with personal access tokens (2026-12-16)

- **Context:** Vinicius works with AI agents all day (Claude, Codex, the bots on his server). He wanted them to read and add to his NextUp list. MCP is the standard way to give an agent tools, and the clients he uses all support it.
- **Decision:** A local stdio MCP server (`apps/mcp`) with four tools, built on the official TypeScript SDK v2. It calls the public API with a personal access token, never with the password. Tokens are random, shown once, stored as SHA-256 hashes, revocable, capped at 10 per account, refused on the shared demo account, and cannot create other tokens. The Up next rule moved to `packages/core` so the agent and the app agree.
- **Cost:** A new table and a second way to log in, which is more to secure. The server is not on npm yet, so you run it from a clone. A remote (HTTP + OAuth) server, which would work in claude.ai and ChatGPT without a clone, is not built.
- **Decided by:** Claude Code, asked for by Vinicius

## D14 · Photo to tasks with a vision model on the server (2026-12-16)

- **Context:** Appointments and bills often arrive on paper or as a picture. Typing them is the step people skip. Vinicius asked for "a photo that pulls out the appointment", with the AI in the backend so it stays his product and not the user's own AI.
- **Decision:** `POST /api/tasks/from-photo` sends a resized JPEG (max 1600 px, done in the browser) to OpenRouter with a JSON schema for up to 5 drafts. The default model is `openrouter/free`, a router that picks a free model that can read images; `PHOTO_MODELS` can list others, tried in order. Paid models are refused unless `ALLOW_PAID_MODELS=1`. Each account can read 10 photos a day (counted in Postgres since D16, so a restart does not reset it). The API checks the image bytes before using the limit, cleans every draft before returning it and never saves; the app shows a review list with nothing ticked, and says before upload that the photo goes to OpenRouter. `openrouter/free` is allowed although it has no `:free` suffix, because it is OpenRouter's router over free models only.
- **Cost:** Free models are slower and less reliable than paid ones, and the router may pick a weaker model. The photo goes to OpenRouter and the model's provider. The real model was not called from my build machine (its network blocks OpenRouter); tests stub it.
- **Decided by:** Claude Code, asked for by Vinicius

## D15 · Focus music with the Spotify embed, not the Web API (2026-12-16)

- **Context:** Vinicius asked for Spotify in the app. Music fits the focus timer.
- **Decision:** The Spotify embed player (an iframe) with a link the user pastes. No Spotify app, no OAuth, no keys. The parser only accepts `open.spotify.com` links and `spotify:` URIs. The iframe is sandboxed and has no clipboard permission, so a page inside it can do less if Spotify ever served something bad.
- **Cost:** No "play my liked songs" or control from NextUp's buttons. A new app on the Spotify Web API stays in development mode (5 users) until Spotify approves it, and playback control needs Premium, so that path does not fit a public demo. Without a Spotify login in the browser the embed plays 30-second previews. The sandbox may block a Spotify feature I did not test from my build machine (its network blocks Spotify); the preview deploy is where real playback gets checked.
- **Decided by:** Claude Code, asked for by Vinicius

## D16 · Voice on the server with Groq Whisper, only as a fallback (2026-12-16)

- **Context:** Voice used only the browser's speech engine. Firefox has none, and it is unreliable in some installed PWAs, so the mic was missing there. Vinicius asked if a Groq key would make voice better.
- **Decision:** Keep the browser engine first: it is free, it shows the words while you talk and the audio never touches my server. Only where it is missing, the app records up to 15 seconds and `POST /api/tasks/from-voice` sends the clip to Groq (`whisper-large-v3-turbo`). The API checks the first bytes of the clip (WebM, Ogg, MP4, WAV), then reads the container with `music-metadata`: it must hold an audio track and last at most 15.5 seconds (the app stops at 15; the half second covers encoder padding). Only then it uses the daily limit (30 clips per account). The photo and voice limits live in Postgres (`usage_counts`, migration 010) with one atomic upsert, so a restart or a second server does not reset them. The API returns only the text and stores nothing. Before the first tap, the composer says the clip goes to Groq, and the mic button points to that note for screen readers. A recording is cancelled, with nothing sent, if the composer closes, the tab is hidden (also while the permission prompt is still open) or the recorder fails; a permission that arrives late is released at once. A Codex review (6 findings) shaped these last points. Without `GROQ_API_KEY` the route answers 503 and `/api/features` tells the app to hide the mic. The key lives only in the Render dashboard.
- **Cost:** In those browsers the text shows only after you stop talking, not live. The clip goes to Groq. Groq's free plan has its own hourly and daily limits; past them the user sees "busy, try again". Reading the container costs a little CPU on each clip. One small row per account, kind and day stays in `usage_counts`. My build machine cannot reach Groq, so tests stub the call; the audio checks run on real clips (a 2 s WebM recorded by Chrome with a fake microphone, and ffmpeg test tones).
- **Decided by:** Vinicius (card "Sim, os dois juntos"), built by Claude Code

## D17 · Areas are suggested, and Next 7 days gets a grid (2026-12-17)

- **Context:** A photo turned into "Dentist appointment" with no category, and Vinicius asked about a full calendar. A Grok research bot compared Todoist, TickTick, Things 3 and Linear (notes in the project files, 31 links): none of them files a task on its own; TickTick's AI voice and Linear's triage suggest and the person reviews. Todoist and TickTick have week and month views; Things and Linear have no grid. The common complaint was losing track of the next days, not a missing month view.
- **Decision:** One optional area per task from a fixed list of six (Work, Personal, Health, Home, Money, Learning). Word rules in the app and the photo model suggest it; it is saved only when the user taps the suggestion or ticks the photo draft. "Next 7 days" can switch between the list and a 7-column grid that pages a week at a time. No month view for now.
- **Cost:** A fixed list will not fit everyone; free tags would, but they are what confuses people in Todoist. Word rules miss many titles (they only suggest when they are sure). The grid shows dated tasks only, and seven columns are narrow on a laptop, so titles wrap.
- **Decided by:** Vinicius (card "Sim, as duas"), research by the Grok bot, built by Claude Code

## D18 · An optional time on the due date (2026-12-17)

- **Context:** Vinicius tried the app on his phone and asked if it could hold the time of an appointment, and order the day by it. A task only had a date, so "Dentist at 2:30 PM" lived in the title.
- **Decision:** A new optional `dueTime` ("HH:MM", 24 hour clock), stored as text next to `due_date`. It needs a date: the API refuses a time alone, and clearing the date clears the time. Inside a day, tasks with a time come first, earliest first, then the untimed ones in the order the user picked. The time shows in the reader's own clock style. The Up next rule does not change. Voice reads clear clock talk only ("3pm", "15:30", "às 14h"); lengths ("study for 1h30"), references ("John 3:16") and broken times ("13:30 pm") stay in the title. The Codex review found a race where an edit could write a cleared date back, so a task update now locks its row for the read and the write.
- **Cost:** No time zones: 2:30 PM is the user's own clock, so a trip to another zone does not move it. No reminders or notifications yet, and no duration or end time, so it is not a calendar. Text instead of the `TIME` type means the database cannot do time math on it; the API checks the format instead.
- **Decided by:** Vinicius (card "Sim, hora opcional"), built by Claude Code

## D19 · The app lives at nextup.ambern.dev (2026-12-18)

- **Context:** The demo link was the Vercel default, fullstack-tasks-lilac.vercel.app. Vinicius owns ambern.dev and wants his projects under it. The root, ambern.dev, is kept for his personal site.
- **Decision:** A subdomain, nextup.ambern.dev, added to the same Vercel project with one CNAME record at the DNS host. Vercel serves it with its own HTTPS certificate. The old address keeps working, so links already shared do not break.
- **Cost:** The app now depends on that DNS record too; if the domain lapses, the custom link dies (the Vercel one stays). Only the CNAME was added: the mail records of ambern.dev were not touched.
- **Decided by:** Vinicius, set up by Claude Code

## D20 · Generated photos set the mood, real captures show the app (2026-12-18)

- **Context:** Vinicius found the landing page too plain to convince anyone and asked for a person, better design and images from OpenAI's new image model (GPT-Image-2.6). A generated image of the app would be a fake screenshot, and a generated person next to a quote would be a fake customer.
- **Decision:** Four generated photos (a desk, a morning walk, an afternoon at work, an evening on the sofa) only set the scene: no faces, no text, no screens. Every screen on the page is a real capture taken by `npm run landing-shots` from the running app. The only named person is me, in "Built by". "Failed to fetch" also became a plain sentence: the free API server sleeps, and the first try can take up to a minute.
- **Cost:** About 330 KB of WebP photos, loaded lazily except the hero one. The shots must be taken again when the screens change, or the page shows an old app. The scenes are stock-like on purpose; they say nothing about real users.
- **Decided by:** Vinicius (asked for it), photos by the Codex designer agent, page built by Claude Code

## D21 · The API moves from Render to Vercel, next to the app (2026-12-18)

- **Context:** On December 18 a Render incident stopped free services from starting, and the API answered 502 for hours, so the demo failed with "Failed to fetch". Even on a good day the Render free plan sleeps, and the first visit waits up to a minute. Vinicius chose the free move to Vercel over paying for Render (card "Mover a API para a Vercel").
- **Decision:** The same Express app runs as one Vercel function in the web project, under `/api` on the same domain. Locally nothing changes: `npm run dev` still starts Express on port 3001. All stores share one small connection pool that closes idle connections after 5 seconds (`attachDatabasePool` from `@vercel/functions`), because many short-lived instances must not exhaust Neon's connections. Migrations take a transaction lock, so instances that start together take turns; a test runs four at once on an empty schema and failed with "duplicate key" before the lock. The function runs in `pdx1`, near the Neon database in Oregon.
- **Cost:** The API now depends on Vercel's Hobby limits (function time and a 4.5 MB request body; photos are shrunk in the browser first). A cold function still adds a short delay, much less than Render's wake-up. Secrets move to the Vercel project settings, and Vinicius had to paste them there. Render stays configured until the move is checked, then it can be removed.
- **Decided by:** Vinicius, built by Claude Code

