import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { splitItems } from '../core/markdown.js';
import { listProjects, readServedFile } from '../core/projects.js';
import type { HealthResponse } from '../shared/api.js';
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
