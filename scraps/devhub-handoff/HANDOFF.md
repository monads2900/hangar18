# devhub: handoff

Everything decided so far, from the design conversation on 2026-11-26 to 2026-12-14.
The `design/` folder holds the current screens. This file wins over anything older.

## What devhub is

A small web app on my dev VM that gives an overview of my projects. It's minimal by design.
Claude Code does the work; devhub shows and edits the plain files that Claude Code also reads and writes.

- **No database.** All state is plain files in each project folder, plus Claude Code's own session files.
- **Same data from every side.** A change made in the browser, over SSH, or by Claude must show up everywhere.
- **Single user.** Reached over my VPN, also from my phone.

## Per project

Each project is a folder on the VM, e.g. `/srv/projects/invoicer`, with:

| Path | What | Edited by |
|---|---|---|
| `README.md`, `CLAUDE.md` | Shown on the Overview tab | Me (and Claude) |
| `devhub/Features.md` | Feature list | Me (add, edit); Claude removes a feature when it picks it up |
| `devhub/Bugs.md` | Bug list | Me (add, edit); Claude removes a bug when it's fixed |
| `devhub/Changelog.md` | What was done | Claude only; read-only in devhub |
| `devhub/Scratchpad.md` | Loose notes | Me and Claude |
| media folder | Playwright screenshots and videos | Claude |
| `~/.claude/projects/<encoded-path>/*.jsonl` | Claude Code chat sessions | Claude Code |

`devhub/` at the repo root is an assumption; the location is not final.
Each project also has a Gitea repo and a staging frontend port (the local docker compose stack).

## Markdown rules

Only these elements are allowed: H1–H4, **bold**, *italic*, links, bulleted and numbered lists,
checkboxes (`- [ ]`), fenced code blocks (```), and tables. No inline code, images or HTML.

- **H1** is the file title and equals the file name (`# Features`). It is never shown in the editor.
- **Features.md, Bugs.md, Changelog.md:** H2 is reserved for item titles. Bodies may use H3 and H4 only.
- **Scratchpad.md:** one free document; H2, H3 and H4 are all available.
- **Items** are separated by exactly three blank lines:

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

- **Changelog** item titles start with an ISO date (no time), newest first:

```markdown
# Changelog

## 2026-12-03: Added CSV export for the invoice list
Export button on the invoice list. Columns follow the accountant template.



## 2026-11-29: Added contacts per client
Each client has contacts with name, email and role.
```

### Splitting a file into items

The server only splits files into `{ title, body }`; the browser renders the markdown.
Lines starting with `## ` inside a code block are not item titles:

```ts
export type Item = { title: string; body: string };

export function splitItems(md: string): Item[] {
  const items: Item[] = [];
  let current: Item | null = null;
  let inFence = false;
  for (const line of md.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (!inFence && line.startsWith('## ')) {
      if (current) items.push(current);
      current = { title: line.slice(3).trim(), body: '' };
    } else if (current) {
      current.body += line + '\n';
    }
  }
  if (current) items.push(current);
  return items.map((i) => ({ ...i, body: i.body.trim() }));
}

export function joinItems(fileTitle: string, items: Item[]): string {
  return `# ${fileTitle}\n\n` + items.map((i) => `## ${i.title}\n${i.body}`).join('\n\n\n\n') + '\n';
}
```

Changelog titles parse as `^(\d{4}-\d{2}-\d{2}): (.+)$`.

## Screens

See `design/`. Desktop pages are `Name.dc.html`; phone pages are `MobileName.dc.html` (390 × 844).
They are Claude Design canvas files: plain HTML with inline styles plus a small template syntax
(`{{value}}`, `<sc-for>`, `<sc-if>`, `<dc-import>` for shared components). Use them as the visual
and structural reference, not as code to ship.

- **Project menu** (`ProjectRail`): left bar, collapsed by default, expands on hover. Lists project names, last edited first.
- **Home** (`Main`): opens the last edited project with the menu expanded.
- **Header** (`ProjectHeader`): project name, Gitea repo button, Staging button (frontend port, new tab), tabs:
  Overview · Chat · Features · Bugs · Changelog · Scratchpad · Media.
- **Overview:** README.md / CLAUDE.md switch in one card, rendered markdown, Edit button.
- **Chat:** see below.
- **Features, Bugs:** cards with the H2 title and the body, edited in place (WYSIWYG). The formatting toolbar
  appears on the focused card. Add button opens Title + body editor. Remove deletes the item from the file.
- **Changelog:** read-only timeline: date, title, body.
- **Scratchpad:** one WYSIWYG document with a Rich text / Markdown switch.
- **Media:** grid of Playwright screenshots and videos, filter by type and feature.
- **Formatting toolbar** (`MdToolbar`): H2 (Scratchpad and chat only), H3, H4 · bold, italic, link ·
  bulleted, numbered, checklist · code block, table. On phones it scrolls sideways.
- **Phone:** compact header (menu button, name, Gitea, Staging, scrolling tabs), one column, 44 px tap targets.
- **Sketch** (`Sketch.dc.html`): architecture overview, not an app screen.

### Look

Dark, after the Switchboard app. Inter for text, JetBrains Mono for paths, ports and commands.

| Token | Value |
|---|---|
| Background | `#111118` |
| Panel / card | `#16161e`, menu `#15151c` |
| Border | `rgba(255,255,255,.08)` |
| Text | `#e6e6ef`, strong `#f4f4f8`, body `#c4c4d0`, muted `#8b8b9c` |
| Accent | `#8088ff`; buttons `rgba(128,136,255,.16)` fill, `rgba(128,136,255,.55)` border, `#c9ccff` text |
| Warning / waiting | `#f5a35c` |
| Success | `#7ee2a4` |

