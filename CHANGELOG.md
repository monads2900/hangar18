# Changelog

## 2026-12-17: Added permission prompts to chats
- When Claude Code needs permission in a chat run from hangar18, the chat shows what it wants to do, with the command or the diff, and waits
- Allow once, Allow for this chat or Deny; Deny stops the turn, as Esc does in a terminal
- Allow for this chat uses the rules Claude Code suggests, keeps them for the next prompts in that chat and never writes them to a settings file
- A chat that waits says Waiting for your approval, and comes first in the chat list with an orange dot
- On phones the New chat button shows how many chats are waiting
- Prompts and what was allowed are kept in memory, so a restart of hangar18 forgets them
- The roadmap is finished and removed; what is left moved to the features list



## 2026-12-17: Chats can be started and continued from hangar18
- Phase 11 of the roadmap: a message box below each chat sends the next prompt as plain text
- New chat starts Claude Code in the project's folder and opens the chat; with no chats yet, the Chat tab opens a new one
- Runs use the Claude Code installed on the machine with its own login and settings, the same as over SSH
- A run keeps going when the browser closes, and its messages show up live
- While a chat runs it says Running, the Send button turns into Stop, and nothing else can be sent to it
- When a run fails, the chat says why, such as when Claude Code is not signed in
- Files can be pasted, dropped on the message box or picked with the paperclip; they are saved in ~/.hangar18/attachments and the prompt lists their paths, so Claude reads them like a file path given in a terminal
- Enter sends on a computer and Shift+Enter makes a new line; on phones Enter makes a new line
- Until approval prompts are added, anything Claude would ask permission for is denied, as with claude -p
- A restart of hangar18 stops the runs it was doing



## 2026-12-17: Added jumping through a chat and the phone project menu
- A small pill at the bottom right of a chat jumps to the top, to your previous or next prompt, and to the latest message
- The pill counts your prompts, and the prompt you jump to flashes for a moment
- Alt with Home, the up and down arrows or End does the same from the keyboard
- A dot on the latest button shows that new output came in below while you were reading further up
- A chat opens at the end and stays there while new output comes in
- On desktop the chat title row stays put while the conversation scrolls, and the chat list scrolls on its own
- On phones a column on the right of the chat holds the chat list button and the jump pill, which is one round button at the end of the chat
- On phones the project bar on the left is gone: a menu button in the header opens the projects as a full page
- The design files in scraps are replaced with the latest version



## 2026-12-17: Updated the design for phones
- On phones the project header and its tabs are pinned at the top, and smaller
- All text on phones is one step smaller than on desktop, with 11 px as the smallest size
- The Chat tab fills the screen on phones too, with a chat bar at the top that stays while the chat scrolls
- The chat bar has a button at the top left that opens the chat list as a full page
- The phone chat list has a search that filters as you type, and groups the chats as Today, This week and Earlier
- The active tab scrolls into view when the tabs are wider than the screen
- The caret in the closed project menu sits in the middle of the bar
- The design files in scraps are replaced with the latest version



## 2026-12-16: Added the Chat tab, read only
- Phase 10 of the roadmap: the Chat tab lists the project's Claude Code sessions, last active first
- Opening a chat shows the conversation: your messages as bubbles, Claude's text as markdown, and each tool call as one line that opens to show the diff, command output or result
- Long tool output is cut at 200 lines, so a big file read doesn't slow the page down
- Each chat shows its claude --resume command with a copy button, to continue it in a terminal
- Chats update live, also when they run over SSH
- Uses the Claude Agent SDK to read Claude Code's own session files; hangar18 stores nothing



## 2026-12-16: Added the Media tab and the app icon
- The Media tab shows the images in .hangar18/media as a grid or a list, with their title and how long ago they were added
- Only the rows on screen are drawn, so a long list of images stays fast
- Dropping an image anywhere on the Media tab asks for a title and saves the image under that name
- Images can be deleted one by one, or several at once in select mode; both ask for a confirm first
- On phones the grid has two columns, the buttons are larger and the trash button is always shown
- The project menu is 40 px wide, with the app logo at the top and the name "hangar18" when it is open
- The page is called hangar18 and has a favicon, a home screen icon and a web app manifest
- Removing a feature or bug in hangar18 also deletes its images, unless another feature, bug or note still shows them
- The skill deletes a feature's or bug's images once the work is done, with the same exception



