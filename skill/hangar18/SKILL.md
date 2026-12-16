---
name: hangar18
description: Register or unregister a project with Hangar 18, and keep its FEATURES.md, BUGS.md, CHANGELOG.md and SCRATCHPAD.md in the right format. Use when the user asks to add a project to Hangar 18 (or remove it), or when working in a project that has a .hangar18 folder.
---

# Hangar 18

Hangar 18 is a dashboard that shows and edits four markdown files at the top level of each registered project.
It has no database: the files are the data. You (Claude) and the user both read and write them.

## Register a project

Run these steps from the project's root folder (`git rev-parse --show-toplevel`).

1. Create the files that are missing, each with only its H1:

   | File | Content |
   |---|---|
   | `FEATURES.md` | `# Features` |
   | `BUGS.md` | `# Bugs` |
   | `CHANGELOG.md` | `# Changelog` |
   | `SCRATCHPAD.md` | `# Scratchpad` |

   If the project already has one of these files in another format, ask the user before changing it.

2. Create `.hangar18/project.json`:

   ```json
   { "repo": "https://gitea.example/me/invoicer", "stagingPort": 41002 }
   ```

   - `repo`: web link to the repo. Derive it from `git remote get-url origin` (turn `git@host:me/x.git` into
     `https://host/me/x`) and confirm with the user.
   - `stagingPort`: the port the project's staging frontend listens on (look in its docker compose file), confirm
     with the user. Leave it out if there is none.

3. Register, with the project's name (ask the user; suggest the folder name) and its absolute path:

   ```bash
   hangar18 register '{"name": "invoicer", "path": "/srv/projects/invoicer"}'
   ```

## Unregister a project

```bash
hangar18 unregister '{"name": "invoicer", "path": "/srv/projects/invoicer"}'
```

This only removes the project from Hangar 18's list. Leave its files alone unless the user asks otherwise.

## Format of the files

Allowed: H1–H4, **bold**, *italic*, links, bulleted and numbered lists, checkboxes (`- [ ]`), fenced code blocks
and tables. Not allowed: inline code, images, HTML.

- The H1 is the file title (`# Features`) and stays the only H1.
- `FEATURES.md`, `BUGS.md`, `CHANGELOG.md`: every item starts with an H2 title. Bodies use H3 and H4 only.
  Items are separated by exactly three blank lines.
- `CHANGELOG.md`: titles are `## YYYY-MM-DD: what was done`, newest first. The body is only a bulleted list:
  no paragraphs, headings, other lists, code blocks or tables.
- `SCRATCHPAD.md`: one free document; H2, H3 and H4 are all allowed.

```markdown
# Features

## Recurring invoices
Generate an invoice every month from a template per client.

### Rules
- Created on the 1st, as a draft
- [ ] Decide whether yearly invoices are needed too



## Cache PDF fonts
Load the font set once at startup instead of on every render.
```

## Working with the files

- When you start on a feature from `FEATURES.md`, remove it from the file.
- When you fix a bug from `BUGS.md`, remove it from the file.
- When you finish a piece of work, add an entry at the top of `CHANGELOG.md`. Only you write the changelog.
- `SCRATCHPAD.md` is shared loose notes: add to it when useful, don't rewrite what the user wrote.
