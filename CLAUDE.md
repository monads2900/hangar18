# Hangar 18

A stateless, self-hosted dashboard for projects and their Claude Code chats. No database and no state of
its own: each project's features, bugs, changelog and notes are plain markdown files in that project's repo,
and chats are Claude Code's own session files on disk.

Hangar 18 is the absolute minimal interface over those files:
- it reads and writes a fixed set of markdown files per project, with restrictions on their formatting;
- the chat feature is only an API layer so the user can run Claude Code sessions from Hangar 18;
- the registry (`~/.hangar18/registry.json`) is an array of `{ name, path }` objects, both strings: enough to
  list the project titles and find each project's folder.

- `CHANGELOG.md`: what has been built, newest first. `.hangar18/FEATURES.md` and `.hangar18/BUGS.md`: what is left.
- `scraps/devhub-handoff/HANDOFF.md`: the original design notes (then called "devhub"); the code and this file win
  where they differ.
- `scraps/devhub-handoff/design/*.dc.html`: screen designs. Use them as a visual reference, not as code to ship.
  `scraps/` is local only (git-ignored).

## Rules

- **No database, no hidden state.** Everything is read from and written to plain files. In-memory caches are fine,
  as long as they are dropped when the file changes.
- **Minimal footprint on a project.** In a registered project Hangar 18 only touches `CHANGELOG.md` (top level,
  always in git) and `.hangar18/`: `FEATURES.md`, `BUGS.md`, `SCRATCHPAD.md`, `media/` and `project.json`, in git
  or not as the user chose at registration. It shows `README.md` and `CLAUDE.md` but never writes them, and it
  writes only `FEATURES.md`, `BUGS.md`, `SCRATCHPAD.md` and `media/`; the changelog is Claude's.
- **Hangar 18's own data** lives in `~/.hangar18/` (the registry, files attached to chat prompts), never in this repo.
- **Trusted callers, no defensive code.** Everything that calls Hangar 18 is Claude Code (through the skill and
  CLI) or the user. Don't validate payloads whose shape is documented, and don't guard against unlikely input:
  if Claude passes something wrong, it sees the error and fixes it. This is not a public service.
- **The project files are assumed to exist.** The skill makes sure they do. When one is missing, show a plain
  message in the UI instead of handling it in code paths.
- **Same data from every side:** a change made in the browser, over SSH or by Claude must show up everywhere.
- Allowed markdown in project files: H1–H4, bold, italic, links, bulleted/numbered lists, checkboxes,
  fenced code blocks and tables; images only in features, bugs and scratchpad, from `media/`. No inline code or HTML. Item files use H2 for item titles, separated by
  exactly three blank lines; changelog titles are `YYYY-MM-DD: title`, newest first, and their bodies are bullet points only. Details in the handoff.

## Stack and layout

Node (>= 22.12) + TypeScript, Hono (HTTP, server-sent events), React + Vite, Vitest, Biome, Claude Agent SDK (chats).

| Path | What |
|---|---|
| `INSTALL.md` | Install, update and uninstall steps, for Claude to follow (macOS launchd, Linux systemd) |
| `skill/hangar18/SKILL.md` | The skill Claude uses in other projects to register them and keep their md files in format |
| `src/core/` | Shared by server and CLI: `registry.ts` (`readRegistry`, `register`, `unregister`), `projects.ts` (`listProjects`, `readServedFile`, `writeServedFile`, `changeItems`, `removeItem`, `saveMedia`, `listMedia`, `readMedia`, `deleteMedia`), `markdown.ts` (`splitItems`, `joinItems`), `chats.ts` (`listChats`, `readChat`, `sendPrompt`, `answerApproval`, `stopChat`, `saveAttachment`: Claude Code sessions through the Agent SDK, run with the user's own `~/.local/bin/claude`; which runs are going, their permission prompts and what each chat allowed are kept in memory) |
| `src/cli/` | The `hangar18` CLI: `hangar18 register\|unregister '{"name": "...", "path": "..."}'` |
| `src/server/` | Hono app (`app.ts`, testable via `app.request()`), file watcher (`watcher.ts`) and entry point (`main.ts`) |
| `src/web/` | React app; Vite root. `live.ts` (`useLive`: API data refetched on every change; `send`, `post`), `Markdown.tsx` (`renderMarkdown`, `splitDate`), `Editor.tsx` (TipTap with the toolbar), `virtual.ts` (draws only the rows on screen), `tabs/` (one component per tab), `public/` (icons and the web app manifest), routes as hashes (`#/<project>/<tab>`), `styles/theme.css` |
| `src/shared/` | Types shared by server and web (API shapes); the web can't import `src/core`, which uses Node |
| `dist/` | Build output, mirroring `src/`; `dist/web` is served by the server in production |

Tests live in a `__test__/` folder next to the code they test (`src/core/__test__/registry.test.ts` tests
`src/core/registry.ts`); they are left out of the build.

Server imports use NodeNext resolution: relative imports need a `.js` extension (`./app.js`).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Server on :4181 (tsx watch) + Vite on :5173 with `/api` proxied; open http://localhost:5173 |
| `npm run build` | Builds web and server into `dist/` |
| `npm start` | Runs the built server; serves the web app and API on one port |
| `npm run cli -- <command> '<json>'` | Runs the CLI from source |
| `npm run check` | Lint + typecheck + tests; run before calling work done |
| `npm run format` | Biome format + safe fixes |

Env: `HANGAR18_PORT` (default 4180), `HANGAR18_HOST` (default 127.0.0.1). The registry lives in
`~/.hangar18`; tests point `HOME` at a temp folder so they never touch the real one.

## Code style

- **Arrow functions:** `const doThing = () => ...`, not `function doThing()`. Components too: `const App = () => ...`.
- **Top-down order:** define a function before the code that uses it, so a file reads from top to bottom.
  Helpers first, then the functions built on them.
- **Exports at the bottom** in one statement: `export { register, unregister };` (`export type { ... }` for
  types). No `export` in front of declarations. Biome enforces this (`useExportsLast`).
- **No unneeded options or defaults:** if something is always required, require it. No optional parameters,
  default values, flags or parameters "for later" that no caller uses.
- **Least code that does the job:** no speculative helpers, layers or commands. Add them when a feature needs them.

## Working style

- **The user runs the app, not Claude.** Hangar 18 runs as a service on :4180 (the built `dist/`), and the user
  keeps `npm run dev` open on :5173 (server :4181) to watch changes live. Don't start, stop or restart either;
  verify work with `npm run check`. After a change the service should pick up, say so: the user runs
  `npm run build` and `launchctl kickstart -k gui/$(id -u)/dev.hangar18.server`.

- Build feature by feature, from `.hangar18/FEATURES.md` and `.hangar18/BUGS.md`. Tests for every piece of logic
  (file format, CLI, registry).
- This repo is itself a Hangar 18 project, with `.hangar18/` git-ignored for now: `CHANGELOG.md` and `.hangar18/*.md` follow
  the rules in `skill/hangar18/SKILL.md`.
- When a feature or bug is done: remove it from its file and add an entry at the top of `CHANGELOG.md`.
- Keep dependencies few; ask before adding a large one.
- Commit only when asked.
