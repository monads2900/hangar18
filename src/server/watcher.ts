import { EventEmitter } from 'node:events';
import { type FSWatcher, watch } from 'node:fs';
import { join } from 'node:path';
import { SERVED_FILES } from '../core/projects.js';
import { hangarHome, readRegistry } from '../core/registry.js';

type Change = { type: 'registry' } | { type: 'file'; project: string; file: string };

type Changes = EventEmitter<{ change: [Change] }>;

/** Watches a folder rather than its files, so files replaced by an editor's rename stay watched. */
const watchDir = (dir: string, onFile: (file: string) => void) => {
  try {
    return [watch(dir, (_event, file) => file && onFile(file)).on('error', () => {})];
  } catch {
    // A missing folder: the UI shows the project's files as missing.
    return [];
  }
};

/** Emits a change whenever the registry or a registered project's served files or settings change. */
const watchProjects = async () => {
  const changes: Changes = new EventEmitter();
  let watchers: FSWatcher[] = [];

  const watchAll = async () => {
    const projects = await readRegistry();
    for (const watcher of watchers) watcher.close();
    watchers = projects.flatMap(({ name, path }) => [
      ...watchDir(path, (file) => {
        if (SERVED_FILES.includes(file)) changes.emit('change', { type: 'file', project: name, file });
      }),
      ...watchDir(join(path, '.hangar18'), (file) => {
        if (file === 'project.json')
          changes.emit('change', { type: 'file', project: name, file: '.hangar18/project.json' });
      }),
    ]);
  };

  watchDir(hangarHome(), (file) => {
    if (file !== 'registry.json') return;
    changes.emit('change', { type: 'registry' });
    watchAll();
  });
  await watchAll();
  return changes;
};

export { type Change, type Changes, watchProjects };
