---
name: hangar18
description: Register or unregister a project with Hangar 18, and keep its CHANGELOG.md and its .hangar18/FEATURES.md, BUGS.md and SCRATCHPAD.md in the right format. Use when the user asks to add a project to Hangar 18 (or remove it), or when working in a project that has a .hangar18 folder.
---

# Hangar 18

Hangar 18 is a dashboard over a few markdown files in each registered project. It has no database: the files are
the data. You (Claude) and the user both read and write them.

| Path | What |
|---|---|
| `README.md`, `CLAUDE.md` | Shown in Hangar 18, never changed by it |
| `CHANGELOG.md` | What was done; only you write it. Always in git |
| `.hangar18/FEATURES.md` | Features to build |
| `.hangar18/BUGS.md` | Bugs to fix |
| `.hangar18/SCRATCHPAD.md` | Loose notes |
| `.hangar18/media/` | Images pasted into those three files, and images the user drops on the Media tab |
| `.hangar18/project.json` | Repo link and staging port |

## Register a project

Run these steps from the project's root folder (`git rev-parse --show-toplevel`).

1. If `FEATURES.md`, `BUGS.md` or `SCRATCHPAD.md` sit at the top level (an older layout), move them into
   `.hangar18/` (`git mv` when they are tracked).

2. Create the files that are missing, each with only its H1:

   | File | Content |
   |---|---|
   | `CHANGELOG.md` | `# Changelog` |
   | `.hangar18/FEATURES.md` | `# Features` |
   | `.hangar18/BUGS.md` | `# Bugs` |
   | `.hangar18/SCRATCHPAD.md` | `# Scratchpad` |

   If the project already has one of these files in another format, ask the user before changing it.

3. Create `.hangar18/project.json`:

   ```json
   { "repo": "https://gitea.example/me/invoicer", "stagingPort": 41002 }
   ```

   - `repo`: web link to the repo. Derive it from `git remote get-url origin` (turn `git@host:me/x.git` into
     `https://host/me/x`) and confirm with the user.
   - `stagingPort`: the port the project's staging frontend listens on (look in its docker compose file), confirm
     with the user. Leave it out if there is none.

4. Ask the user whether the Hangar 18 data should be in git: everything in `.hangar18/` (features, bugs,
   scratchpad, pasted images, project.json). README.md, CLAUDE.md and CHANGELOG.md are always in git.
   - Yes: change nothing; the folder is committed like any other.
   - No: add `.hangar18/` to the project's `.gitignore`. Tell the user the data then lives only on this machine:
     a clone elsewhere has no features, bugs, scratchpad or images.

5. Register, with the project's name (ask the user; suggest the folder name) and its absolute path:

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
and tables. Images only in `FEATURES.md`, `BUGS.md` and `SCRATCHPAD.md`, and only from the media folder, written
relative to the file: `![what it shows](media/2026-12-16-14-35-02-a1b2.png)`. Not allowed: inline code, HTML.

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

- When you start on a feature from `.hangar18/FEATURES.md`, remove it from the file.
- When you fix a bug from `.hangar18/BUGS.md`, remove it from the file.
- When a feature, bug or note has an image, open it (`.hangar18/media/<file>`) with Read when it helps: it is often
  a screenshot of what the user means.
- When you have finished a feature or fixed a bug that had images, delete those images from `.hangar18/media/`,
  unless another file in `.hangar18/` still shows them. Note the file names when you remove the item, because you
  still need the images while you work on it. (Removing an item in Hangar 18 itself deletes its images the same way.)
- When you finish a piece of work, add an entry at the top of `CHANGELOG.md`. Only you write the changelog.
- `.hangar18/SCRATCHPAD.md` is shared loose notes: add to it when useful, don't rewrite what the user wrote.
