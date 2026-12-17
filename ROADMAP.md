# Hangar 18: roadmap

Hangar 18 is a stateless, self-hosted dashboard for the dev VM: no database, no state of its own.
Each project's features, bugs, changelog and notes are plain markdown files in the project's repo;
chats are Claude Code's own sessions on disk. Source of decisions: `scraps/devhub-handoff/HANDOFF.md`
(the design was called "devhub"; it is now Hangar 18). Screens: `scraps/devhub-handoff/design/`.
`scraps/` is local only and not in git.
Where this roadmap and the handoff disagree, this roadmap wins.

We build feature by feature. Each feature is done when it works end to end, has tests where there is
logic, and is checked off here.

Status: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Decisions

- **Minimal footprint on a project.** Hangar 18 adds only:
  - a top-level `CHANGELOG.md` (next to `README.md` and `CLAUDE.md`), always in git
  - a `.hangar18/` folder with the Hangar 18 data: `FEATURES.md`, `BUGS.md`, `SCRATCHPAD.md`, `media/` (pasted
    images) and `project.json`:
    ```json
    { "repo": "https://gitea.example/me/invoicer", "stagingPort": 41002 }
    ```
  - At registration the skill asks whether `.hangar18/` goes into git; if not, it is git-ignored and the data lives
    only on that machine. Hangar 18 itself doesn't care: it reads and writes the files either way.
- **Code and data are separate.**
  - Code: the cloned Hangar 18 repo, wherever the user put it. Updating is `git pull` + build + restart.
    Nothing is copied, so nothing gets out of sync.
  - Data: `~/.hangar18/registry.json` in the user's home folder: name and path of every registered project
    (the only list of projects; no folder scanning).
- **`hangar18` CLI** (in this repo, put on the PATH at install) has two commands, `register` and `unregister`,
  each taking one JSON payload. The skill uses it, so the registry format lives in one place.
  It is put on the PATH as a small shim script in `~/.hangar18/bin/hangar18` that runs the CLI from the repo,
  so it keeps working when the active Node version changes.
- **Install through Claude.** `INSTALL.md` is written for Claude Code to follow: it installs dependencies,
  finds a free port and suggests it, puts the CLI on the PATH, links the skill, and sets up the service.
  There is no install, service or update code: Claude follows the steps.
- **`hangar18` skill** in `~/.claude/skills/` teaches Claude in any project how to register and unregister it.
- **Network:** the server serves the frontend and API on one port, set with `HANGAR18_PORT` (default 4180) in the
  service definition. `HANGAR18_HOST` is `127.0.0.1`
  (only this machine) or `0.0.0.0` (any device that can reach the machine, like a published Docker port).
  The installer asks "Should Hangar 18 be reachable from other devices on your network?" and warns that there is
  no login, so anyone who can reach that IP and port can read and edit the project files.
- **Runs as a system service** by default: systemd on Linux (the VM), launchd on macOS, a Windows option later.
  Docker is possible but not the default.
- **Stack:** Node + Hono (HTTP + server-sent events) + React, TypeScript everywhere.

---

## Phase 0: Repo setup and skeleton

- [x] `CLAUDE.md` for this repo: what Hangar 18 is, stack, commands, markdown rules, look tokens, "no database"
- [x] `.gitignore` (`node_modules`, `dist`, `.DS_Store`, `.git-sha1-backup/`, `.scannerwork/`, the handoff zip)
- [x] Node + TypeScript project: Hono server (`/api/health`, serves the built web app with SPA fallback),
      React frontend (Vite), shared types in `src/shared`
- [x] Lint + format (Biome), test runner (Vitest), typecheck for server and web
- [x] Commands: `npm run dev`, `npm run build`, `npm start`, `npm run check`

## Phase 1: Registry

- [x] `~/.hangar18/registry.json`: a plain array of `{ "name", "path" }`, used to list project titles and to find
      a project's folder
- [x] `register(project)`: adds the project, replacing an entry with the same path (no validation: the caller is Claude)
- [x] `unregister(project)`: removes the entry with the same path
- [x] CLI: `hangar18 register '<json>'` and `hangar18 unregister '<json>'`
- [x] Tests

## Phase 2: The hangar18 skill

- [x] `skill/hangar18/SKILL.md`, which tells Claude how to:
  - [x] create missing `CHANGELOG.md` and `.hangar18/FEATURES.md`, `BUGS.md`, `SCRATCHPAD.md` with the right H1
  - [x] create `.hangar18/project.json`: repo link (from the git remote, confirmed with the user) and staging port
  - [x] run `hangar18 register` / `hangar18 unregister` with the project's name and absolute path
  - [x] follow the markdown rules (H2 items, three blank lines between items, changelog `YYYY-MM-DD: title` with a body of bullet points only)
  - [x] follow the working rules: remove a feature/bug when picking it up, add a CHANGELOG entry when done
- [x] Hangar 18 registers itself as its first project (dogfood)

## Phase 3: Install and service

- [x] `INSTALL.md` for Claude to follow, no install code: check Node, build, suggest a free port and confirm it,
      ask whether it should be reachable from other devices, write the `~/.hangar18/bin/hangar18` shim and add it
      to the PATH, link the skill into `~/.claude/skills/`, install the service, check the health endpoint
