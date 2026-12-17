# Installing Hangar 18

Instructions for Claude Code. The user clones this repo, opens Claude Code in it and asks to install Hangar 18.
Below, `<repo>` is the absolute path of this repo, `<node>` the absolute path of node (`command -v node`) and
`<home>` the user's home folder. Service files need absolute paths: `~` is not expanded there.
macOS and Linux are supported; on Windows, tell the user it is not supported yet.

## Install

1. **Node:** `node -v` must be 22.12 or newer. If not, stop and tell the user.
   **Claude Code:** chats run the user's own Claude Code, with its login, from `<home>/.local/bin/claude` (where
   its installer puts it). If that file is missing, tell the user that chats need Claude Code installed with the
   native installer, and signed in.

2. **Build:** in `<repo>`, run `npm ci` and `npm run build`.

3. **Port:** suggest 4180, or the first free port above it. A port is taken when
   `lsof -nP -iTCP:<port> -sTCP:LISTEN` prints anything. Confirm the port with the user.

4. **Network:** ask the user: "Should Hangar 18 be reachable from other devices on your network?"
   Yes → host `0.0.0.0`. No → host `127.0.0.1`. When yes, tell them there is no login: anyone who can reach this
   machine on that port can read and edit the project files.

5. **CLI:** write `~/.hangar18/bin/hangar18` and make it executable (`chmod +x`):

   ```sh
   #!/bin/sh
   exec <node> <repo>/dist/cli/main.js "$@"
   ```

   Add `export PATH="$HOME/.hangar18/bin:$PATH"` to the user's shell profile (`~/.zshrc` or `~/.bashrc`), unless it
   is already there.

6. **Skill:** `mkdir -p ~/.claude/skills && ln -sfn <repo>/skill/hangar18 ~/.claude/skills/hangar18`
   (a link, so updating the repo updates the skill).

7. **Service:** create the logs folder (`mkdir -p ~/.hangar18/logs`), then follow the section for the OS.

8. **Check:** `curl -s http://127.0.0.1:<port>/api/health` returns `"status":"ok"`. Give the user the URL:
   `http://localhost:<port>`, or `http://<this machine's IP>:<port>` when it is reachable from the network.

9. **First project:** offer to register this repo with the hangar18 skill.

### Service on macOS (launchd)

Write `~/Library/LaunchAgents/dev.hangar18.server.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>dev.hangar18.server</string>
  <key>ProgramArguments</key>
  <array>
    <string><node></string>
    <string><repo>/dist/server/main.js</string>
  </array>
  <key>WorkingDirectory</key><string><repo></string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>HANGAR18_PORT</key><string><port></string>
    <key>HANGAR18_HOST</key><string><host></string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string><home>/.hangar18/logs/server.log</string>
  <key>StandardErrorPath</key><string><home>/.hangar18/logs/server.log</string>
</dict>
</plist>
```

Start it: `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/dev.hangar18.server.plist`.

| Action | Command |
|---|---|
| Restart | `launchctl kickstart -k gui/$(id -u)/dev.hangar18.server` |
| Stop and remove | `launchctl bootout gui/$(id -u)/dev.hangar18.server`, then delete the plist |
| Logs | `~/.hangar18/logs/server.log` |

It starts when the user logs in. Projects in `~/Documents`, `~/Desktop` or `~/Downloads` need Full Disk Access for
`<node>` (System Settings → Privacy & Security); tell the user when a registered project is in one of them.

### Service on Linux (systemd)

Write `~/.config/systemd/user/hangar18.service`:

```ini
[Unit]
Description=Hangar 18

[Service]
ExecStart=<node> <repo>/dist/server/main.js
WorkingDirectory=<repo>
Environment=HANGAR18_PORT=<port>
Environment=HANGAR18_HOST=<host>
Restart=on-failure

[Install]
WantedBy=default.target
```

Start it, and keep it running when the user is not logged in:

```sh
systemctl --user daemon-reload
systemctl --user enable --now hangar18
sudo loginctl enable-linger "$USER"
```

| Action | Command |
|---|---|
| Restart | `systemctl --user restart hangar18` |
| Stop and remove | `systemctl --user disable --now hangar18`, then delete the unit file |
| Logs | `journalctl --user -u hangar18` |

## Update

In `<repo>`: `git pull`, `npm ci`, `npm run build`, then restart the service.

## Uninstall

Stop and remove the service, then remove `~/.hangar18/bin`, the PATH line from the shell profile and the
`~/.claude/skills/hangar18` link. Ask before deleting `~/.hangar18/registry.json`. The projects' own files stay.
