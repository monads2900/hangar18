import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { register } from '../../core/registry.js';
import { createApp } from '../app.js';
import type { Changes } from '../watcher.js';

// The registry lives in ~/.hangar18: point HOME at a temp folder so tests never touch the real one.
const root = mkdtempSync(join(tmpdir(), 'hangar18-'));
process.env.HOME = root;
mkdirSync(join(root, 'web'));
writeFileSync(join(root, 'web', 'index.html'), '<!doctype html><title>Hangar 18</title>');
mkdirSync(join(root, 'app'));
writeFileSync(join(root, 'app', 'FEATURES.md'), '# Features\n\n## Search\n\nFind things.\n');
await register({ name: 'app', path: join(root, 'app') });

const changes: Changes = new EventEmitter();
const app = createApp('1.2.3', join(root, 'web'), changes);

it('reports health', async () => {
  const res = await app.request('/api/health');
  expect(await res.json()).toEqual({ status: 'ok', name: 'hangar18', version: '1.2.3' });
});

it('lists projects', async () => {
  const res = await app.request('/api/projects');
  expect(await res.json()).toMatchObject([{ name: 'app' }]);
});

it('serves a file and its items', async () => {
  const file = await app.request('/api/projects/app/files/FEATURES.md');
  expect(await file.json()).toEqual({ content: '# Features\n\n## Search\n\nFind things.\n' });
  const items = await app.request('/api/projects/app/items/FEATURES.md');
  expect(await items.json()).toEqual([{ title: 'Search', body: 'Find things.' }]);
});

it('returns 404 for a missing file', async () => {
  const res = await app.request('/api/projects/app/files/BUGS.md');
  expect(res.status).toBe(404);
});

it('pushes changes as server-sent events', async () => {
  const res = await app.request('/api/events');
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  await vi.waitFor(() => expect(changes.listenerCount('change')).toBe(1));
  changes.emit('change', { type: 'registry' });
  const { value } = await reader.read();
  expect(new TextDecoder().decode(value)).toBe('data: {"type":"registry"}\n\n');
  await reader.cancel();
});

it('returns a JSON 404 for unknown API paths', async () => {
  const res = await app.request('/api/nope');
  expect(res.status).toBe(404);
});

it('serves index.html for client-side routes', async () => {
  const res = await app.request('/projects/invoicer');
  expect(await res.text()).toContain('<title>Hangar 18</title>');
});