- [x] Service: launchd LaunchAgent on macOS, systemd user unit (with linger) on Linux
- [x] Update and uninstall steps in the same file
- [x] Installed on macOS by following INSTALL.md
- [x] Dev server on port 4181, so `npm run dev` runs next to the service on 4180
- [ ] Install on the VM (Linux)

## Phase 4: File layer (server)

- [x] `listProjects()`: the registry plus each `.hangar18/project.json` (repo link, staging port), last edited first
      (newest change to one of the four md files)
- [x] `readProjectFile(path, file)`: a file's contents, or `undefined` when it is missing so the UI can show a message
- [x] `splitItems` with tests (the H1 file title is not an item; each H2 starts an item, its body runs to the next H2; `## ` inside code blocks stays body)
- No cache: the files are small and read per request. Add one only if it gets slow.

## Phase 5: API + live updates

- [x] REST: list projects, read a project's files, read items
- [x] File watcher on `README.md`, `CLAUDE.md`, the four md files, `.hangar18/project.json` and `~/.hangar18/registry.json`
- [x] Server-sent events push file changes to the browser (built into Hono; a websocket would need two extra packages)

## Phase 6: Simple frontend shell

- [x] Dark theme from the handoff tokens, Inter + JetBrains Mono
- [x] Project menu (a thin bar along the left edge, opens over the page on hover, caret pins it open, last edited first)
- [x] Home opens the last edited project with the menu pinned open
- [x] Project header: name, repo button, Staging button (`:port`, new tab), tabs
- [x] Markdown rendering with markdown-it, restricted to the allowed elements

## Phase 7: First tabs (read-only)

- [x] Overview: README.md / CLAUDE.md switch, rendered
- [x] Features: cards with title + body
- [x] Bugs: cards with title + body
- [x] Changelog: timeline (date, title, body); split `YYYY-MM-DD: title`
- [x] Scratchpad: one rendered document

## Phase 8: Editing

- [x] `joinItems` (H1 title, H2 items, three blank lines between items) with tests
- [x] Write API: add, edit, remove items; save whole documents. Only `FEATURES.md`, `BUGS.md` and `SCRATCHPAD.md`
  can be written: `README.md` and `CLAUDE.md` are read only, and only Claude writes the changelog
- [x] WYSIWYG editor (TipTap) restricted to the allowed markdown
- [x] Formatting toolbar (H2 only on Scratchpad)
- [x] Features and Bugs: add and edit in a popup with a Save button, remove with a confirm; new items go at the bottom
- [x] Scratchpad edited in place, saved at most every 10 s while typing and when leaving; Rich text / Markdown switch
- [x] Features, bugs and scratchpad move into `.hangar18/`; the skill asks whether that folder goes into git
- [x] Paste images into Features, Bugs and Scratchpad: saved as `.hangar18/media/<date>-<random>.<ext>`
  (PNG, JPEG, GIF, WebP) and written as `![](media/<file>)`, so Claude can open them

## Phase 9: Media tab and app icon

- [x] Media tab: the images in `.hangar18/media/`, as a virtualized grid or list, with title and time since added
- [x] Drop an image anywhere on the tab: a popup asks for its title, which becomes the file name
- [x] Delete one image, or several in select mode (no undo: deletes ask for a confirm)
- [x] Phone sizes for the Media tab: two columns, 44 px tap targets, trash button always shown
- [x] Project menu from the new design: 40 px, logo at the top, "hangar18" with the turned 18
- [x] Page title hangar18, favicon, home screen icon and web app manifest
- [x] Removing a feature or bug deletes its images, unless another item or note still shows them; the skill does the
  same when Claude finishes the work

## Phase 10: Chat, read only

- [x] Chat tab: the project's Claude Code sessions (Agent SDK `listSessions`), last active first
- [x] A chat's history (`getSessionMessages`): the user's messages, Claude's text as markdown, tool calls as
  one-line rows ("Edit src/a.ts +2 −1") that open to show the diff, command output or result
- [x] `claude --resume <id>` with a copy button (on HTTPS or localhost)
- [x] The watcher also watches the project's session folder, so a chat run over SSH shows up live

## Phase 11: Run chats

- [x] New chat and continue a chat from hangar18 (`query()` with `cwd`, `resume`), plain-text prompt with
  attached files (saved in `~/.hangar18/attachments`, their paths listed in the prompt)
- [x] One place drives a session at a time: in-memory running flag, Stop button
- [x] The run keeps going on the server when the browser closes
- [x] Check how the SDK signs in: the user's own Claude Code (`~/.local/bin/claude`) and its login, as over SSH;
  no API key. Permissions are as for `claude -p` until Phase 12: what would ask is denied

## Phase 12: Permission prompts

- [ ] `canUseTool` prompts held in memory: Allow once / Allow for this chat / Deny
- [ ] "Waiting for approval" in the chat list

---

## Later

- Videos in the Media tab (Playwright recordings)
- Phone layouts + installable to the home screen
- MCP server so Claude can call Hangar 18 directly (shown in the Sketch)
- Windows support
- Docker image, for people who prefer it over a service
- Mattermost bot

## Open questions

1. How Claude saves Playwright screenshots and videos to `.hangar18/media/` (no link to a feature needed).
