import { once } from 'node:events';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { sessionsDir } from '../../core/chats.js';
import { register } from '../../core/registry.js';
import { watchProjects } from '../watcher.js';

// The registry lives in ~/.hangar18: point HOME at a temp folder so tests never touch the real one.
const root = mkdtempSync(join(tmpdir(), 'hangar18-'));
process.env.HOME = root;
mkdirSync(join(root, 'app', '.hangar18'), { recursive: true });
mkdirSync(sessionsDir(join(root, 'app')), { recursive: true });
await register({ name: 'app', path: join(root, 'app') });
const changes = await watchProjects();
// macOS can still report the registry write above: let it pass before the tests listen.
await new Promise((resolve) => setTimeout(resolve, 200));

it('reports a change to a served file in .hangar18', async () => {
  const change = once(changes, 'change');
  writeFileSync(join(root, 'app', '.hangar18', 'FEATURES.md'), '# Features\n');
  expect(await change).toEqual([{ type: 'file', project: 'app', file: 'FEATURES.md' }]);
});

it('reports a change to the project settings', async () => {
  const change = once(changes, 'change');
  writeFileSync(join(root, 'app', '.hangar18', 'project.json'), '{}');
  expect(await change).toEqual([{ type: 'file', project: 'app', file: '.hangar18/project.json' }]);
});

it('reports a change in the media folder, also when the folder is new', async () => {
  const created = once(changes, 'change');
  mkdirSync(join(root, 'app', '.hangar18', 'media'));
  expect(await created).toEqual([{ type: 'file', project: 'app', file: 'media' }]);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const change = once(changes, 'change');
  writeFileSync(join(root, 'app', '.hangar18', 'media', 'shot.png'), '');
  expect(await change).toEqual([{ type: 'file', project: 'app', file: 'media' }]);
});

it('reports a change to a chat', async () => {
  const change = once(changes, 'change');
  writeFileSync(join(sessionsDir(join(root, 'app')), 'chat.jsonl'), '{}');
  expect(await change).toEqual([{ type: 'file', project: 'app', file: 'chats' }]);
});

it('reports a registry change and watches newly registered projects', async () => {
  mkdirSync(join(root, 'other'));
  const registryChange = once(changes, 'change');
  await register({ name: 'other', path: join(root, 'other') });
  expect(await registryChange).toEqual([{ type: 'registry' }]);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const change = once(changes, 'change');
  writeFileSync(join(root, 'other', 'CHANGELOG.md'), '# Changelog\n');
  expect(await change).toEqual([{ type: 'file', project: 'other', file: 'CHANGELOG.md' }]);
});
