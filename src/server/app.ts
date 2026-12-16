import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { listChats, readChat } from '../core/chats.js';
import { splitItems } from '../core/markdown.js';
import {
  changeItems,
  deleteMedia,
  listMedia,
  listProjects,
  projectPath,
  readMedia,
  readServedFile,
  removeItem,
  saveMedia,
  writeServedFile,
} from '../core/projects.js';
import type { HealthResponse, Item } from '../shared/api.js';
import type { Change, Changes } from './watcher.js';

/** The built web app sits next to the built server: dist/web. */
const webRootFor = (serverDir: string) => join(serverDir, '..', 'web');

const createApp = (version: string, webRoot: string, changes: Changes) => {
  const app = new Hono();

  app.get('/api/health', (c) => c.json<HealthResponse>({ status: 'ok', name: 'hangar18', version }));
  app.get('/api/projects', async (c) => c.json(await listProjects()));

  app.get('/api/projects/:name/files/:file', async (c) => {
    const { name, file } = c.req.param();
    const content = await readServedFile(name, file);
    return content === undefined ? c.json({ error: `${file} is missing` }, 404) : c.json({ content });
  });

  app.get('/api/projects/:name/items/:file', async (c) => {
    const { name, file } = c.req.param();
    const content = await readServedFile(name, file);
    return content === undefined ? c.json({ error: `${file} is missing` }, 404) : c.json(splitItems(content));
  });

  app.put('/api/projects/:name/files/:file', async (c) => {
    const { name, file } = c.req.param();
    const { content } = await c.req.json<{ content: string }>();
    await writeServedFile(name, file, content);
    return c.body(null, 204);
  });

  // Items are found by their current title; new items go at the bottom.
  app.post('/api/projects/:name/items/:file', async (c) => {
    const { name, file } = c.req.param();
    const item = await c.req.json<Item>();
    await changeItems(name, file, (items) => [...items, item]);
    return c.body(null, 204);
  });

  app.put('/api/projects/:name/items/:file', async (c) => {
    const { name, file } = c.req.param();
    const { title, item } = await c.req.json<{ title: string; item: Item }>();
    await changeItems(name, file, (items) => items.map((i) => (i.title === title ? item : i)));
    return c.body(null, 204);
  });

  app.delete('/api/projects/:name/items/:file', async (c) => {
    const { name, file } = c.req.param();
    const { title } = await c.req.json<{ title: string }>();
    await removeItem(name, file, title);
    return c.body(null, 204);
  });

  app.get('/api/projects/:name/media', async (c) => c.json(await listMedia(c.req.param('name'))));

  // The image is the raw body; a dropped image comes with a title (`?title=Login page`), a pasted one without.
  app.post('/api/projects/:name/media', async (c) => {
    const type = c.req.header('Content-Type') as string;
    const data = new Uint8Array(await c.req.arrayBuffer());
    return c.json({ file: await saveMedia(c.req.param('name'), c.req.query('title'), type, data) });
  });

  app.delete('/api/projects/:name/media', async (c) => {
    const { files } = await c.req.json<{ files: string[] }>();
    await deleteMedia(c.req.param('name'), files);
    return c.body(null, 204);
  });

  app.get('/api/projects/:name/media/:file', async (c) => {
    const { name, file } = c.req.param();
    const media = await readMedia(name, file);
    return media
      ? c.body(media.data, 200, { 'Content-Type': media.type })
      : c.json({ error: `${file} is missing` }, 404);
  });

  // Chats are Claude Code's own session files for the project's folder.
  app.get('/api/projects/:name/chats', async (c) =>
    c.json(await listChats((await projectPath(c.req.param('name'))) as string)),
  );

  app.get('/api/projects/:name/chats/:id', async (c) => {
    const { name, id } = c.req.param();
    return c.json(await readChat((await projectPath(name)) as string, id));
  });

  // Server-sent events: one message per file change, until the browser disconnects.
  app.get('/api/events', (c) =>
    streamSSE(c, async (stream) => {
      const send = (change: Change) => stream.writeSSE({ data: JSON.stringify(change) });
      changes.on('change', send);
      await new Promise<void>((resolve) => stream.onAbort(resolve));
      changes.off('change', send);
    }),
  );

  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  app.use('/*', serveStatic({ root: webRoot }));
  // Single-page app: every other path gets index.html.
  app.get('/*', serveStatic({ root: webRoot, path: 'index.html' }));

  return app;
};

export { createApp, webRootFor };