## Chat

A chat UI over real Claude Code sessions. No chat storage of its own.

- Use the **Claude Agent SDK** (TypeScript) with `cwd` set to the project folder.
  - New chat: `query({ prompt, options: { cwd } })`; take the session id from the first message.
  - Continue: `options.resume = sessionId`.
  - List chats: `listSessions()`; history: `getSessionMessages()`; titles: `renameSession()`.
  - Permission prompts: the `canUseTool` callback → Allow once / Allow for this chat / Deny in the UI.
- Sessions are the same files the CLI uses, so `claude --resume <id>` over SSH continues a phone chat and vice versa.
  Show that command with a copy button. Only one place should drive a session at a time;
  keep an in-memory "running" flag (no database).
- Render Claude's text as markdown. Render tool calls as collapsed one-line rows
  ("Edit app/models/invoice.py +42 −3") that expand to show details.
- The prompt is written in the same WYSIWYG editor and sent as markdown.
- If I close the phone mid-task, the run continues on the server; reopening reloads the session from disk.

## Out of scope for now

- Mattermost bot (later).
- Session browsing beyond the Chat tab: TWICC handles that.
- Playwright and SonarQube are Claude Code skills; devhub only shows their media.

## Stack

- **TypeScript everywhere.** Node (already on the VM for Claude Code) or Bun; Hono for HTTP + websocket.
- **Claude Agent SDK** (`@anthropic-ai/claude-agent-sdk`) for chat.
- **Editor:** ProseMirror-based (Milkdown or TipTap), restricted to the allowed elements, reading and writing markdown.
- **Rendering:** markdown-it (about 10× faster than remark in a quick test; both fine per file).
- **File watching** on `devhub/*.md`, README.md and CLAUDE.md, pushing changes to the browser over the websocket.
- **Don't parse at startup:** read a project's files when it's opened, cache until the file changes.
  Load chat history only when a chat is opened.
- **Phone:** the same web app, installable to the home screen, over the VPN.

## Suggested build order

1. File layer: project discovery, `splitItems` / `joinItems`, read/write, watcher. Tests for the format rules.
2. API + websocket.
3. Desktop UI: menu, header, Overview, Features, Bugs, Changelog, Scratchpad, Media.
4. Editor restricted to the allowed markdown.
5. Chat over the Agent SDK, with permission prompts.
6. Phone layouts.

## Open questions

- Final location of the `devhub/` folder in each project.
- Where Playwright media is stored and how it's linked to a feature.
- How projects are discovered (a fixed parent folder such as `/srv/projects`, or a config list).
