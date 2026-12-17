import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { sessionsDir } from '../../core/chats.js';
import { register } from '../../core/registry.js';
import { createApp } from '../app.js';
import type { Changes } from '../watcher.js';

// The registry lives in ~/.hangar18: point HOME at a temp folder so tests never touch the real one.
// The real path: the Agent SDK resolves symlinks (macOS's temp folder is one) when it looks for sessions.
const root = realpathSync(mkdtempSync(join(tmpdir(), 'hangar18-')));
process.env.HOME = root;
mkdirSync(join(root, 'web'));
writeFileSync(join(root, 'web', 'index.html'), '<!doctype html><title>Hangar 18</title>');
mkdirSync(join(root, 'app', '.hangar18'), { recursive: true });
writeFileSync(join(root, 'app', '.hangar18', 'FEATURES.md'), '# Features\n\n## Search\n\nFind things.\n');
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

const send = (method: string, url: string, body: object) =>
  app.request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const features = () => readFileSync(join(root, 'app', '.hangar18', 'FEATURES.md'), 'utf8');

it('adds, edits and removes items', async () => {
  await send('POST', '/api/projects/app/items/FEATURES.md', { title: 'Export', body: 'As CSV.' });
  expect(features()).toBe('# Features\n\n## Search\nFind things.\n\n\n\n## Export\nAs CSV.\n');
  await send('PUT', '/api/projects/app/items/FEATURES.md', {
    title: 'Export',
    item: { title: 'Export', body: 'As PDF.' },
  });
  expect(features()).toContain('## Export\nAs PDF.\n');
  await send('DELETE', '/api/projects/app/items/FEATURES.md', { title: 'Export' });
  expect(features()).toBe('# Features\n\n## Search\nFind things.\n');
});

it('deletes the images of a removed item that nothing else shows', async () => {
  const media = join(root, 'app', '.hangar18', 'media');
  mkdirSync(media, { recursive: true });
  for (const file of ['only.png', 'shared.png']) writeFileSync(join(media, file), '');
  writeFileSync(join(root, 'app', '.hangar18', 'BUGS.md'), '# Bugs\n\n## Crash\n![shot](media/shared.png)\n');
  await send('POST', '/api/projects/app/items/FEATURES.md', {
    title: 'Upload',
    body: '![before](media/only.png)\n![also](media/shared.png)',
  });
  await send('DELETE', '/api/projects/app/items/FEATURES.md', { title: 'Upload' });
  expect(existsSync(join(media, 'only.png'))).toBe(false);
  expect(existsSync(join(media, 'shared.png'))).toBe(true);
  rmSync(media, { recursive: true });
  rmSync(join(root, 'app', '.hangar18', 'BUGS.md'));
});

it('writes a whole file, but not one that is read only', async () => {
  writeFileSync(join(root, 'app', '.hangar18', 'SCRATCHPAD.md'), '# Scratchpad\n');
  await send('PUT', '/api/projects/app/files/SCRATCHPAD.md', { content: '# Scratchpad\n\nNotes.\n' });
  expect(readFileSync(join(root, 'app', '.hangar18', 'SCRATCHPAD.md'), 'utf8')).toBe('# Scratchpad\n\nNotes.\n');
  const res = await send('PUT', '/api/projects/app/files/README.md', { content: 'Hacked' });
  expect(res.status).toBe(500);
});

it('saves a pasted image and serves it back', async () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  const saved = await app.request('/api/projects/app/media', {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: png,
  });
  const { file } = await saved.json();
  expect(file).toMatch(/^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-[0-9a-f]{4}\.png$/);
  const res = await app.request(`/api/projects/app/media/${file}`);
  expect(res.headers.get('Content-Type')).toBe('image/png');
  expect(new Uint8Array(await res.arrayBuffer())).toEqual(png);
});

const upload = (query: string) =>
  app.request(`/api/projects/app/media${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: new Uint8Array([137, 80, 78, 71]),
  });

it('saves a dropped image under its title, without overwriting one with the same title', async () => {
  expect(await (await upload('?title=Login%20page,%20step%202!')).json()).toEqual({ file: 'login-page-step-2.png' });
  const { file } = await (await upload('?title=Login%20page%20step%202')).json();
  expect(file).toMatch(/^login-page-step-2-[0-9a-f]{4}\.png$/);
});

it('lists the media newest first and deletes it', async () => {
  const listed = await (await app.request('/api/projects/app/media')).json();
  expect(listed.length).toBe(3);
  expect(listed[0]).toEqual({ file: expect.stringMatching(/^login-page-step-2-/), addedAt: expect.any(Number) });
  await send('DELETE', '/api/projects/app/media', { files: listed.map((m: { file: string }) => m.file) });
  expect(await (await app.request('/api/projects/app/media')).json()).toEqual([]);
});

it('serves only images from the media folder', async () => {
  writeFileSync(join(root, 'app', '.hangar18', 'project.json'), '{}');
  expect((await app.request('/api/projects/app/media/..%2Fproject.json')).status).toBe(404);
  expect((await app.request('/api/projects/app/media/..%2F..%2Fsecret.png')).status).toBe(404);
});

it('lists the chats in the project folder and shows one', async () => {
  const id = '5b3f2c1a-0000-4000-8000-000000000000';
  const entry = (uuid: string, parentUuid: string | null, message: object) =>
    JSON.stringify({
      type: (message as { role: string }).role,
      uuid,
      parentUuid,
      sessionId: id,
      cwd: join(root, 'app'),
      timestamp: '2026-12-16T12:00:00.000Z',
      message,
    });
  mkdirSync(sessionsDir(join(root, 'app')), { recursive: true });
  writeFileSync(
    join(sessionsDir(join(root, 'app')), `${id}.jsonl`),
    [
      entry('u1', null, { role: 'user', content: 'Pick up search' }),
      entry('a1', 'u1', { role: 'assistant', content: [{ type: 'text', text: 'On it.' }] }),
    ].join('\n'),
  );
  expect(await (await app.request('/api/projects/app/chats')).json()).toMatchObject([{ id, title: 'Pick up search' }]);
  expect(await (await app.request(`/api/projects/app/chats/${id}`)).json()).toEqual([
    { type: 'user', text: 'Pick up search' },
    { type: 'assistant', text: 'On it.' },
  ]);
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

it('saves a file attached to a prompt in its own folder under ~/.hangar18/attachments', async () => {
  const res = await app.request('/api/attachments?name=notes.txt', { method: 'POST', body: 'Hello' });
  const { path } = (await res.json()) as { path: string };
  expect(path).toMatch(new RegExp(`^${join(root, '.hangar18', 'attachments')}/[\\w-]+/notes\\.txt$`));
  expect(readFileSync(path, 'utf8')).toBe('Hello');
});
