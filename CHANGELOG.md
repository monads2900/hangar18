# Changelog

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
