# Hangar 18: roadmap

Hangar 18 is a stateless, self-hosted dashboard for the dev VM: no database, no state of its own.
Each project's features, bugs, changelog and notes are plain markdown files in the project's repo;
chats are Claude Code's own sessions on disk. Source of decisions: `scraps/devhub-handoff/HANDOFF.md`
(the design was called "devhub"; it is now Hangar 18). Screens: `scraps/devhub-handoff/design/`.
Where this roadmap and the handoff disagree, this roadmap wins.

We build feature by feature. Each feature is done when it works end to end, has tests where there is
logic, and is checked off here.

Status: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Decisions

- **Minimal footprint on a project.** Hangar 18 adds only:
  - top-level `FEATURES.md`, `BUGS.md`, `CHANGELOG.md`, `SCRATCHPAD.md` (next to `README.md` and `CLAUDE.md`)
  - a `.hangar18/` folder in the project, starting with `.hangar18/project.json`:
    ```json
    { "repo": "https://gitea.example/me/invoicer", "stagingPort": 41002 }
    ```
- **Code and data are separate.**
  - Code: the cloned Hangar 18 repo, wherever the user put it. Updating is `git pull` + build + restart,
    wrapped in `hangar18 update`. Nothing is copied, so nothing gets out of sync.
  - Data: `~/.hangar18/` in the user's home folder:
    - `config.json`: port, path to the Hangar 18 repo
    - `registry.json`: name and path of every registered project (the only list of projects; no folder scanning)
    - `logs/`
- **`hangar18` CLI** (in this repo, put on the PATH at install) does everything that touches `~/.hangar18/`,
  so validation and de-duplication live in one place. Skills and humans both use it.
  It is put on the PATH as a small shim script in `~/.hangar18/bin/hangar18` that runs the CLI from the repo,
  so it keeps working when the active Node version changes.
- **Install through Claude.** `INSTALL.md` is written for Claude Code to follow: it installs dependencies,
  finds a free port and suggests it, writes the config, puts the CLI on the PATH, installs the skill, and sets up the service.
- **`hangar18` skill** in `~/.claude/skills/` teaches Claude in any project how to register and unregister it.
- **Network:** the server serves the frontend and API on one port. `config.json` has a `host` setting: `127.0.0.1`
  (only this machine) or `0.0.0.0` (any device that can reach the machine, like a published Docker port).
  The installer asks "Should Hangar 18 be reachable from other devices on your network?" and warns that there is
  no login, so anyone who can reach that IP and port can read and edit the project files.
- **Runs as a system service** by default: systemd on Linux (the VM), launchd on macOS, a Windows option later.
  Docker is possible but not the default.
- **Stack:** Node + Hono (HTTP + websocket) + React, TypeScript everywhere.

---

## Phase 0: Repo setup and skeleton

- [x] `CLAUDE.md` for this repo: what Hangar 18 is, stack, commands, markdown rules, look tokens, "no database"
- [x] `.gitignore` (`node_modules`, `dist`, `.DS_Store`, `.git-sha1-backup/`, `.scannerwork/`, the handoff zip)
- [x] Node + TypeScript project: Hono server (`/api/health`, serves the built web app with SPA fallback),
      React frontend (Vite), shared types in `src/shared`
- [x] Lint + format (Biome), test runner (Vitest), typecheck for server and web
- [x] Commands: `npm run dev`, `npm run build`, `npm start`, `npm run check`

## Phase 1: CLI and data folder

