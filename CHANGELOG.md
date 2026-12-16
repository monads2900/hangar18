# Changelog

## 2026-12-16: Added the hangar18 skill
Phase 2 of the roadmap: a Claude Code skill that registers a project with Hangar 18.

- Creates the missing FEATURES.md, BUGS.md, CHANGELOG.md and SCRATCHPAD.md, and the project.json with the repo link and staging port
- Registers and unregisters the project with the hangar18 CLI
- Describes the markdown rules for the four files and when Claude updates them
- Hangar 18 is registered as its own first project



## 2026-12-16: Added the project registry and the hangar18 CLI
Phase 1 of the roadmap. Registered projects are kept in registry.json in the .hangar18 folder in the home folder:
a list of objects with a name and a path, so Hangar 18 can list the project titles and find each project's folder.

- register: takes a JSON payload with a name and a path; registering the same path again replaces it
- unregister: takes the same payload and removes the project with that path



## 2026-12-15: Set up the project skeleton
Phase 0 of the roadmap: a Node and TypeScript project that Hangar 18 is built on.

### Added
- Hono server with a health endpoint; in production it also serves the built web app on the same port
- React and Vite frontend with the dark theme tokens and the Inter and JetBrains Mono fonts, bundled locally
- Shared types for the API between server and web
- Biome for linting and formatting, Vitest for tests, separate type checks for server and web
- Commands for dev, build, start and check
- CLAUDE.md with the rules, layout and commands; ROADMAP.md with the decisions and phases
- Design reference from the devhub handoff in scraps
