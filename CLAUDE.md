# Hangar 18

A stateless, self-hosted dashboard for projects and their Claude Code chats. No database and no state of
its own: each project's features, bugs, changelog and notes are plain markdown files in that project's repo,
and chats are Claude Code's own session files on disk.

- `ROADMAP.md`: decisions, phases and status. Read it before starting work; check items off when they are done.
- `scraps/devhub-handoff/HANDOFF.md`: the original design notes (then called "devhub"); `ROADMAP.md` wins where they differ.
- `scraps/devhub-handoff/design/*.dc.html`: screen designs. Use them as a visual reference, not as code to ship.

## Rules

- **No database, no hidden state.** Everything is read from and written to plain files. In-memory caches are fine,
  as long as they are dropped when the file changes.
- **Minimal footprint on a project.** In a registered project Hangar 18 only touches `FEATURES.md`, `BUGS.md`,
  `CHANGELOG.md`, `SCRATCHPAD.md` (top level), `README.md`/`CLAUDE.md` (when the user edits them) and `.hangar18/`.
- **Hangar 18's own data** lives in `~/.hangar18/` (config, registry, logs), never in this repo.
- **Same data from every side:** a change made in the browser, over SSH or by Claude must show up everywhere.
- Allowed markdown in project files: H1–H4, bold, italic, links, bulleted/numbered lists, checkboxes,
  fenced code blocks and tables. No inline code, images or HTML. Item files use H2 for item titles, separated by
  exactly three blank lines; changelog titles are `YYYY-MM-DD: title`, newest first. Details in the handoff.

## Stack and layout

Node (>= 22.12) + TypeScript, Hono (HTTP, websocket later), React + Vite, Vitest, Biome.

| Path | What |
|---|---|
| `src/server/` | Hono app (`app.ts`, testable via `app.request()`) and entry point (`main.ts`) |
| `src/web/` | React app; Vite root. `styles/theme.css` holds the colour and font tokens |
| `src/shared/` | Types shared by server and web (API shapes) |
| `dist/` | Build output: `dist/server`, `dist/shared`, `dist/web` (served by the server in production) |

Server imports use NodeNext resolution: relative imports need a `.js` extension (`./app.js`).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Server on :4180 (tsx watch) + Vite on :5173 with `/api` proxied; open http://localhost:5173 |
| `npm run build` | Builds web and server into `dist/` |
| `npm start` | Runs the built server; serves the web app and API on one port |
| `npm run check` | Lint + typecheck + tests; run before calling work done |
| `npm run format` | Biome format + safe fixes |

Env for now (moves to `~/.hangar18/config.json` in Phase 1): `HANGAR18_PORT` (default 4180),
`HANGAR18_HOST` (default 127.0.0.1).

## Working style

- Build feature by feature, following `ROADMAP.md`. Tests for every piece of logic (file format, CLI, registry).
- Keep dependencies few; ask before adding a large one.
- Commit only when asked.