## 2026-12-16: Added editing
- Phase 8 of the roadmap: features, bugs and the scratchpad can be edited in Hangar 18
- Features and bugs are added and edited in a popup with a title, a formatting toolbar and a Save button
- Inside a table the toolbar adds buttons to add and delete rows and columns
- New features and bugs go at the bottom of the file; removing one asks for a confirm first
- The scratchpad is edited in place in rich text or markdown, and saved at most every 10 seconds while typing
- Edits to an item reread the file first, so changes Claude made in the meantime are kept
- README.md and CLAUDE.md stay read only, and only Claude writes the changelog
- Features, bugs and the scratchpad moved into the .hangar18 folder; the skill asks whether that folder goes into git
- Images pasted into features, bugs and the scratchpad are saved in .hangar18/media, so Claude can open them too
- Images are shown at most 480 × 320 px; the saved file keeps its original size



## 2026-12-16: Added the first tabs
- Phase 7 of the roadmap: every tab now shows its file, read only, and updates live when the file changes
- Overview shows README.md or CLAUDE.md, with a switch between the two
- Features and Bugs show one card per item, with the number of items
- Changelog shows a timeline with the date apart from the title, newest first
- Scratchpad shows the whole file as one document
- A missing file shows a message instead of the tab



## 2026-12-16: Added the frontend shell
- Phase 6 of the roadmap: the first real screens, with the tabs still empty
- Project menu as a thin bar along the left edge: it opens over the page on hover, and the caret pins it open for touch screens
- The home page opens the last edited project with the menu pinned open; picking a project unpins it
- Project header with the name, a Repo button, a Staging button that opens the staging port in a new tab, and the tabs
- The project list updates live when a project is registered or its files change
- Markdown rendering limited to the allowed elements, with checkboxes, ready for the tabs



## 2026-12-16: Added the API and live updates
- Phase 5 of the roadmap: the server now serves the projects and pushes changes as they happen
- Lists the registered projects, and serves a project's README.md, CLAUDE.md and four md files, whole or as items
- Only those files can be read through the API, and a missing one returns a clear message
- Watches the registry and each project's files, so a change from Claude, an editor or SSH reaches the browser
- Changes are pushed as server-sent events, which Hono supports without extra packages



## 2026-12-16: Added the file layer
- Phase 4 of the roadmap: the server side that reads the registered projects and their files
- Lists the registered projects with their repo link and staging port, last edited first
- Reads a file from a project, and tells when it is missing so the UI can show a message
- Splits FEATURES.md, BUGS.md and CHANGELOG.md into items: an H2 title with its body



## 2026-12-16: Added the install guide
- Phase 3 of the roadmap. INSTALL.md tells Claude Code how to install Hangar 18 as a service, without install code
- Checks Node, builds, suggests a free port and asks whether Hangar 18 should be reachable from the network
- Puts the hangar18 command on the PATH and links the skill into the Claude skills folder
- Runs Hangar 18 as a launchd service on macOS and a systemd user service on Linux
- Steps to update and uninstall
- Installed on this Mac; the dev server moved to port 4181 so it runs next to the service on 4180



## 2026-12-16: Added the hangar18 skill
- Phase 2 of the roadmap: a Claude Code skill that registers a project with Hangar 18
- Creates the missing FEATURES.md, BUGS.md, CHANGELOG.md and SCRATCHPAD.md, and the project.json with the repo link and staging port
- Registers and unregisters the project with the hangar18 CLI
- Describes the markdown rules for the four files and when Claude updates them
- Hangar 18 is registered as its own first project



## 2026-12-16: Added the project registry and the hangar18 CLI
- Phase 1 of the roadmap: registered projects are kept in registry.json in the .hangar18 folder in the home folder
- Each project is an object with a name and a path, so Hangar 18 can list the project titles and find each project's folder
- register: takes a JSON payload with a name and a path; registering the same path again replaces it
- unregister: takes the same payload and removes the project with that path



## 2026-12-15: Set up the project skeleton
- Phase 0 of the roadmap: a Node and TypeScript project that Hangar 18 is built on
- Hono server with a health endpoint; in production it also serves the built web app on the same port
- React and Vite frontend with the dark theme tokens and the Inter and JetBrains Mono fonts, bundled locally
- Shared types for the API between server and web
- Biome for linting and formatting, Vitest for tests, separate type checks for server and web
- Commands for dev, build, start and check
- CLAUDE.md with the rules, layout and commands; ROADMAP.md with the decisions and phases
- Design reference from the devhub handoff in scraps
