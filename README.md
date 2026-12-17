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
