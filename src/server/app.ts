import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { HealthResponse } from '../shared/api.js';

/** The built web app sits next to the built server: dist/web. */
const webRootFor = (serverDir: string) => join(serverDir, '..', 'web');

const createApp = (version: string, webRoot: string) => {
  const app = new Hono();

  app.get('/api/health', (c) => c.json<HealthResponse>({ status: 'ok', name: 'hangar18', version }));
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  app.use('/*', serveStatic({ root: webRoot }));
  // Single-page app: every other path gets index.html.
  app.get('/*', serveStatic({ root: webRoot, path: 'index.html' }));

  return app;
};

export { createApp, webRootFor };
