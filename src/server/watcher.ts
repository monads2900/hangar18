import { EventEmitter } from 'node:events';
import { type FSWatcher, mkdirSync, watch } from 'node:fs';
import { join, sep } from 'node:path';
import { sessionsDir } from '../core/chats.js';
import { SERVED_FILES } from '../core/projects.js';
import { hangarHome, readRegistry } from '../core/registry.js';

type Change = { type: 'registry' } | { type: 'file'; project: string; file: string };

type Changes = EventEmitter<{ change: [Change] }>;

/**
 * Watches a folder rather than its files, so files replaced by an editor's rename stay watched. Recursive also
 * watches its subfolders, even ones created later.
 */
const watchDir = (dir: string, recursive: boolean, onFile: (file: string) => void) => {
  try {
    return [watch(dir, { recursive }, (_event, file) => file && onFile(file)).on('error', () => {})];
  } catch {
    // A missing folder: the UI shows the project's files as missing.
    return [];
  }
};

/**
 * The name the API knows a changed file by, for a path in the project: `media` for the media folder and anything in
 * it, undefined for files it doesn't serve.
 */
const fileNamed = (relative: string) => {
  if (relative === '.hangar18/project.json') return relative;
  if (relative === '.hangar18/media' || relative.startsWith('.hangar18/media/')) return 'media';
  return Object.keys(SERVED_FILES).find((name) => SERVED_FILES[name] === relative);
};

/**
 * Watches the folder Claude Code keeps the project's sessions in, made first when the project has no chats yet, so
 * the first chat shows up live too.
 */
const watchChats = (changes: Changes, name: string, path: string) => {
  mkdirSync(sessionsDir(path), { recursive: true });
  return watchDir(sessionsDir(path), false, () =>
    changes.emit('change', { type: 'file', project: name, file: 'chats' }),
  );
};

/** Emits a change whenever the registry or a registered project's served files, media, chats or settings change. */
const watchProjects = async () => {
  const changes: Changes = new EventEmitter();
  let watchers: FSWatcher[] = [];

  const watchAll = async () => {
    const projects = await readRegistry();
    for (const watcher of watchers) watcher.close();
    watchers = projects.flatMap(({ name, path }) => {
      const onChange = (relative: string) => {
        const file = fileNamed(relative);
        if (file) changes.emit('change', { type: 'file', project: name, file });
      };
      return [
        ...watchDir(path, false, onChange),
        ...watchDir(join(path, '.hangar18'), true, (file) => onChange(`.hangar18/${file.replaceAll(sep, '/')}`)),
        ...watchChats(changes, name, path),
      ];
    });
  };

  watchDir(hangarHome(), false, (file) => {
    if (file !== 'registry.json') return;
    changes.emit('change', { type: 'registry' });
    watchAll();
  });
  await watchAll();
  return changes;
};

export { type Change, type Changes, watchProjects };
