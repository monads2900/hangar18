# Hangar 18

A stateless, self-hosted dashboard for my dev VM: no database and no state of its own. Each project's features, bugs, changelog and notes are plain markdown files in the repo, and chats are Claude Code's own sessions on disk.

## Install

Clone this repo, open Claude Code in it and ask it to install Hangar 18. It follows `INSTALL.md`.

## Development

Requires Node 22.12 or newer.

```bash
npm install
npm run dev      # http://localhost:5173 (API on :4181, next to the installed service on :4180)
npm run check    # lint, typecheck, tests
npm run build && npm start   # production build on http://127.0.0.1:4180
```

See `CHANGELOG.md` for what it does and `CLAUDE.md` for conventions.

## How it works

Hangar 18 reads and writes a fixed set of markdown files in each registered project:

- **`CHANGELOG.md`** (top-level, always in git) — what has been built, newest first
- **`.hangar18/FEATURES.md`** — planned work, one H2 section per item
- **`.hangar18/BUGS.md`** — known bugs, same format
- **`.hangar18/SCRATCHPAD.md`** — free-form notes and drafts

The registry lives in `~/.hangar18/registry.json` — a plain array of `{ name, path }` objects. That is the only state Hangar 18 owns.

Chat sessions are Claude Code sessions on disk, run via the Agent SDK using the user's own `~/.local/bin/claude`. Hangar 18 is an API layer over them, not a wrapper.

## Stack

Node 22+ · TypeScript · Hono · React + Vite · Vitest · Biome · Claude Agent SDK
