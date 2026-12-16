import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { listProjects, readServedFile } from '../projects.js';
import { register } from '../registry.js';

// The registry lives in ~/.hangar18: point HOME at a temp folder so tests never touch the real one.
const realHome = process.env.HOME;
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'hangar18-'));
  process.env.HOME = root;
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  process.env.HOME = realHome;
});

/** Creates a registered project whose .hangar18/FEATURES.md was last changed at `editedAt` (seconds). */
const createProject = async (name: string, editedAt: number, settings?: object) => {
  const path = join(root, name);
  mkdirSync(join(path, '.hangar18'), { recursive: true });
  writeFileSync(join(path, '.hangar18', 'FEATURES.md'), '# Features\n');
  utimesSync(join(path, '.hangar18', 'FEATURES.md'), editedAt, editedAt);
  if (settings) writeFileSync(join(path, '.hangar18', 'project.json'), JSON.stringify(settings));
  await register({ name, path });
  return path;
};

it('lists projects with their settings, last edited first', async () => {
  await createProject('old', 1_000, { repo: 'https://git.example/old' });
  await createProject('new', 2_000, { stagingPort: 41002 });
  expect(await listProjects()).toEqual([
    { name: 'new', path: join(root, 'new'), stagingPort: 41002, editedAt: 2_000_000 },
    { name: 'old', path: join(root, 'old'), repo: 'https://git.example/old', editedAt: 1_000_000 },
  ]);
});

it('reads a served file, or undefined when it is missing or not served', async () => {
  const path = await createProject('app', 1_000);
  writeFileSync(join(path, 'secret.txt'), 'secret');
  expect(await readServedFile('app', 'FEATURES.md')).toBe('# Features\n');
  expect(await readServedFile('app', 'BUGS.md')).toBeUndefined();
  expect(await readServedFile('app', 'secret.txt')).toBeUndefined();
});