- [ ] `~/.hangar18/` layout, created on first use; `config.json` and `registry.json` schemas with validation
- [ ] `hangar18 register [path]`: checks the project, adds `{ name, path }` to the registry, without duplicates
- [ ] `hangar18 unregister [path|name]`: removes it from the registry (the project's files stay untouched)
- [ ] `hangar18 list`: registered projects, flags missing folders
- [ ] `hangar18 check [path]`: reports missing md files or `.hangar18/project.json` (what the skill fixes)
- [ ] `hangar18 port`: suggests a free port
- [ ] Tests for all of the above against a temp home folder

## Phase 2: The hangar18 skill

- [ ] `skill/hangar18/SKILL.md`, which tells Claude how to:
  - [ ] create missing `FEATURES.md`, `BUGS.md`, `CHANGELOG.md`, `SCRATCHPAD.md` with the right H1
  - [ ] create `.hangar18/project.json`: repo link (read from the git remote, confirm with the user) and staging port
  - [ ] run `hangar18 register` / `hangar18 unregister`
  - [ ] follow the markdown rules (H2 items, three blank lines between items, changelog `YYYY-MM-DD: title`)
  - [ ] follow the working rules: remove a feature/bug when picking it up, add a CHANGELOG entry when done
- [ ] Hangar 18 registers itself as its first project (dogfood)

## Phase 3: Install and service

- [ ] `INSTALL.md` for Claude to follow: check Node version, `npm ci`, build, suggest a free port and confirm it with the user, ask whether it should be reachable from other devices (`host`),
      write `~/.hangar18/config.json`, write the shim to `~/.hangar18/bin/` and add that folder to the PATH, copy the skill to `~/.claude/skills/`, install the service
- [ ] `hangar18 service install | uninstall | status | restart`, per OS:
  - [ ] Linux: systemd user unit (with `loginctl enable-linger` so it runs without a login session)
  - [ ] macOS: launchd LaunchAgent plist
  - [ ] Windows: Task Scheduler task at logon (later; documented as not yet supported until then)
- [ ] `hangar18 update`: `git pull`, `npm ci`, build, restart the service
- [ ] Optional `Dockerfile` / compose example for people who want Docker (mounts `~/.hangar18` and the project folders)

## Phase 4: File layer (server)

- [ ] Read the registry; per project read `.hangar18/project.json`; sort projects last edited first
- [ ] `splitItems` / `joinItems` with tests for the format rules (H1 title, H2 items, three blank lines, fences)
- [ ] Changelog title parsing (`YYYY-MM-DD: title`), newest first
- [ ] Read on open, cache until the file changes (no parsing at startup)
- [ ] Clear errors for a registered project whose folder or files are missing

## Phase 5: API + live updates

- [ ] REST: list projects, read a project's files, read items
- [ ] File watcher on `README.md`, `CLAUDE.md`, the four md files, `.hangar18/project.json` and `~/.hangar18/registry.json`
- [ ] Websocket pushes file changes to the browser

## Phase 6: Simple frontend shell

- [ ] Dark theme from the handoff tokens, Inter + JetBrains Mono
- [ ] Project menu (left rail, collapsed, expands on hover, last edited first)
- [ ] Home opens the last edited project with the menu expanded
- [ ] Project header: name, repo button, Staging button (`:port`, new tab), tabs
- [ ] Markdown rendering with markdown-it, restricted to the allowed elements

## Phase 7: First tabs (read-only)

- [ ] Overview: README.md / CLAUDE.md switch, rendered
- [ ] Features: cards with title + body
- [ ] Bugs: cards with title + body
- [ ] Changelog: timeline (date, title, body)
- [ ] Scratchpad: one rendered document

## Phase 8: Editing

- [ ] Write API: add, edit, remove items; save whole documents (atomic writes)
- [ ] WYSIWYG editor (TipTap) restricted to the allowed markdown
- [ ] Formatting toolbar (H2 only on Scratchpad)
- [ ] Edit in place on Overview, Features, Bugs, Scratchpad (Changelog stays read-only)
- [ ] Scratchpad Rich text / Markdown switch

---

## Later

- Chat over the Claude Agent SDK (sessions, resume, permission prompts, tool call rows)
- Media tab (Playwright screenshots and videos)
- Phone layouts + installable to the home screen
- MCP server so Claude can call Hangar 18 directly (shown in the Sketch)
- Windows service support
- Mattermost bot

## Open questions

1. Media storage location and how media links to a feature (needed only for the Media tab).
